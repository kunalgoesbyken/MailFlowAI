import { AI_MODEL } from '@/lib/ai-route';
import { runsOn } from './content';

export function RunsOn() {
  return (
    <section className="section" aria-labelledby="runs-on-title">
      <div className="container">
        <div className="section__head">
          <h2 id="runs-on-title">{runsOn.title}</h2>
        </div>
        <dl className="spec">
          {runsOn.rows.map((row) => (
            <div className="spec__row" key={row.term}>
              <dt>{row.term}</dt>
              <dd>
                {row.detail}
                {'model' in row && (
                  <>
                    {' '}
                    model <code>{AI_MODEL}</code>.
                  </>
                )}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
