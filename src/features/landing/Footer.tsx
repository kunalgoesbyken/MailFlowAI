import { footer, nav } from './content';

export function Footer() {
  return (
    <footer className="foot">
      <div className="container foot__grid">
        <div className="foot__brand">
          <a className="nav__brand" href="/" aria-label={`${nav.brand} home`}>
            {nav.brand}
          </a>
          <p>{footer.line}</p>
        </div>
        {footer.columns.map((column) => (
          <nav className="foot__col" key={column.title} aria-label={column.title}>
            <h2>{column.title}</h2>
            <ul>
              {column.links.map((link) => (
                <li key={link.href}>
                  <a href={link.href}>{link.label}</a>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
    </footer>
  );
}
