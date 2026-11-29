import { nav } from './content';

export function Nav() {
  return (
    <header className="container nav">
      <a className="nav__brand" href="/" aria-label={`${nav.brand} home`}>
        {nav.brand}
      </a>
      <nav aria-label="Primary">
        <ul className="nav__links">
          {nav.links.map((link) => (
            <li key={link.href}>
              <a href={link.href}>{link.label}</a>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
