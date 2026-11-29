import { Actions } from './Actions';
import { close, openDemo } from './content';

export function Close() {
  return (
    <section className="section section--band" aria-labelledby="close-title">
      <div className="container close">
        <h2 id="close-title">{close.title}</h2>
        <p className="lead">{close.lead}</p>
        <Actions demo={openDemo} />
      </div>
    </section>
  );
}
