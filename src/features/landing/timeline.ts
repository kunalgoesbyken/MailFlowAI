import type { Size } from './shots';

export type Inset = { top: number; right: number; bottom: number; left: number };
export type Pose = { opacity?: number; x?: number; y?: number; scale?: number; clip?: Partial<Inset> };
export type Beat = { at: number; pose: Pose; ease?: string };
export type ResolvedPose = { opacity: number; x: number; y: number; scale: number; clip: Inset };
export type PoseStyle = { opacity: string; transform: string; clipPath: string };

export const REST_POSE: ResolvedPose = { opacity: 1, x: 0, y: 0, scale: 1, clip: { top: 0, right: 0, bottom: 0, left: 0 } };

export const EASE = {
  linear: 'linear',
  smooth: 'cubic-bezier(0.4, 0, 0.2, 1)',
  pop: 'cubic-bezier(0.34, 1.32, 0.64, 1)',
  exit: 'cubic-bezier(0.55, 0.06, 0.68, 0.19)',
  settle: 'cubic-bezier(0.16, 1, 0.3, 1)',
  reveal: 'cubic-bezier(0.55, 0.09, 0.68, 0.53)',
  toggle: 'cubic-bezier(0.65, 0, 0.35, 1)',
  rows: (count: number): string => `steps(${count}, end)`,
} as const;

const merge = (base: ResolvedPose, pose: Pose): ResolvedPose => ({
  opacity: pose.opacity ?? base.opacity,
  x: pose.x ?? base.x,
  y: pose.y ?? base.y,
  scale: pose.scale ?? base.scale,
  clip: { ...base.clip, ...pose.clip },
});

export const percentOf = (value: number, total: number): string => `${(value / total) * 100}%`;

export const poseStyle = (pose: ResolvedPose, box: Size): PoseStyle => ({
  opacity: String(pose.opacity),
  transform: `translate(${percentOf(pose.x, box.width)}, ${percentOf(pose.y, box.height)}) scale(${pose.scale})`,
  clipPath: `inset(${pose.clip.top}% ${pose.clip.right}% ${pose.clip.bottom}% ${pose.clip.left}%)`,
});

export const resolvePose = (pose: Pose): ResolvedPose => merge(REST_POSE, pose);

export const toKeyframes = (duration: number, beats: readonly Beat[], box: Size): Keyframe[] => {
  const frames: Keyframe[] = [];
  let current = REST_POSE;
  let first: ResolvedPose | null = null;
  for (const beat of beats) {
    current = merge(current, beat.pose);
    first ??= current;
    frames.push({ offset: Math.min(beat.at / duration, 1), easing: beat.ease ?? EASE.linear, ...poseStyle(current, box) });
  }
  const last = frames[frames.length - 1];
  if (first && last && last.offset !== 1) frames.push({ offset: 1, ...poseStyle(first, box) });
  return frames;
};
