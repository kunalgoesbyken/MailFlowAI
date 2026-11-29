import { AlarmClock, ChartColumn, ShieldCheck, Users, WifiOff, Workflow, type LucideIcon } from 'lucide-react';
import { Reveal } from './Reveal';
import { more, type MoreIcon } from './content';

const COLUMNS = 2;

const ICONS: Record<MoreIcon, LucideIcon> = {
  automations: Workflow,
  snooze: AlarmClock,
  insights: ChartColumn,
  offline: WifiOff,
  accounts: Users,
  trackers: ShieldCheck,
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
              <Reveal className="more__row" order={index % COLUMNS} key={item.term}>
                <dt>
                  <Icon className="more__icon" aria-hidden="true" />
                  {item.term}
                </dt>
                <dd>{item.detail}</dd>
              </Reveal>
            );
          })}
        </dl>
      </div>
    </section>
  );
}
