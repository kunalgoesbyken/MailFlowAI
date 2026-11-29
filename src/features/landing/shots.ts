export type Scheme = 'light' | 'dark';
export type Device = 'desktop' | 'phone';
export type Size = { width: number; height: number };
export type Rect = Size & { x: number; y: number };

export type ShotState =
  | 'inbox-unsorted'
  | 'inbox-sorting'
  | 'inbox-sorted'
  | 'inbox-needs-reply'
  | 'thread'
  | 'thread-draft-menu'
  | 'thread-draft'
  | 'cleanup-idle'
  | 'cleanup-scanned'
  | 'palette-open'
  | 'palette-typed';

export type ShotSpec = {
  id: string;
  device: Device;
  state: ShotState;
  crop: Rect;
  alt: string;
};

export const SCALE = 2;
export const SCHEMES: readonly Scheme[] = ['light', 'dark'];

export const VIEWPORTS: Record<Device, Size> = {
  desktop: { width: 768, height: 560 },
  phone: { width: 320, height: 568 },
};

const full = (device: Device): Rect => ({ x: 0, y: 0, ...VIEWPORTS[device] });

export const SHOTS = [
  { id: 'inbox', device: 'desktop', state: 'inbox-unsorted', crop: full('desktop'), alt: 'The MailFlowAI inbox with the sample mailbox from the demo.' },
  { id: 'inbox-sorting', device: 'desktop', state: 'inbox-sorting', crop: { x: 72, y: 64, width: 680, height: 56 }, alt: '' },
  { id: 'inbox-sorted', device: 'desktop', state: 'inbox-sorted', crop: full('desktop'), alt: '' },
  { id: 'inbox-needs-reply', device: 'desktop', state: 'inbox-needs-reply', crop: full('desktop'), alt: '' },
  { id: 'thread', device: 'desktop', state: 'thread', crop: full('desktop'), alt: 'An open email thread with the reply buttons at the bottom.' },
  { id: 'thread-menu', device: 'desktop', state: 'thread-draft-menu', crop: { x: 181, y: 170, width: 400, height: 340 }, alt: '' },
  { id: 'thread-draft', device: 'desktop', state: 'thread-draft', crop: { x: 192, y: 112, width: 576, height: 448 }, alt: '' },
  { id: 'cleanup', device: 'desktop', state: 'cleanup-idle', crop: full('desktop'), alt: 'The cleanup screen before a scan.' },
  { id: 'cleanup-scanned', device: 'desktop', state: 'cleanup-scanned', crop: full('desktop'), alt: '' },
  { id: 'palette', device: 'desktop', state: 'palette-open', crop: full('desktop'), alt: '' },
  { id: 'palette-typed', device: 'desktop', state: 'palette-typed', crop: full('desktop'), alt: '' },
  { id: 'inbox-phone', device: 'phone', state: 'inbox-unsorted', crop: full('phone'), alt: 'The MailFlowAI inbox on a phone with the sample mailbox from the demo.' },
  { id: 'inbox-sorting-phone', device: 'phone', state: 'inbox-sorting', crop: { x: 0, y: 64, width: 320, height: 48 }, alt: '' },
  { id: 'inbox-sorted-phone', device: 'phone', state: 'inbox-sorted', crop: full('phone'), alt: '' },
  { id: 'inbox-needs-reply-phone', device: 'phone', state: 'inbox-needs-reply', crop: full('phone'), alt: '' },
  { id: 'thread-draft-phone', device: 'phone', state: 'thread-draft', crop: full('phone'), alt: 'A reply drafted by the assistant, open in the composer on a phone.' },
  { id: 'cleanup-scanned-phone', device: 'phone', state: 'cleanup-scanned', crop: full('phone'), alt: 'The cleanup screen listing senders after a scan, on a phone.' },
] as const satisfies readonly ShotSpec[];

export type ShotId = (typeof SHOTS)[number]['id'];

const SHOT_BY_ID: ReadonlyMap<string, ShotSpec> = new Map(SHOTS.map((shot) => [shot.id, shot]));

export const shotOf = (id: ShotId): ShotSpec => {
  const shot = SHOT_BY_ID.get(id);
  if (!shot) throw new Error(`Unknown shot ${id}`);
  return shot;
};

export const shotSrc = (id: ShotId, scheme: Scheme): string => `/landing/${id}-${scheme}.webp`;
