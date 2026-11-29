'use client';

import { useRef, useState, type KeyboardEvent } from 'react';
import { Shot } from './Shot';
import { ShortcutKeys } from './ShortcutKeys';
import { screens } from './content';

const STEP: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1 };

export function Screens() {
  const [active, setActive] = useState(0);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const count = screens.tabs.length;

  const select = (index: number): void => {
    setActive(index);
    tabRefs.current[index]?.focus();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key === 'Home') select(0);
    else if (event.key === 'End') select(count - 1);
    else if (event.key in STEP) select((active + STEP[event.key] + count) % count);
    else return;
    event.preventDefault();
  };

  return (
    <section className="section section--band" aria-labelledby="screens-title">
      <div className="container">
        <div className="section__head">
          <h2 id="screens-title">{screens.title}</h2>
        </div>
        <div className="switch__tabs" role="tablist" aria-label="Demo screens" onKeyDown={onKeyDown}>
          {screens.tabs.map((tab, index) => (
            <button
              key={tab.id}
              ref={(node) => {
                tabRefs.current[index] = node;
              }}
              type="button"
              role="tab"
              id={`tab-${tab.id}`}
              aria-selected={index === active}
              aria-controls={`panel-${tab.id}`}
              tabIndex={index === active ? 0 : -1}
              className="switch__tab"
              onClick={() => setActive(index)}
            >
              {tab.label}
            </button>
          ))}
        </div>
        {screens.tabs.map((tab, index) => (
          <figure
            key={tab.id}
            role="tabpanel"
            id={`panel-${tab.id}`}
            aria-labelledby={`tab-${tab.id}`}
            hidden={index !== active}
            className="switch__panel shot"
            data-kind="product"
          >
            <Shot name={tab.shot} />
            <figcaption className="switch__caption">
              <h3>{tab.heading}</h3>
              <p>{tab.body}</p>
              {'keys' in tab && <ShortcutKeys />}
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
