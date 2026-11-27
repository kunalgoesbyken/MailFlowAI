import { describe, expect, it, vi } from 'vitest';
import { ONE_CLICK_VALUE } from './unsubscribe';
import {
  LIMITS,
  UnreachableError,
  UnsafeUrlError,
  isPublicAddress,
  parsePublicUrl,
  postOneClick,
  type PostDeps,
  type SendOptions,
  type SendResult,
} from './server/safe-post';

const PUBLIC_IP = '93.184.216.34';

const deps = (overrides: Partial<PostDeps> = {}): PostDeps & { send: ReturnType<typeof vi.fn> } => ({
  resolve: vi.fn(async () => [PUBLIC_IP]),
  send: vi.fn(async (): Promise<SendResult> => ({ status: 200 })),
  ...overrides,
}) as PostDeps & { send: ReturnType<typeof vi.fn> };

describe('isPublicAddress', () => {
  it.each([
    '8.8.8.8',
    '93.184.216.34',
    '2606:4700:4700::1111',
    '1.1.1.1',
  ])('allows %s', (address) => {
    expect(isPublicAddress(address)).toBe(true);
  });

  it.each([
    '127.0.0.1',
    '127.255.255.254',
    '10.0.0.1',
    '172.16.5.5',
    '172.31.255.255',
    '192.168.1.1',
    '169.254.169.254',
    '100.64.0.1',
    '0.0.0.0',
    '224.0.0.1',
    '255.255.255.255',
    '198.18.0.1',
    '::1',
    '::',
    'fe80::1',
    'fc00::1',
    'fd12:3456::1',
    'ff02::1',
    '::ffff:127.0.0.1',
    '::ffff:7f00:1',
    '::ffff:169.254.169.254',
    '64:ff9b::7f00:1',
    '2002:7f00:1::1',
  ])('blocks %s', (address) => {
    expect(isPublicAddress(address)).toBe(false);
  });

  it('rejects anything that is not an IP literal', () => {
    for (const value of ['', 'localhost', 'example.com', '999.1.1.1', '8.8.8', '0x7f.0.0.1', '2130706433']) {
      expect(isPublicAddress(value)).toBe(false);
    }
  });
});

describe('parsePublicUrl', () => {
  it('accepts a plain https url', () => {
    expect(parsePublicUrl('https://unsubscribe.example.com/u?id=1').hostname).toBe('unsubscribe.example.com');
  });

  it.each([
    ['non strings', 42],
    ['an empty string', ''],
    ['a relative url', '/path'],
    ['http', 'http://example.com/u'],
    ['other schemes', 'file:///etc/passwd'],
    ['javascript urls', 'javascript:alert(1)'],
    ['credentials', 'https://user:pass@example.com/'],
    ['a username only', 'https://user@example.com/'],
    ['a custom port', 'https://example.com:8443/'],
    ['an ipv4 literal', 'https://127.0.0.1/'],
    ['a decimal ip', 'https://2130706433/'],
    ['a hex ip', 'https://0x7f000001/'],
    ['an ipv6 literal', 'https://[::1]/'],
    ['a mapped ipv6 literal', 'https://[::ffff:127.0.0.1]/'],
    ['a single label host', 'https://intranet/'],
    ['localhost', 'https://localhost/'],
    ['a localhost subdomain', 'https://app.localhost/'],
    ['an internal suffix', 'https://db.internal/'],
    ['a local suffix', 'https://printer.local/'],
    ['a trailing dot ip', 'https://127.0.0.1./'],
    ['a trailing dot localhost', 'https://localhost./'],
    ['an over long url', `https://example.com/${'a'.repeat(2100)}`],
  ])('rejects %s', (_label, value) => {
    expect(() => parsePublicUrl(value)).toThrow(UnsafeUrlError);
  });

  it('does not treat lookalike hosts as blocked suffixes', () => {
    expect(() => parsePublicUrl('https://notlocal.com/')).not.toThrow();
    expect(() => parsePublicUrl('https://mylocalhost.com/')).not.toThrow();
  });
});

