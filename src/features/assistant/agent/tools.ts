import type { z } from 'zod';
import { EMPTY_FILTERS } from '@/services/mail/search/empty-filters';
import { normalizeFilters } from '@/services/mail/search/filters';
import type { MailProvider } from '@/services/mail/ports';
import { sameLabelName } from '@/services/mail/label-name';
import { UNTRUSTED_RESULT_NOTICE } from '@/lib/prompt';
import { LABEL_PREFIX } from '@/features/triage/categories';
import type { ViewType, Email } from '@/types/email';
import { MailboxReadError, READ_LIMITS, type MailboxReader } from '../mailbox-reader';
import { AGENT_LIMITS } from './limits';
import { CHANGE_ARGS, READ_ARGS, pruneBlank, type ChangeTool, type ReadTool } from './protocol';
import { buildProposal, type Proposal, type ProposalExtra } from './proposals';
import { createProviderReader } from './provider-reader';
import type { KnownEmails } from './known-emails';

export type ToolResult = { ok: true; data: unknown } | { ok: false; error: string };

export type ProposeResult = { ok: true; proposal: Proposal } | { ok: false; error: string };

export type AgentUi = {
  open: (email: Email) => void;
  navigate: (view: ViewType) => void;
  draftReply: (email: Email, body: string) => void;
};

export type AgentEnv = {
  provider: () => Promise<MailProvider>;
  known: KnownEmails;
  ui: AgentUi;
};

const failure = (error: string): { ok: false; error: string } => ({ ok: false, error });

const success = (data: unknown): { ok: true; data: unknown } => ({ ok: true, data });

const INVALID_ARGS = 'Invalid arguments';
const UNKNOWN_EMAIL = 'Unknown email id. Use ids from search results or the app context.';
const MAILBOX_FAILED = 'Mailbox request failed';
const NOTHING_TO_CHANGE = 'None of those emails would change. They may already be in that state.';

const parseArgs = <Schema extends z.ZodTypeAny>(schema: Schema, raw: Record<string, unknown> | undefined) => {
  const parsed = schema.safeParse(pruneBlank(raw));
  if (parsed.success) return { ok: true as const, args: parsed.data as z.output<Schema> };
  const fields = [...new Set(parsed.error.issues.map((issue) => issue.path.join('.') || 'args'))];
  return { ok: false as const, error: `${INVALID_ARGS}: ${fields.join(', ')}` };
};

type ReadContext = { env: AgentEnv; reader: MailboxReader };

type ReadArgs<Tool extends ReadTool> = z.output<(typeof READ_ARGS)[Tool]>;

const withNotice = (data: object): ToolResult => success({ notice: UNTRUSTED_RESULT_NOTICE, ...data });

const withEmail = (env: AgentEnv, emailId: string, act: (email: Email) => void): ToolResult => {
  const email = env.known.get(emailId);
  if (!email) return failure(UNKNOWN_EMAIL);
  act(email);
  return success({ done: true });
};

const READ_HANDLERS: { [Tool in ReadTool]: (context: ReadContext, args: ReadArgs<Tool>) => Promise<ToolResult> | ToolResult } = {
  search: async ({ reader }, { max, excludeAutomated, ...criteria }) =>
    withNotice(
      await reader.search({
        filters: normalizeFilters({ ...EMPTY_FILTERS, ...criteria }, []),
        excludeAutomated: excludeAutomated ?? false,
        max: max ?? READ_LIMITS.defaultResults,
      })
    ),
  read: async ({ reader }, { emailId }) => withNotice(await reader.read(emailId)),
  thread: async ({ reader }, { threadId }) => withNotice(await reader.thread(threadId)),
  open: ({ env }, { emailId }) => withEmail(env, emailId, env.ui.open),
  navigate: ({ env }, { view }) => {
    env.ui.navigate(view);
    return success({ view });
  },
  draftReply: ({ env }, { emailId, body }) => withEmail(env, emailId, (email) => env.ui.draftReply(email, body)),
};

export const runReadTool = async (env: AgentEnv, tool: ReadTool, raw: Record<string, unknown> | undefined): Promise<ToolResult> => {
  const parsed = parseArgs(READ_ARGS[tool], raw);
  if (!parsed.ok) return failure(parsed.error);
  try {
    const reader = createProviderReader(await env.provider(), env.known);
    return await READ_HANDLERS[tool]({ env, reader }, parsed.args as never);
  } catch (error) {
    return failure(error instanceof MailboxReadError ? error.message : MAILBOX_FAILED);
  }
};

const resolveLabel = async (provider: MailProvider, name: string) => {
  const labels = await provider.labels.list();
  const usable = labels.filter((label) => !label.system && !label.name.startsWith(LABEL_PREFIX));
  return {
    label: usable.find((candidate) => sameLabelName(candidate.name, name)) ?? null,
    names: usable.slice(0, AGENT_LIMITS.labelsShown).map((candidate) => candidate.name),
  };
};

export const proposeChange = async (env: AgentEnv, tool: ChangeTool, raw: Record<string, unknown> | undefined): Promise<ProposeResult> => {
  const parsed = parseArgs(CHANGE_ARGS[tool], raw);
  if (!parsed.ok) return failure(parsed.error);
  const { emailIds, ...rest } = parsed.args as { emailIds: string[]; label?: string; until?: ProposalExtra['until'] };

  const { emails, unknown } = env.known.resolve(emailIds);
  if (unknown.length > 0) return failure(UNKNOWN_EMAIL);

  const extra: ProposalExtra = { until: rest.until };
  if (rest.label !== undefined) {
    try {
      const { label, names } = await resolveLabel(await env.provider(), rest.label);
      if (!label) return failure(`No such label. Existing labels: ${JSON.stringify(names)}`);
      extra.label = label;
    } catch {
      return failure(MAILBOX_FAILED);
    }
  }

  const proposal = buildProposal(tool, emails, extra);
  return proposal ? { ok: true, proposal } : failure(NOTHING_TO_CHANGE);
};
