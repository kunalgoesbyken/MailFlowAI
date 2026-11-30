'use client';

import { useRef, type CSSProperties } from 'react';
import { cn } from '@/lib/utils';
import { DEMOS, boxOf, type DemoId, type DemoLayer, type DemoSpec } from './demos';
import { placementOf, shotOf, stageRect, type Rect, type ShotId } from './shots';
import { ShotPicture } from './ShotPicture';
import { percentOf, poseStyle, resolvePose } from './timeline';
import { useDemoLoop } from './use-demo-loop';

type CssVars = CSSProperties & Record<`--${string}`, string | number | undefined>;
type KeysLayer = Extract<DemoLayer, { kind: 'keys' }>;

const geometryVars = (prefix: string, id: ShotId | undefined, stage: Rect | undefined): CssVars => {
  if (!id || !stage) return {};
  const shot = shotOf(id);
  const { x, y } = placementOf(shot);
  return {
    [`--${prefix}x`]: percentOf(x, stage.width),
    [`--${prefix}y`]: percentOf(y, stage.height),
    [`--${prefix}w`]: percentOf(shot.crop.width, stage.width),
    [`--${prefix}h`]: percentOf(shot.crop.height, stage.height),
  };
};

const endVars = (spec: DemoSpec, layer: DemoLayer): CssVars => {
  const end = poseStyle(resolvePose(layer.end), boxOf(spec, layer));
  return { '--end-opacity': end.opacity, '--end-transform': end.transform, '--end-clip': end.clipPath };
};

function Cursor() {
  return (
    <svg className="demo__cursor-mark" viewBox="0 0 20 24" width="20" height="24" aria-hidden="true">
      <path d="M2 1.5v17l4.6-4.1 3.3 7.2 3-1.4-3.2-7 6.3-.3L2 1.5Z" fill="#fff" stroke="#231f1a" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

type ShotLayerViewProps = { spec: DemoSpec; layer: Extract<DemoLayer, { kind: 'shot' }>; index: number; priority: boolean; desktop: Rect | undefined; phone: Rect | undefined };

function ShotLayerView({ spec, layer, index, priority, desktop, phone }: ShotLayerViewProps) {
  const style: CssVars = { ...geometryVars('', layer.desktop, desktop), ...geometryVars('p', layer.phone, phone), ...endVars(spec, layer), '--origin': layer.origin };
  return (
    <div className="demo__layer" data-layer={index} data-animated={layer.beats.length > 0 ? '' : undefined} data-phone={layer.phone ? '' : undefined} style={style}>
      <ShotPicture desktop={layer.desktop} phone={layer.phone} priority={priority && index === 0} />
    </div>
  );
}

function KeysView({ spec, layer, index }: { spec: DemoSpec; layer: KeysLayer; index: number }) {
  return (
    <div className="demo__keys" aria-hidden="true">
      <span data-layer={index} data-animated="" style={endVars(spec, layer)}>
        {layer.keys.map((key) => (
          <kbd key={key}>{key}</kbd>
        ))}
      </span>
    </div>
  );
}

export function Demo({ id, priority = false, className }: { id: DemoId; priority?: boolean; className?: string }) {
  const spec: DemoSpec = DEMOS[id];
  const stageRef = useRef<HTMLDivElement>(null);
  useDemoLoop(stageRef, spec);
  const desktop = stageRect(spec.stage, 'desktop');
  const phone = stageRect(spec.stage, 'phone');
  const style: CssVars = { '--sw': desktop?.width, '--sh': desktop?.height, '--psw': phone?.width, '--psh': phone?.height };
  return (
    <div className={cn('demo-frame', className)} ref={stageRef}>
      <div className="demo" data-demo={id} style={style}>
        <div className="demo__shots" data-fade={spec.fade.desktop.join(' ')} data-fade-phone={spec.fade.phone.join(' ')}>
          {spec.layers.map((layer, index) =>
            layer.kind === 'shot' ? <ShotLayerView key={index} spec={spec} layer={layer} index={index} priority={priority} desktop={desktop} phone={phone} /> : null,
          )}
        </div>
        {spec.layers.map((layer, index) =>
          layer.kind === 'cursor' ? (
            <span className="demo__cursor" aria-hidden="true" key={index} data-layer={index} data-animated="" style={endVars(spec, layer)}>
              <Cursor />
            </span>
          ) : null,
        )}
      </div>
      {spec.layers.map((layer, index) => (layer.kind === 'keys' ? <KeysView key={index} spec={spec} layer={layer} index={index} /> : null))}
    </div>
  );
}
