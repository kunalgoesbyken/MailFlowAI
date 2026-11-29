import { Button } from '@/components/ui/button';
import { Brand } from './Brand';
import { COMPACT_CTA_CLASS } from './cta';
import { GitHubLink } from './GitHubLink';
import { nav } from './content';

export function Nav() {
  return (
    <header className="site-nav">
      <div className="container">
        <div className="nav">
          <Brand />
          <nav aria-label="Primary">
            <ul className="nav__links">
              {nav.links.map((link) => (
                <li className="nav__text" key={link.href}>
                  <a href={link.href}>{link.label}</a>
                </li>
              ))}
              <li className="nav__github">
                <GitHubLink className="github">
                  <span className="nav__text">{nav.github.label}</span>
                </GitHubLink>
              </li>
              <li>
                <Button asChild className={COMPACT_CTA_CLASS}>
                  <a href={nav.demo.href}>{nav.demo.label}</a>
                </Button>
              </li>
            </ul>
          </nav>
        </div>
      </div>
    </header>
  );
}
