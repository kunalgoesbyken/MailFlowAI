import type { ShotId } from './shots';
import { EASE, type Beat, type Pose } from './timeline';

type Anchored = { origin?: string };
type ShotLayer = Anchored & { kind: 'shot'; desktop: ShotId; phone?: ShotId; beats: readonly Beat[]; end: Pose };
type CursorLayer = { kind: 'cursor'; beats: readonly Beat[]; end: Pose };
type KeysLayer = { kind: 'keys'; keys: readonly string[]; beats: readonly Beat[]; end: Pose };

export type DemoLayer = ShotLayer | CursorLayer | KeysLayer;
export type DemoSpec = { id: string; duration: number; layers: readonly DemoLayer[] };

const HIDDEN: Pose = { opacity: 0 };
const STILL: readonly Beat[] = [];
const PRESSED = 0.86;

const base = (desktop: ShotId, phone?: ShotId): ShotLayer => ({ kind: 'shot', desktop, phone, beats: STILL, end: {} });

const press = (at: number, pose: Pose): Beat[] => [
  { at, pose: { ...pose, scale: PRESSED }, ease: EASE.settle },
  { at: at + 0.12, pose: { ...pose, scale: 1 }, ease: EASE.smooth },
];

const glide = (from: number, to: number, pose: Pose): Beat[] => [
  { at: from, pose: { opacity: 0 }, ease: EASE.smooth },
  { at: to, pose: { ...pose, opacity: 1 } },
];

const cursor = (beats: readonly Beat[]): CursorLayer => ({ kind: 'cursor', beats, end: HIDDEN });

const TRIAGE_DURATION = 9;

const triage: DemoSpec = {
  id: 'triage',
  duration: TRIAGE_DURATION,
  layers: [
    base('inbox', 'inbox-phone'),
    {
      kind: 'shot',
      desktop: 'inbox-sorting',
      phone: 'inbox-sorting-phone',
      end: HIDDEN,
      beats: [
        { at: 0, pose: { opacity: 0, y: 6 } },
        { at: 0.8, pose: { opacity: 0, y: 6 }, ease: EASE.pop },
        { at: 1.18, pose: { opacity: 1, y: 0 } },
        { at: 3.5, pose: {}, ease: EASE.exit },
        { at: 3.8, pose: { opacity: 0 } },
      ],
    },
    {
      kind: 'shot',
      desktop: 'inbox-sorted',
      phone: 'inbox-sorted-phone',
      end: {},
      beats: [
        { at: 0, pose: { clip: { bottom: 100 } } },
        { at: 1.8, pose: {}, ease: EASE.reveal },
        { at: 2.25, pose: { clip: { bottom: 67 } } },
        { at: 2.4, pose: {}, ease: EASE.reveal },
        { at: 2.85, pose: { clip: { bottom: 34 } } },
        { at: 3, pose: {}, ease: EASE.reveal },
        { at: 3.45, pose: { clip: { bottom: 0 } } },
        { at: 8.2, pose: {}, ease: EASE.smooth },
        { at: 8.8, pose: { opacity: 0 } },
        { at: 8.85, pose: { clip: { bottom: 100 } } },
      ],
    },
    {
      kind: 'shot',
      desktop: 'inbox-needs-reply',
      phone: 'inbox-needs-reply-phone',
      end: HIDDEN,
      beats: [
        { at: 0, pose: { opacity: 0 } },
        { at: 5.2, pose: {}, ease: EASE.smooth },
        { at: 5.5, pose: { opacity: 1 } },
        { at: 8.2, pose: {}, ease: EASE.smooth },
        { at: 8.8, pose: { opacity: 0 } },
      ],
    },
    cursor([
      { at: 0, pose: { opacity: 0, x: 520, y: 330 } },
      ...glide(4, 4.9, { x: 262, y: 92 }),
      ...press(5, { x: 262, y: 92 }),
      { at: 6, pose: { x: 300, y: 200 }, ease: EASE.smooth },
      { at: 6.4, pose: { opacity: 0 } },
    ]),
  ],
};

