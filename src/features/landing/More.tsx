import { AlarmClock, ChartColumn, Users, WifiOff, Workflow, type LucideIcon } from 'lucide-react';
import { Reveal } from './Reveal';
import { more, type MoreIcon } from './content';

const COLUMNS = 3;

const ICONS: Record<MoreIcon, LucideIcon> = {
  automations: Workflow,
  snooze: AlarmClock,
  insights: ChartColumn,
  offline: WifiOff,
  accounts: Users,
};

export function More() {
  return (
    <section className="section" aria-labelledby="more-title">
      <div className="container stack">
        <h2 id="more-title">{more.title}</h2>
        <dl className="more">
          {more.items.map((item, index) => {
            const Icon = ICONS[item.icon];
            return (
              <Reveal className="tile" order={index % COLUMNS} key={item.term}>
                <Icon className="tile__icon" />
                <dt>{item.term}</dt>
                <dd>{item.detail}</dd>
              </Reveal>
            );
          })}
          <Reveal className="tile tile--soon" order={more.items.length % COLUMNS}>
            <dt>{more.providers.term}</dt>
            <dd>{more.providers.detail}</dd>
          </Reveal>
        </dl>
      </div>
    </section>
  );
}
