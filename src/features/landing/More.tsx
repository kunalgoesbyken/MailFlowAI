import { more } from './content';

export function More() {
  return (
    <section className="section" aria-labelledby="more-title">
      <div className="container stack">
        <h2 id="more-title">{more.title}</h2>
        <dl className="more">
          {more.items.map((item) => (
            <div className="more__row" key={item.term}>
              <dt>{item.term}</dt>
              <dd>{item.detail}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
