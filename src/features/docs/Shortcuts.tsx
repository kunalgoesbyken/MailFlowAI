import { getModifierKey, getShortcutGroups } from '@/features/flow/shortcuts';
import { slugify } from './markdown';

const MAC_MODIFIER = 'Cmd';

export function Shortcuts() {
  const modifier = getModifierKey();
  return (
    <>
      <p>
        Single-key shortcuts are paused while you type in a field. On a Mac, <kbd>{modifier}</kbd> is <kbd>{MAC_MODIFIER}</kbd>.
      </p>
      {getShortcutGroups().map((group) => (
        <section key={group.title} aria-labelledby={slugify(group.title)}>
          <h2 id={slugify(group.title)}>{group.title}</h2>
          <dl className="docs__keys">
            {group.items.map((item) => (
              <div key={item.label}>
                <dt>{item.label}</dt>
                <dd className="keys">
                  {item.keys.map((key) => (
                    <kbd key={key}>{key}</kbd>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </>
  );
}
