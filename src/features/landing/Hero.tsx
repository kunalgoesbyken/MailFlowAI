import { Actions } from './Actions';
import { Shot } from './Shot';
import { hero, signIn, tryDemo } from './content';

export function Hero() {
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="container hero__grid">
        <div className="hero__text">
          <h1 id="hero-title">{hero.title}</h1>
          <p className="lead">{hero.lead}</p>
          <Actions primary={tryDemo} secondary={signIn} />
          <p className="note">{hero.note}</p>
        </div>
        <figure className="shot" data-kind="product">
          <Shot name="inbox" priority />
        </figure>
      </div>
    </section>
  );
}
