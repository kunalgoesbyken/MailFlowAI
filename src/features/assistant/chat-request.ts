import { convertToModelMessages, type ModelMessage, type UIMessage } from 'ai';
import { HttpError } from '@/lib/errors';
import { isRecord } from '@/lib/json-body';
import { clean } from '@/lib/prompt';
import { VIEWS, type ViewType } from '@/types/email';
import { CHAT_LIMITS } from './limits';

export type ChatContextData = {
  currentView: ViewType | null;
  selectedEmailId: string | null;
  filters: {
    query: string | null;
    sender: string | null;
    dateFrom: string | null;
    dateTo: string | null;
    isUnread: boolean | null;
  };
  userEmail: string | null;
  timeZone: string | null;
  today: string | null;
  emailCount: { inbox: number; sent: number };
  recentEmails: { id: string; subject: string; from: string; date: string; isUnread: boolean; snippet: string }[];
  composeOpen: boolean;
};

export type ChatContext = { data: ChatContextData | null; emailIds: ReadonlySet<string> };

type ChatRequest = { messages: ModelMessage[]; context: ChatContext };

const validatePart = (part: unknown): void => {
  if (!isRecord(part) || typeof part.type !== 'string') throw new HttpError(400, 'Invalid message part');
  if (part.type !== 'text') return;
  if (typeof part.text !== 'string') throw new HttpError(400, 'Invalid message text');
  if (part.text.length > CHAT_LIMITS.maxTextChars) {
    throw new HttpError(413, `Message text too long (max ${CHAT_LIMITS.maxTextChars} characters)`);
  }
};

const validateMessage = (message: unknown): void => {
  if (!isRecord(message) || (message.role !== 'user' && message.role !== 'assistant')) {
    throw new HttpError(400, 'Invalid message role');
  }
  if (!Array.isArray(message.parts)) throw new HttpError(400, 'Invalid message parts');
  if (message.parts.length > CHAT_LIMITS.maxPartsPerMessage) {
    throw new HttpError(413, `Too many message parts (max ${CHAT_LIMITS.maxPartsPerMessage})`);
  }
  message.parts.forEach(validatePart);
};

const validateMessages = (messages: unknown): UIMessage[] => {
  if (!Array.isArray(messages) || messages.length === 0) {
    throw new HttpError(400, 'Missing or empty messages array');
  }
  if (messages.length > CHAT_LIMITS.maxMessages) {
    throw new HttpError(413, `Too many messages (max ${CHAT_LIMITS.maxMessages})`);
  }
  messages.forEach(validateMessage);
  return messages as UIMessage[];
};

const toModelMessages = async (messages: UIMessage[]): Promise<ModelMessage[]> => {
  try {
    return await convertToModelMessages(messages);
  } catch {
    throw new HttpError(400, 'Invalid messages');
  }
};

const cleanOrNull = (value: unknown, max: number): string | null => clean(value, max) || null;

const cleanCount = (value: unknown): number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 ? Math.min(value, CHAT_LIMITS.maxCount) : 0;

const cleanAddress = (value: unknown): string => {
  if (typeof value === 'string') return clean(value, CHAT_LIMITS.addressChars);
  if (!isRecord(value)) return '';
  const name = clean(value.name, CHAT_LIMITS.nameChars);
  const email = clean(value.email, CHAT_LIMITS.addressChars);
  return name ? `${name} <${email}>` : email;
};

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const toTimeZone = (value: unknown): string | null => {
  if (typeof value !== 'string' || value.length > CHAT_LIMITS.nameChars) return null;
  try {
    new Intl.DateTimeFormat(undefined, { timeZone: value });
    return value;
  } catch {
    return null;
  }
};

const toToday = (value: unknown): string | null => (typeof value === 'string' && ISO_DATE.test(value) ? value : null);

const toView = (value: unknown): ViewType | null => VIEWS.find((view) => view === value) ?? null;

const toRecentEmails = (value: unknown): ChatContextData['recentEmails'] =>
  (Array.isArray(value) ? value : [])
    .slice(0, CHAT_LIMITS.maxRecentEmails)
    .filter(isRecord)
    .map((email) => ({
      id: clean(email.id, CHAT_LIMITS.idChars),
      subject: clean(email.subject, CHAT_LIMITS.lineChars),
      from: cleanAddress(email.from),
      date: clean(email.date, CHAT_LIMITS.dateChars),
      isUnread: email.isUnread === true,
      snippet: clean(email.snippet, CHAT_LIMITS.lineChars),
    }))
    .filter((email) => email.id);

const toFilters = (value: unknown): ChatContextData['filters'] => {
  const filters = isRecord(value) ? value : {};
  return {
    query: cleanOrNull(filters.query, CHAT_LIMITS.lineChars),
    sender: cleanOrNull(filters.sender, CHAT_LIMITS.lineChars),
    dateFrom: cleanOrNull(filters.dateFrom, CHAT_LIMITS.dateChars),
    dateTo: cleanOrNull(filters.dateTo, CHAT_LIMITS.dateChars),
    isUnread: typeof filters.isUnread === 'boolean' ? filters.isUnread : null,
  };
};

export const buildChatContext = (raw: unknown): ChatContext => {
  if (raw === undefined || raw === null) return { data: null, emailIds: new Set() };
  if (!isRecord(raw)) throw new HttpError(400, 'Invalid context');
  if (JSON.stringify(raw).length > CHAT_LIMITS.maxContextBytes) {
    throw new HttpError(413, `Context too large (max ${CHAT_LIMITS.maxContextBytes} bytes)`);
  }

  const recentEmails = toRecentEmails(raw.recentEmails);
  const selectedEmailId = cleanOrNull(raw.selectedEmailId, CHAT_LIMITS.idChars);
  const counts = isRecord(raw.emailCount) ? raw.emailCount : {};

  const data: ChatContextData = {
    currentView: toView(raw.currentView),
    selectedEmailId,
    filters: toFilters(raw.filters),
    userEmail: cleanOrNull(raw.userEmail, CHAT_LIMITS.addressChars),
    timeZone: toTimeZone(raw.timeZone),
    today: toToday(raw.today),
    emailCount: { inbox: cleanCount(counts.inbox), sent: cleanCount(counts.sent) },
    recentEmails,
    composeOpen: raw.composeOpen === true,
  };

  const emailIds = new Set(recentEmails.map((email) => email.id));
  if (selectedEmailId) emailIds.add(selectedEmailId);

  return { data, emailIds };
};

export const parseChatRequest = async (body: Record<string, unknown>, keepMessages: number): Promise<ChatRequest> => ({
  messages: await toModelMessages(validateMessages(body.messages).slice(-keepMessages)),
  context: buildChatContext(body.context),
});
