import { statement } from './content';

export function Statement() {
  return (
    <section className="section section--band" aria-labelledby="statement-title">
      <div className="container stack">
        <h2 id="statement-title">{statement.title}</h2>
        <p className="statement">{statement.body}</p>
        <a className="textlink" href={statement.link.href}>
          {statement.link.label}
        </a>
      </div>
    </section>
  );
}
