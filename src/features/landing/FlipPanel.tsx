import type { Ref } from 'react';
import { MARK_GLYPH, MARK_STROKE } from '@/components/Logo';

const WIDTH = 1440;
const HEIGHT = 260;
const GLYPH_UNITS = 24;
const STAGGER_DIVISOR = 8;

type Frame = { tone: string; count: number; size: number; shift: number };

export const FLIP_FRAMES = 6;

const FRAMES: readonly Frame[] = [
  { tone: 'marigold', count: 6, size: 200, shift: 0 },
  { tone: 'ink', count: 9, size: 140, shift: 40 },
  { tone: 'blue', count: 4, size: 260, shift: 0 },
  { tone: 'paper', count: 7, size: 180, shift: 60 },
  { tone: 'marigold-blue', count: 12, size: 110, shift: 0 },
  { tone: 'dark', count: 3, size: 300, shift: 100 },
];

const glyphsOf = ({ count, size, shift }: Frame): { x: number; y: number }[] =>
  Array.from({ length: count }, (_, index) => ({
    x: shift + (index * (WIDTH - shift)) / count + ((WIDTH - shift) / count - size) / 2,
    y: (HEIGHT - size) / 2 + (index % 2 === 0 ? 0 : size / STAGGER_DIVISOR),
  }));

export function FlipPanel({ ref }: { ref: Ref<HTMLDivElement> }) {
  return (
    <div className="flip" ref={ref} aria-hidden="true" data-frame="0">
      {FRAMES.map((frame) => (
        <svg className={`flip__frame flip__frame--${frame.tone}`} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="xMidYMid slice" key={frame.tone}>
          {glyphsOf(frame).map(({ x, y }) => (
            <path
              key={x}
              d={MARK_GLYPH}
              fill="none"
              stroke="currentColor"
              strokeWidth={MARK_STROKE}
              strokeLinecap="round"
              strokeLinejoin="round"
              transform={`translate(${x} ${y}) scale(${frame.size / GLYPH_UNITS})`}
            />
          ))}
        </svg>
      ))}
    </div>
  );
}
