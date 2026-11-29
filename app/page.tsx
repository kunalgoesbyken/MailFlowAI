import type { Metadata } from 'next';
import { Close } from '@/features/landing/Close';
import { Footer } from '@/features/landing/Footer';
import { Hero } from '@/features/landing/Hero';
import { More } from '@/features/landing/More';
import { Nav } from '@/features/landing/Nav';
import { SelfHost } from '@/features/landing/SelfHost';
import { Showcase } from '@/features/landing/Showcase';
import { Sorting } from '@/features/landing/Sorting';
import { Speed } from '@/features/landing/Speed';
import { Statement } from '@/features/landing/Statement';
import { meta, showcases } from '@/features/landing/content';
import '@/features/landing/landing.css';

const MAIN_ID = 'main';

export const metadata: Metadata = {
  title: meta.title,
  description: meta.description,
  alternates: { canonical: '/' },
  openGraph: { type: 'website', url: '/', title: meta.title, description: meta.description, images: [meta.image] },
  twitter: { card: 'summary_large_image', title: meta.title, description: meta.description, images: [meta.image] },
};

export default function HomePage() {
  return (
    <div className="landing">
      <a className="skip" href={`#${MAIN_ID}`}>
        {meta.skip}
      </a>
      <Nav />
      <main id={MAIN_ID}>
        <Hero />
        <Statement />
        <Sorting />
        {showcases.map((showcase) => (
          <Showcase key={showcase.shot} {...showcase} />
        ))}
        <Speed />
        <More />
        <SelfHost />
        <Close />
      </main>
      <Footer />
    </div>
  );
}
