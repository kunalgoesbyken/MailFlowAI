import { Brand } from './Brand';
import { nav } from './content';

export function Nav() {
  return (
    <header className="container nav">
      <Brand />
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
