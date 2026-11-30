import type { Metadata } from 'next';
import { preload } from 'react-dom';
import { Ask } from '@/features/landing/Ask';
import { Close } from '@/features/landing/Close';
import { Features } from '@/features/landing/Features';
import { Footer } from '@/features/landing/Footer';
import { FooterReveal } from '@/features/landing/FooterReveal';
import { More } from '@/features/landing/More';
import { Nav } from '@/features/landing/Nav';
import { SelfHost } from '@/features/landing/SelfHost';
import { Speed } from '@/features/landing/Speed';
import { Statement } from '@/features/landing/Statement';
import { Top } from '@/features/landing/Top';
import { DISPLAY_FONT_URL, meta } from '@/features/landing/content';
import '@/features/landing/landing.css';
import '@/features/landing/motion.css';

const MAIN_ID = 'main';

export const metadata: Metadata = {
  title: meta.title,
  description: meta.description,
  alternates: { canonical: '/' },
  openGraph: { type: 'website', url: '/', title: meta.title, description: meta.description, images: [meta.image] },
  twitter: { card: 'summary_large_image', title: meta.title, description: meta.description, images: [meta.image] },
};

export default function HomePage() {
  preload(DISPLAY_FONT_URL, { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' });
  return (
    <div className="landing">
      <a className="skip" href={`#${MAIN_ID}`}>
        {meta.skip}
      </a>
      <Nav />
      <FooterReveal>
        <main id={MAIN_ID}>
          <Top />
          <Statement />
          <Features />
          <Ask />
          <Speed />
          <More />
          <SelfHost />
          <Close />
        </main>
        <Footer />
      </FooterReveal>
    </div>
  );
}
