import { Button } from '@/components/ui/button';
import { Brand } from './Brand';
import { COMPACT_CTA_CLASS } from './cta';
import { GitHubLink } from './GitHubLink';
import { nav } from './content';

const hrefOf = (href: string, base: string): string => (href.startsWith('#') ? `${base}${href}` : href);

export function Nav({ base = '' }: { base?: string }) {
  return (
    <header className="site-nav">
      <div className="container">
        <div className="nav">
          <Brand />
          <nav aria-label="Primary">
            <ul className="nav__links">
              {nav.links.map((link) => (
                <li className="nav__text" key={link.href}>
                  <a href={hrefOf(link.href, base)}>{link.label}</a>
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
