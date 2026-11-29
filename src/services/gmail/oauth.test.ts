import { describe, expect, it, vi } from 'vitest';
import { isRevokedGrant, OAuthTokenError, refreshToken } from './oauth';

const BAD_REQUEST = 400;
const BAD_GATEWAY = 502;

const respond = (body: string, status: number) =>
  vi.stubGlobal('fetch', vi.fn(async () => new Response(body, { status })));

const failure = async (): Promise<unknown> => refreshToken('refresh-1').catch((error: unknown) => error);

describe('refreshToken errors', () => {
  it('marks a revoked or expired refresh token so the caller can sign the account out', async () => {
    respond(JSON.stringify({ error: 'invalid_grant', error_description: 'Token has been expired or revoked.' }), BAD_REQUEST);
    const error = await failure();
    expect(error).toBeInstanceOf(OAuthTokenError);
    expect(isRevokedGrant(error)).toBe(true);
  });

  it.each([
    ['an outage', 'upstream down', BAD_GATEWAY],
    ['another OAuth error', JSON.stringify({ error: 'invalid_client' }), BAD_REQUEST],
    ['a body that is not JSON', 'invalid_grant', BAD_REQUEST],
  ])('does not treat %s as a revoked grant', async (_label, body, status) => {
    respond(body, status);
    expect(isRevokedGrant(await failure())).toBe(false);
  });

  it('does not treat plain errors as a revoked grant', () => {
    expect(isRevokedGrant(new Error('invalid_grant'))).toBe(false);
  });
});
