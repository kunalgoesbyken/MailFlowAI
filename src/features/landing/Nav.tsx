import { Brand } from './Brand';
import { GitHubLink } from './GitHubLink';
import { nav } from './content';

export function Nav() {
  return (
    <header className="container nav">
      <Brand />
      <nav aria-label="Primary">
        <ul className="nav__links">
          {nav.links.map((link) => (
            <li className="nav__text" key={link.href}>
              <a href={link.href}>{link.label}</a>
            </li>
          ))}
          <li>
            <GitHubLink className="github">
              <span className="nav__text">{nav.github.label}</span>
            </GitHubLink>
          </li>
        </ul>
      </nav>
    </header>
  );
}
