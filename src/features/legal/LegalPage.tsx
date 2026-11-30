import { Button } from '@/components/ui/button';
import { Brand } from '@/features/landing/Brand';
import { COMPACT_CTA_CLASS } from '@/features/landing/cta';
import { Footer } from '@/features/landing/Footer';
import { openDemo } from '@/features/landing/content';
import type { LegalDocument } from './types';

const MAIN_ID = 'main';

export function LegalPage({ document }: { document: LegalDocument }) {
  return (
    <div className="landing">
      <header className="site-nav">
        <div className="container">
          <div className="nav">
            <Brand />
            <Button asChild className={COMPACT_CTA_CLASS}>
              <a href={openDemo.href}>{openDemo.label}</a>
            </Button>
          </div>
        </div>
      </header>
      <main id={MAIN_ID} className="container legal">
        <h1>{document.title}</h1>
        <p className="muted">Last updated {document.updated}</p>
        <p className="lead">{document.intro}</p>
        {document.sections.map((section) => (
          <section key={section.id} id={section.id} aria-labelledby={`${section.id}-title`} className="legal__section">
            <h2 id={`${section.id}-title`}>{section.title}</h2>
            {section.paragraphs?.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
            {section.items && (
              <ul>
                {section.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </main>
      <Footer />
    </div>
  );
}
