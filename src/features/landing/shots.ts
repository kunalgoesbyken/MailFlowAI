export type Scheme = 'light' | 'dark';
export type Device = 'desktop' | 'phone';
export type Size = { width: number; height: number };
export type Point = { x: number; y: number };
export type Rect = Size & Point;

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

export type StageId = 'hero' | 'replies' | 'cleanup' | 'palette';

export type ShotSpec = {
  id: string;
  stage: StageId;
  device: Device;
  state: ShotState;
  crop: Rect;
  alt: string;
  viewport?: Size;
};

export const SCALE = 2;
export const SCHEMES: readonly Scheme[] = ['light', 'dark'];

export const VIEWPORTS: Record<Device, Size> = {
  desktop: { width: 1280, height: 800 },
  phone: { width: 390, height: 844 },
};

const HERO_VIEWPORT: Size = { width: 1040, height: 680 };

export const STAGES: Record<StageId, Partial<Record<Device, Rect>>> = {
  hero: { desktop: { x: 0, y: 0, ...HERO_VIEWPORT }, phone: { x: 0, y: 0, width: 390, height: 600 } },
  replies: { desktop: { x: 256, y: 272, width: 1008, height: 528 }, phone: { x: 0, y: 0, width: 390, height: 600 } },
  cleanup: { desktop: { x: 256, y: 64, width: 1008, height: 560 }, phone: { x: 0, y: 0, width: 390, height: 600 } },
  palette: { desktop: { x: 256, y: 120, width: 768, height: 480 } },
};

const frame = (stage: StageId, device: Device): Rect => {
  const rect = STAGES[stage][device];
  if (!rect) throw new Error(`Stage ${stage} has no ${device} frame`);
  return rect;
};

export const SHOTS = [
  { id: 'hero-unsorted', stage: 'hero', device: 'desktop', state: 'inbox-unsorted', crop: frame('hero', 'desktop'), viewport: HERO_VIEWPORT, alt: 'The MailFlowAI inbox with the sample mailbox from the demo.' },
  { id: 'hero-sorting', stage: 'hero', device: 'desktop', state: 'inbox-sorting', crop: { x: 256, y: 120, width: 768, height: 36 }, viewport: HERO_VIEWPORT, alt: '' },
  { id: 'hero-sorted', stage: 'hero', device: 'desktop', state: 'inbox-sorted', crop: frame('hero', 'desktop'), viewport: HERO_VIEWPORT, alt: '' },
  { id: 'hero-needs-reply', stage: 'hero', device: 'desktop', state: 'inbox-needs-reply', crop: frame('hero', 'desktop'), viewport: HERO_VIEWPORT, alt: '' },
  { id: 'replies-thread', stage: 'replies', device: 'desktop', state: 'thread', crop: frame('replies', 'desktop'), alt: 'An open email thread with the Reply, Forward and Reply with AI buttons.' },
  { id: 'replies-menu', stage: 'replies', device: 'desktop', state: 'thread-draft-menu', crop: { x: 492, y: 343, width: 408, height: 397 }, alt: '' },
  { id: 'replies-draft', stage: 'replies', device: 'desktop', state: 'thread-draft', crop: { x: 712, y: 268, width: 552, height: 532 }, alt: '' },
  { id: 'cleanup-idle', stage: 'cleanup', device: 'desktop', state: 'cleanup-idle', crop: frame('cleanup', 'desktop'), alt: 'The cleanup screen before a scan.' },
  { id: 'cleanup-scanned', stage: 'cleanup', device: 'desktop', state: 'cleanup-scanned', crop: frame('cleanup', 'desktop'), alt: '' },
  { id: 'palette-base', stage: 'palette', device: 'desktop', state: 'inbox-unsorted', crop: frame('palette', 'desktop'), alt: 'The inbox, ready for the command palette.' },
  { id: 'palette-open', stage: 'palette', device: 'desktop', state: 'palette-open', crop: frame('palette', 'desktop'), alt: '' },
  { id: 'palette-typed', stage: 'palette', device: 'desktop', state: 'palette-typed', crop: frame('palette', 'desktop'), alt: '' },
  { id: 'hero-unsorted-phone', stage: 'hero', device: 'phone', state: 'inbox-unsorted', crop: frame('hero', 'phone'), alt: 'The MailFlowAI inbox on a phone with the sample mailbox from the demo.' },
  { id: 'hero-sorted-phone', stage: 'hero', device: 'phone', state: 'inbox-sorted', crop: frame('hero', 'phone'), alt: '' },
  { id: 'hero-needs-reply-phone', stage: 'hero', device: 'phone', state: 'inbox-needs-reply', crop: frame('hero', 'phone'), alt: '' },
  { id: 'replies-phone', stage: 'replies', device: 'phone', state: 'thread-draft', crop: frame('replies', 'phone'), alt: 'A reply drafted by the assistant, open in the composer on a phone.' },
  { id: 'cleanup-phone', stage: 'cleanup', device: 'phone', state: 'cleanup-scanned', crop: frame('cleanup', 'phone'), alt: 'The cleanup screen listing senders after a scan, on a phone.' },
] as const satisfies readonly ShotSpec[];

export type ShotId = (typeof SHOTS)[number]['id'];

const SHOT_BY_ID: ReadonlyMap<string, ShotSpec> = new Map(SHOTS.map((shot) => [shot.id, shot]));

export const shotOf = (id: ShotId): ShotSpec => {
  const shot = SHOT_BY_ID.get(id);
  if (!shot) throw new Error(`Unknown shot ${id}`);
  return shot;
};

export const stageSize = (stage: StageId): Size => {
  const { width, height } = frame(stage, 'desktop');
  return { width, height };
};

export const stageWidth = (stage: StageId): number => stageSize(stage).width;

export const stageRect = (stage: StageId, device: Device): Rect | undefined => STAGES[stage][device];

export const placementOf = (shot: ShotSpec): Point => {
  const origin = frame(shot.stage, shot.device);
  return { x: shot.crop.x - origin.x, y: shot.crop.y - origin.y };
};

export const shotSrc = (id: ShotId, scheme: Scheme): string => `/landing/${id}-${scheme}.webp`;
