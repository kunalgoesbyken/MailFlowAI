import type { ReactNode } from 'react';
import { Brand } from './Brand';
import { GitHubLink } from './GitHubLink';
import { footer, wordmark } from './content';

type Column = { title: string; links: { label: string; href: string }[] };

function FooterColumn({ title, links, children }: Column & { children?: ReactNode }) {
  return (
    <nav className="foot__col" aria-label={title}>
      <h2>{title}</h2>
      <ul>
        {links.map((link) => (
          <li key={link.href}>
            <a href={link.href}>{link.label}</a>
          </li>
        ))}
        {children}
      </ul>
    </nav>
  );
}

export function Footer() {
  return (
    <footer className="foot">
      <div className="container foot__grid">
        <div className="foot__brand">
          <Brand />
          <p>{footer.line}</p>
        </div>
        <FooterColumn {...footer.use} />
        <FooterColumn {...footer.learn}>
          <li>
            <GitHubLink>{footer.repoLabel}</GitHubLink>
          </li>
        </FooterColumn>
        <FooterColumn {...footer.madeBy} />
      </div>
      <div className="container foot__legal">
        <p>
          {footer.legal.text} <a href={footer.legal.license.href}>{footer.legal.license.label}</a>.
        </p>
      </div>
      <div className="container foot__mark">
        <p className="foot__wordmark" aria-hidden="true">
          {wordmark}
        </p>
      </div>
    </footer>
  );
}