describe('postOneClick', () => {
  it('posts the one click body to a resolved public address and reports the status', async () => {
    const d = deps();
    const result = await postOneClick('https://unsub.example.com/u?t=1', d);
    expect(result).toEqual({ status: 200, redirects: 0 });
    expect(d.send).toHaveBeenCalledTimes(1);
    const options = d.send.mock.calls[0][0] as SendOptions;
    expect(options).toMatchObject({ address: PUBLIC_IP, method: 'POST', body: ONE_CLICK_VALUE });
    expect(options.url.href).toBe('https://unsub.example.com/u?t=1');
    expect(options.timeoutMs).toBeLessThanOrEqual(LIMITS.hopTimeoutMs);
  });

  it('refuses unsafe urls before doing any network work', async () => {
    const d = deps();
    await expect(postOneClick('https://127.0.0.1/', d)).rejects.toThrow(UnsafeUrlError);
    await expect(postOneClick('http://example.com/', d)).rejects.toThrow(UnsafeUrlError);
    expect(d.resolve).not.toHaveBeenCalled();
    expect(d.send).not.toHaveBeenCalled();
  });

  it('refuses hosts that resolve to private space, even when only one address is private', async () => {
    for (const addresses of [['10.0.0.5'], ['127.0.0.1'], ['169.254.169.254'], [PUBLIC_IP, '192.168.0.10'], ['::1'], ['::ffff:10.0.0.1']]) {
      const d = deps({ resolve: async () => addresses });
      await expect(postOneClick('https://rebind.example.com/', d)).rejects.toThrow(UnsafeUrlError);
      expect(d.send).not.toHaveBeenCalled();
    }
  });

  it('fails as unreachable when DNS fails, returns nothing or hangs', async () => {
    for (const resolve of [
      async () => {
        throw new Error('ENOTFOUND');
      },
      async () => [],
    ]) {
      await expect(postOneClick('https://x.example.com/', deps({ resolve }))).rejects.toThrow(UnreachableError);
    }

    vi.useFakeTimers();
    try {
      const hanging = postOneClick('https://x.example.com/', deps({ resolve: () => new Promise<string[]>(() => undefined) }));
      const assertion = expect(hanging).rejects.toThrow(UnreachableError);
      await vi.advanceTimersByTimeAsync(LIMITS.totalTimeoutMs + 1);
      await assertion;
    } finally {
      vi.useRealTimers();
    }
  });

  it('tries the next address when a connection fails, preferring ipv4', async () => {
    const attempted: string[] = [];
    const d = deps({
      resolve: async () => ['2606:4700:4700::1111', '1.1.1.1', '8.8.8.8'],
      send: vi.fn(async ({ address }: SendOptions) => {
        attempted.push(address);
        if (address !== '8.8.8.8') throw new Error('refused');
        return { status: 204 };
      }),
    });
    expect(await postOneClick('https://x.example.com/', d)).toEqual({ status: 204, redirects: 0 });
    expect(attempted).toEqual(['1.1.1.1', '8.8.8.8']);
  });

  it('fails as unreachable when every address refuses', async () => {
    const d = deps({ send: vi.fn(async () => Promise.reject(new Error('refused'))) });
    await expect(postOneClick('https://x.example.com/', d)).rejects.toThrow(UnreachableError);
  });

  describe('redirects', () => {
    const redirecting = (...steps: SendResult[]) => {
      const queue = [...steps];
      return deps({ send: vi.fn(async () => queue.shift() ?? { status: 200 }) });
    };

    it('follows a redirect to another public host and re-resolves it', async () => {
      const d = redirecting({ status: 307, location: 'https://other.example.org/done' }, { status: 200 });
      const result = await postOneClick('https://x.example.com/', d);
      expect(result).toEqual({ status: 200, redirects: 1 });
      expect(d.resolve).toHaveBeenCalledTimes(2);
      expect((d.send.mock.calls[1][0] as SendOptions).url.href).toBe('https://other.example.org/done');
    });

    it('keeps POST and the body on 307 and 308', async () => {
      for (const status of [307, 308]) {
        const d = redirecting({ status, location: '/next' }, { status: 200 });
        await postOneClick('https://x.example.com/', d);
        expect(d.send.mock.calls[1][0]).toMatchObject({ method: 'POST', body: ONE_CLICK_VALUE });
      }
    });

    it('switches to GET without a body on 301, 302 and 303', async () => {
      for (const status of [301, 302, 303]) {
        const d = redirecting({ status, location: '/next' }, { status: 200 });
        await postOneClick('https://x.example.com/', d);
        expect(d.send.mock.calls[1][0]).toMatchObject({ method: 'GET', body: undefined });
      }
    });

    it.each([
      ['a downgrade to http', 'http://x.example.com/'],
      ['a private ip literal', 'https://169.254.169.254/latest/meta-data'],
      ['localhost', 'https://localhost/admin'],
      ['a custom port', 'https://x.example.com:8443/'],
      ['credentials', 'https://a:b@x.example.com/'],
    ])('blocks a redirect to %s', async (_label, location) => {
      const d = redirecting({ status: 302, location });
      await expect(postOneClick('https://x.example.com/', d)).rejects.toThrow(UnsafeUrlError);
      expect(d.send).toHaveBeenCalledTimes(1);
    });

    it('blocks a redirect to a host that resolves privately', async () => {
      const d = redirecting({ status: 302, location: 'https://sneaky.example.org/' });
      d.resolve = vi.fn(async (host: string) => (host === 'sneaky.example.org' ? ['10.1.2.3'] : [PUBLIC_IP]));
      await expect(postOneClick('https://x.example.com/', d)).rejects.toThrow(UnsafeUrlError);
      expect(d.send).toHaveBeenCalledTimes(1);
    });

    it('stops after the redirect limit', async () => {
      const d = deps({ send: vi.fn(async () => ({ status: 302, location: '/again' })) });
      await expect(postOneClick('https://x.example.com/', d)).rejects.toThrow(UnreachableError);
      expect(d.send).toHaveBeenCalledTimes(LIMITS.maxRedirects + 1);
    });

    it('treats a redirect without a location as unreachable', async () => {
      await expect(postOneClick('https://x.example.com/', redirecting({ status: 302 }))).rejects.toThrow(UnreachableError);
    });

    it('reports non redirect error statuses instead of throwing', async () => {
      const d = redirecting({ status: 500 });
      expect(await postOneClick('https://x.example.com/', d)).toEqual({ status: 500, redirects: 0 });
    });
  });
});
