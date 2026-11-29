import { Actions } from './Actions';
import { Window } from './Window';
import { hero, signIn, tryDemo } from './content';

const SHEETS = ['marigold', 'blue', 'ink'] as const;

export function Hero() {
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero__text">
        <p className="chip">
          <span className="chip__tag">{hero.eyebrow.tag}</span>
          {hero.eyebrow.label}
        </p>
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
      </div>
      <div className="stage">
        {SHEETS.map((tone) => (
          <span className={`sheet sheet--${tone}`} key={tone} aria-hidden="true" />
        ))}
        <div className="stage__enter">
          <div className="stage__window">
            <Window name="inbox" priority />
          </div>
        </div>
      </div>
    </section>
  );
}
