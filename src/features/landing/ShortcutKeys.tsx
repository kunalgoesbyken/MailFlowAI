import { getShortcutGroups } from '@/features/flow/shortcuts';
import { speed } from './content';

const singleKeys = getShortcutGroups()
  .flatMap((group) => group.items)
  .filter((item) => item.keys.length === 1 && item.keys[0].length === 1)
  .map((item) => ({ key: item.keys[0], label: item.label }));

export function ShortcutKeys() {
  return (
    <ul className="keys" aria-label={speed.keysLabel}>
      {singleKeys.map(({ key, label }) => (
        <li key={key}>
          <kbd title={label} aria-label={`${key}: ${label}`}>
            {key}
          </kbd>
        </li>
      ))}
    </ul>
  );
}