const replies: DemoSpec = {
  id: 'replies',
  duration: 10,
  layers: [
    base('thread', 'thread-draft-phone'),
    {
      kind: 'shot',
      desktop: 'thread-menu',
      origin: '0 100%',
      end: HIDDEN,
      beats: [
        { at: 0, pose: { opacity: 0, scale: 0.96 } },
        { at: 1.3, pose: {}, ease: EASE.pop },
        { at: 1.68, pose: { opacity: 1, scale: 1 } },
        { at: 3.1, pose: {}, ease: EASE.exit },
        { at: 3.35, pose: { opacity: 0, scale: 0.98 } },
      ],
    },
    {
      kind: 'shot',
      desktop: 'thread-draft',
      end: {},
      beats: [
        { at: 0, pose: { opacity: 0, y: 16, clip: { bottom: 70 } } },
        { at: 3.3, pose: {}, ease: EASE.settle },
        { at: 3.7, pose: { opacity: 1, y: 0 }, ease: EASE.rows(10) },
        { at: 6.7, pose: { clip: { bottom: 0 } } },
        { at: 8.4, pose: {}, ease: EASE.smooth },
        { at: 9, pose: { opacity: 0 } },
      ],
    },
    cursor([
      { at: 0, pose: { opacity: 0, x: 480, y: 420 } },
      ...glide(0.3, 1, { x: 250, y: 512 }),
      ...press(1.05, { x: 250, y: 512 }),
      { at: 2, pose: { x: 250, y: 512 }, ease: EASE.smooth },
      { at: 2.6, pose: { x: 236, y: 395 } },
      ...press(2.7, { x: 236, y: 395 }),
      { at: 3.6, pose: { opacity: 1 }, ease: EASE.smooth },
      { at: 4, pose: { opacity: 0 } },
    ]),
  ],
};

const cleanup: DemoSpec = {
  id: 'cleanup',
  duration: 8,
  layers: [
    base('cleanup', 'cleanup-scanned-phone'),
    {
      kind: 'shot',
      desktop: 'cleanup-scanned',
      end: {},
      beats: [
        { at: 0, pose: { clip: { bottom: 100 } } },
        { at: 1, pose: {}, ease: EASE.rows(7) },
        { at: 3.4, pose: { clip: { bottom: 0 } } },
        { at: 7, pose: {}, ease: EASE.smooth },
        { at: 7.5, pose: { opacity: 0 } },
        { at: 7.55, pose: { clip: { bottom: 100 } } },
      ],
    },
    cursor([
      { at: 0, pose: { opacity: 0, x: 520, y: 420 } },
      ...glide(0.2, 0.8, { x: 330, y: 255 }),
      ...press(0.85, { x: 330, y: 255 }),
      { at: 1.6, pose: { opacity: 1 }, ease: EASE.smooth },
      { at: 2, pose: { opacity: 0 } },
    ]),
  ],
};

const palette: DemoSpec = {
  id: 'palette',
  duration: 7,
  layers: [
    base('inbox'),
    {
      kind: 'shot',
      desktop: 'palette',
      end: {},
      beats: [
        { at: 0, pose: { opacity: 0 } },
        { at: 0.9, pose: {}, ease: EASE.smooth },
        { at: 1.15, pose: { opacity: 1 } },
        { at: 6.3, pose: {}, ease: EASE.smooth },
        { at: 6.6, pose: { opacity: 0 } },
      ],
    },
    {
      kind: 'shot',
      desktop: 'palette-typed',
      end: HIDDEN,
      beats: [
        { at: 0, pose: { opacity: 0 } },
        { at: 3, pose: {}, ease: EASE.smooth },
        { at: 3.18, pose: { opacity: 1 } },
        { at: 6.3, pose: {}, ease: EASE.smooth },
        { at: 6.6, pose: { opacity: 0 } },
      ],
    },
    {
      kind: 'keys',
      keys: ['Ctrl', 'K'],
      end: HIDDEN,
      beats: [
        { at: 0, pose: { opacity: 0, scale: 0.7 } },
        { at: 0.3, pose: {}, ease: EASE.pop },
        { at: 0.66, pose: { opacity: 1, scale: 1 } },
        { at: 0.8, pose: {}, ease: EASE.settle },
        { at: 0.9, pose: { scale: PRESSED } },
        { at: 1.02, pose: { scale: 1 } },
        { at: 1.6, pose: {}, ease: EASE.exit },
        { at: 1.9, pose: { opacity: 0, scale: 0.9 } },
      ],
    },
  ],
};

export const DEMOS = { triage, replies, cleanup, palette } as const satisfies Record<string, DemoSpec>;
export type DemoId = keyof typeof DEMOS;
