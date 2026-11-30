'use client';

import { useRef, type CSSProperties } from 'react';
import { cn } from '@/lib/utils';
import { DEMOS, type DemoId, type DemoLayer } from './demos';
import { placementOf, shotOf, stageRect, type ShotId } from './shots';
import { ShotPicture } from './ShotPicture';
import { poseStyle, resolvePose } from './timeline';
import { useDemoLoop } from './use-demo-loop';

type CssVars = CSSProperties & Record<`--${string}`, string | number | undefined>;

const geometryVars = (prefix: string, id: ShotId | undefined): CssVars => {
  if (!id) return {};
  const shot = shotOf(id);
  const { x, y } = placementOf(shot);
  return { [`--${prefix}x`]: x, [`--${prefix}y`]: y, [`--${prefix}w`]: shot.crop.width, [`--${prefix}h`]: shot.crop.height };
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

function ShotLayerView({ layer, index, priority }: { layer: Extract<DemoLayer, { kind: 'shot' }>; index: number; priority: boolean }) {
  const pill = shotOf(layer.desktop).pill;
  const style: CssVars = { ...geometryVars('', layer.desktop), ...geometryVars('p', layer.phone), ...endVars(layer), '--origin': layer.origin };
  return (
    <div
      className={cn('demo__layer', pill && 'demo__layer--pill')}
      data-layer={index}
      data-animated={layer.beats.length > 0 ? '' : undefined}
      data-phone={layer.phone ? '' : undefined}
      style={style}
    >
      <ShotPicture desktop={layer.desktop} phone={layer.phone} priority={priority && index === 0} />
    </div>
  );
}

function OverlayView({ layer, index }: { layer: Exclude<DemoLayer, { kind: 'shot' }>; index: number }) {
  const common = { 'data-layer': index, 'data-animated': '', style: endVars(layer) };
  if (layer.kind === 'cursor') {
    return (
      <span className="demo__cursor" aria-hidden="true" {...common}>
        <Cursor />
      </span>
    );
  }
  return (
    <div className="demo__keys" aria-hidden="true">
      <span {...common}>
        {layer.keys.map((key) => (
          <kbd key={key}>{key}</kbd>
        ))}
      </span>
    </div>
  );
}

export function Demo({ id, priority = false, className }: { id: DemoId; priority?: boolean; className?: string }) {
  const spec = DEMOS[id];
  const stageRef = useRef<HTMLDivElement>(null);
  useDemoLoop(stageRef, spec);
  const desktop = stageRect(spec.stage, 'desktop');
  const phone = stageRect(spec.stage, 'phone');
  const style: CssVars = { '--sw': desktop?.width, '--sh': desktop?.height, '--psw': phone?.width, '--psh': phone?.height };
  return (
    <div className={cn('demo', className)} data-demo={id} ref={stageRef} style={style}>
      <div className="demo__shots" data-fade={spec.fade.desktop.join(' ')} data-fade-phone={spec.fade.phone.join(' ')}>
        {spec.layers.map((layer, index) => (layer.kind === 'shot' ? <ShotLayerView key={index} layer={layer} index={index} priority={priority} /> : null))}
      </div>
      {spec.layers.map((layer, index) => (layer.kind === 'shot' ? null : <OverlayView key={index} layer={layer} index={index} />))}
    </div>
  );
}
