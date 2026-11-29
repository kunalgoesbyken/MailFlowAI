import type { CSSProperties } from 'react';
import { Demo } from './Demo';
import { ShortcutKeys } from './ShortcutKeys';
import { speed } from './content';
import { stageWidth } from './shots';

export function Speed() {
  return (
    <section className="band band--paper speed" aria-labelledby="speed-title">
      <div className="container speed__grid" style={{ '--stage-w': `${stageWidth('palette')}px` } as CSSProperties}>
        <div className="speed__text">
          <div className="stack">
            <h2 id="speed-title">{speed.title}</h2>
            <p className="body-text">{speed.body}</p>
          </div>
          <ShortcutKeys />
        </div>
        <Demo id="palette" className="speed__demo" />
      </div>
    </section>
  );
}
