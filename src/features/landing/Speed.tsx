import { ShortcutKeys } from './ShortcutKeys';
import { Shot } from './Shot';
import { speed } from './content';

export function Speed() {
  return (
    <section className="section section--band" aria-labelledby="speed-title">
      <div className="container speed">
        <div className="stack">
          <h2 id="speed-title">{speed.title}</h2>
          <p className="body-text">{speed.body}</p>
          <ShortcutKeys />
        </div>
        <figure className="shot">
          <Shot name="palette" />
        </figure>
      </div>
    </section>
  );
}
