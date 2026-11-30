import { Logo } from '@/components/Logo';
import { nav } from './content';

export function Brand() {
  return (
    <a className="brand" href="/" aria-label={`${nav.brand} home`}>
      <Logo withWordmark />
    </a>
  );
}
