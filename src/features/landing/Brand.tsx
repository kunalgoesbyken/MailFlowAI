import { nav } from './content';

export function Brand() {
  return (
    <a className="nav__brand" href="/" aria-label={`${nav.brand} home`}>
      {nav.brand}
    </a>
  );
}
