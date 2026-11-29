import type { CSSProperties } from 'react';
import { Eraser, PenLine, Tags, type LucideIcon } from 'lucide-react';
import { Actions } from './Actions';
import { Demo } from './Demo';
import { hero, intro, signIn, tryDemo, type IntroIcon } from './content';
import { stageWidth } from './shots';

const SHEETS = ['marigold', 'blue', 'ink'] as const;

const INTRO_ICONS: Record<IntroIcon, LucideIcon> = {
  sorting: Tags,
  replies: PenLine,
  cleanup: Eraser,
};

function HeroText() {
  return (
    <section className="hero" aria-labelledby="hero-title">
      <p className="eyebrow">{hero.eyebrow}</p>
      <h1 id="hero-title">{hero.title}</h1>
      <p className="lead">{hero.lead}</p>
      <Actions demo={tryDemo} />
      <div className="hero__aside">
        {hero.notes.map((note) => (
          <p className="muted" key={note}>
            {note}
          </p>
        ))}
        <a className="textlink" href={signIn.href}>
          {hero.signInLabel}
        </a>
      </div>
    </section>
  );
}

function Intro() {
  return (
    <section className="intro" aria-labelledby="intro-title">
      <h2 id="intro-title">{intro.title}</h2>
      <ul className="intro__rows">
        {intro.rows.map((row) => {
          const Icon = INTRO_ICONS[row.icon];
          return (
            <li key={row.icon}>
              <Icon className="intro__icon" aria-hidden="true" />
              <p>
                <strong>{row.strong}</strong>
                {row.rest}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Stage() {
  return (
    <div className="stage">
      {SHEETS.map((tone) => (
        <span className={`sheet sheet--${tone}`} key={tone} aria-hidden="true" />
      ))}
      <div className="stage__enter">
        <Demo id="triage" priority className="stage__window" />
      </div>
    </div>
  );
}

export function Top() {
  return (
    <div className="top" style={{ '--stage-w': `${stageWidth('hero')}px` } as CSSProperties}>
      <HeroText />
      <Stage />
      <Intro />
    </div>
  );
}
