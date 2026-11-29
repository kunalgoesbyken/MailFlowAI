export type MailtoTarget = { to: string; subject: string; body: string };

export type UnsubscribeInfo = {
  httpsUrl?: string;
  httpUrl?: string;
  mailto?: MailtoTarget;
  oneClick: boolean;
};

export type UnsubscribeAction =
  | { kind: 'one-click'; url: string }
  | { kind: 'mailto'; target: MailtoTarget }
  | { kind: 'page'; url: string };

export type ScannedMessage = {
  id: string;
  threadId: string;
  labelIds: string[];
  senderEmail: string;
  senderKey: string;
  senderName: string;
  subject: string;
  snippet: string;
  dateMs: number;
  hasReplyHeaders: boolean;
  isAutomated: boolean;
  unsubscribe: UnsubscribeInfo | null;
};

export type SenderStats = {
  key: string;
  email: string;
  name: string;
  count: number;
  unreadCount: number;
  readRate: number;
  lastReceivedMs: number;
  unsubscribe: UnsubscribeInfo | null;
  messageIds: string[];
};

export type ScanProgress = { done: number; total: number; failed: number };

export type ScanResult = {
  messages: ScannedMessage[];
  failed: number;
  coldLabelId: string | null;
};

export type UnsubscribeResult = { ok: boolean; status: number };

export type ColdVerdict = { id: string; cold: boolean; reason: string };

export type ColdCandidateInput = { id: string; from: string; subject: string; snippet: string };

export type LabelChange = { add: string[]; remove: string[] };

export type ChangeOutcome = { done: string[]; failed: string[] };
