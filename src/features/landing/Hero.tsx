import { Actions } from './Actions';
import { Shot } from './Shot';
import { hero, signIn, tryDemo } from './content';

export function Hero() {
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero__text">
        <h1 id="hero-title">{hero.title}</h1>
        <p className="lead">{hero.lead}</p>
        <Actions demo={tryDemo} />
        <div className="hero__aside">
          <p className="muted">{hero.note}</p>
          <a className="textlink" href={signIn.href}>
            {hero.signInLabel}
          </a>
        </div>
      </div>
      <figure className="shot hero__shot">
        <Shot name="inbox" priority />
      </figure>
    </section>
  );
}
