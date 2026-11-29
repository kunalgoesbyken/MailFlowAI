import { Reveal } from './Reveal';
import { statement } from './content';

export function Statement() {
  return (
    <section className="band band--dark statement" aria-labelledby="statement-title">
      <div className="container statement__body">
        <h2 id="statement-title" className="statement__title">
          {statement.title}
        </h2>
        <p className="statement__lead">{statement.body}</p>
        <a className="textlink" href={statement.link.href}>
          {statement.link.label}
        </a>
        <dl className="facts">
          {statement.facts.map((fact, index) => (
            <Reveal className="facts__item" order={index} key={fact.term}>
              <dt>{fact.term}</dt>
              <dd>{fact.detail}</dd>
            </Reveal>
          ))}
        </dl>
      </div>
    </section>
  );
}
