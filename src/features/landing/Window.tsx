import { Shot } from './Shot';
import type { ShotName } from './content';

export function Window({ name, priority = false }: { name: ShotName; priority?: boolean }) {
  return (
    <figure className="window">
      <Shot name={name} priority={priority} />
    </figure>
  );
}
