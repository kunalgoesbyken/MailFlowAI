import { AskPrompt } from './AskPrompt';
import { ask } from './content';

export function Ask() {
  return (
    <section className="band band--color ask" aria-labelledby="ask-title">
      <div className="container ask__grid">
        <div className="stack">
          <h2 id="ask-title">{ask.title}</h2>
          <p className="body-text">{ask.body}</p>
        </div>
        <AskPrompt />
      </div>
    </section>
  );
}
