import { features } from './content';

export function Features() {
  return (
    <section className="section section--band" aria-labelledby="features-title">
      <div className="container">
        <div className="section__head">
          <h2 id="features-title">{features.title}</h2>
        </div>
        <dl className="index">
          {features.items.map((item) => (
            <div className="index__item" key={item.term}>
              <dt>{item.term}</dt>
              <dd>{item.detail}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
