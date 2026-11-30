import { Footer } from '@/features/landing/Footer';
import { Nav } from '@/features/landing/Nav';
import { meta } from '@/features/landing/content';
import { HOME_PATH } from '@/lib/routes';
import { loadDoc } from './content';
import { slugify } from './markdown';
import { DOC_PAGES, docPath, type DocPage } from './pages';

const MAIN_ID = 'main';

const labels = { pages: 'Docs pages', onThisPage: 'On this page' };

export async function DocsPage({ page }: { page: DocPage }) {
  const { headings, body } = await loadDoc(page.slug);

  return (
    <div className="landing">
      <a className="skip" href={`#${MAIN_ID}`}>
        {meta.skip}
      </a>
      <Nav base={HOME_PATH} />
      <div className="container docs">
        <nav className="docs__nav" aria-label={labels.pages}>
          <ul>
            {DOC_PAGES.map((item) => (
              <li key={item.slug}>
                <a href={docPath(item.slug)} aria-current={item.slug === page.slug ? 'page' : undefined}>
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <main id={MAIN_ID} className="docs__main">
          <h1>{page.title}</h1>
          <p className="lead">{page.description}</p>
          <nav className="docs__toc" aria-label={labels.onThisPage}>
            <h2>{labels.onThisPage}</h2>
            <ul>
              {headings.map((heading) => (
                <li key={heading}>
                  <a href={`#${slugify(heading)}`}>{heading}</a>
                </li>
              ))}
            </ul>
          </nav>
          <div className="docs__body">{body}</div>
        </main>
      </div>
      <Footer />
    </div>
  );
}
