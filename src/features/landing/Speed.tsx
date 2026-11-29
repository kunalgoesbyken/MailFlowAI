import { ShortcutKeys } from './ShortcutKeys';
import { Window } from './Window';
import { speed } from './content';

export function Speed() {
  return (
    <section className="band band--color band--overlap speed" aria-labelledby="speed-title">
      <div className="container speed__grid">
        <div className="stack">
          <h2 id="speed-title">{speed.title}</h2>
          <p className="body-text">{speed.body}</p>
          <ShortcutKeys />
        </div>
        <div className="speed__shot">
          <Window name="palette" />
        </div>
      </div>
    </section>
  );
}
