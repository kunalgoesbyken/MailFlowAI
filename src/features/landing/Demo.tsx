'use client';

import { useRef, type CSSProperties } from 'react';
import { cn } from '@/lib/utils';
import { DEMOS, type DemoId, type DemoLayer } from './demos';
import { VIEWPORTS, shotOf, type ShotId } from './shots';
import { ShotPicture } from './ShotPicture';
import { poseStyle, resolvePose } from './timeline';
import { useDemoLoop } from './use-demo-loop';

type CssVars = CSSProperties & Record<`--${string}`, string | number | undefined>;

const cropVars = (prefix: string, id: ShotId | undefined): CssVars => {
  if (!id) return {};
  const { crop } = shotOf(id);
  return { [`--${prefix}x`]: crop.x, [`--${prefix}y`]: crop.y, [`--${prefix}w`]: crop.width, [`--${prefix}h`]: crop.height };
};

const endVars = (layer: DemoLayer): CssVars => {
  const end = poseStyle(resolvePose(layer.end));
  return { '--end-opacity': end.opacity, '--end-transform': end.transform, '--end-clip': end.clipPath };
};

function Cursor() {
  return (
    <svg className="demo__cursor-mark" viewBox="0 0 20 24" width="20" height="24" aria-hidden="true">
      <path d="M2 1.5v17l4.6-4.1 3.3 7.2 3-1.4-3.2-7 6.3-.3L2 1.5Z" fill="#fff" stroke="#231f1a" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

function LayerView({ layer, index, priority }: { layer: DemoLayer; index: number; priority: boolean }) {
  const animated = layer.beats.length > 0;
  const common = { 'data-layer': index, 'data-animated': animated ? '' : undefined };
  if (layer.kind === 'cursor') {
    return (
      <span className="demo__cursor" aria-hidden="true" style={endVars(layer)} {...common}>
        <Cursor />
      </span>
    );
  }
  if (layer.kind === 'keys') {
    return (
      <div className="demo__keys" aria-hidden="true">
        <span style={endVars(layer)} {...common}>
          {layer.keys.map((key) => (
            <kbd key={key}>{key}</kbd>
          ))}
        </span>
      </div>
    );
  }
  const style: CssVars = { ...cropVars('', layer.desktop), ...cropVars('p', layer.phone), ...endVars(layer), '--origin': layer.origin };
  return (
    <div className="demo__layer" data-phone={layer.phone ? '' : undefined} style={style} {...common}>
      <ShotPicture desktop={layer.desktop} phone={layer.phone} priority={priority && index === 0} />
    </div>
  );
}

export function Demo({ id, priority = false, className }: { id: DemoId; priority?: boolean; className?: string }) {
  const spec = DEMOS[id];
  const stageRef = useRef<HTMLDivElement>(null);
  useDemoLoop(stageRef, spec);
  const style: CssVars = {
    '--sw': VIEWPORTS.desktop.width,
    '--sh': VIEWPORTS.desktop.height,
    '--psw': VIEWPORTS.phone.width,
    '--psh': VIEWPORTS.phone.height,
  };
  return (
    <div className={cn('demo', className)} data-demo={id} ref={stageRef} style={style}>
      {spec.layers.map((layer, index) => (
        <LayerView key={index} layer={layer} index={index} priority={priority} />
      ))}
    </div>
  );
}
