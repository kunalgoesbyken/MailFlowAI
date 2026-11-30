import { z } from 'zod';
import { searchFiltersShape } from '@/services/mail/search/filters';
import { SNOOZE_UNTIL } from '@/features/rules/schema';
import { VIEWS } from '@/types/email';
import { AGENT_LIMITS } from './limits';
import { idSchema, searchInput } from '../read-tools';

export const READ_TOOLS = ['search', 'read', 'thread', 'open', 'navigate', 'draftReply'] as const;

export const CHANGE_TOOLS = ['archive', 'trash', 'markRead', 'markUnread', 'star', 'unstar', 'moveToInbox', 'addLabel', 'removeLabel', 'snooze'] as const;

export const REPLY_TOOL = 'reply';

export const AGENT_TOOLS = [...READ_TOOLS, ...CHANGE_TOOLS, REPLY_TOOL] as const;

export type ReadTool = (typeof READ_TOOLS)[number];
export type ChangeTool = (typeof CHANGE_TOOLS)[number];

export const isChangeTool = (tool: string): tool is ChangeTool => (CHANGE_TOOLS as readonly string[]).includes(tool);

const emailIds = z.array(idSchema).min(1).max(AGENT_LIMITS.maxTargets);

const labelName = z.string().trim().min(1).max(AGENT_LIMITS.maxLabelChars);

export const READ_ARGS = {
  search: searchInput.strip(),
  read: z.object({ emailId: idSchema }),
  thread: z.object({ threadId: idSchema }),
  open: z.object({ emailId: idSchema }),
  navigate: z.object({ view: z.enum(VIEWS) }),
  draftReply: z.object({ emailId: idSchema, body: z.string().trim().min(1).max(AGENT_LIMITS.maxDraftChars) }),
} satisfies Record<ReadTool, z.ZodTypeAny>;

const targets = z.object({ emailIds });

export const CHANGE_ARGS = {
  archive: targets,
  trash: targets,
  markRead: targets,
  markUnread: targets,
  star: targets,
  unstar: targets,
  moveToInbox: targets,
  addLabel: targets.extend({ label: labelName }),
  removeLabel: targets.extend({ label: labelName }),
  snooze: targets.extend({ until: z.enum(SNOOZE_UNTIL) }),
} satisfies Record<ChangeTool, z.ZodTypeAny>;

const { hasAttachment, folder, status } = searchFiltersShape.shape;

const wireArgs = z
  .object({
    from: z.array(z.string()),
    to: z.array(z.string()),
    subject: z.array(z.string()),
    words: z.array(z.string()),
    after: z.string(),
    before: z.string(),
    status,
    folder,
    hasAttachment,
    max: z.number().int(),
    emailId: z.string(),
    emailIds: z.array(z.string()),
    threadId: z.string(),
    label: z.string(),
    until: z.enum(SNOOZE_UNTIL),
    body: z.string(),
    view: z.enum(VIEWS),
  })
  .partial();

export const agentStepSchema = z.object({
  thought: z.string().optional(),
  tool: z.enum(AGENT_TOOLS),
  args: wireArgs.optional(),
  reply: z.string().optional(),
  show: z.array(z.string()).optional(),
});

export type AgentStep = z.output<typeof agentStepSchema>;

const isBlank = (value: unknown): boolean => value === '' || value === null || value === undefined || (Array.isArray(value) && value.length === 0);

export const pruneBlank = (args: Record<string, unknown> | undefined): Record<string, unknown> =>
  Object.fromEntries(Object.entries(args ?? {}).filter(([, value]) => !isBlank(value)));
