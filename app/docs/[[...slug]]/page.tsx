import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DocsPage } from '@/features/docs/DocsPage';
import { DOC_PAGES, docPath, findDocPage } from '@/features/docs/pages';
import '@/features/landing/landing.css';
import '@/features/docs/docs.css';

type Params = { slug?: string[] };

export const dynamicParams = false;

const pageOf = ({ slug = [] }: Params) => (slug.length > 1 ? undefined : findDocPage(slug[0] ?? ''));

export const generateStaticParams = (): Params[] => DOC_PAGES.map((page) => ({ slug: page.slug ? [page.slug] : [] }));

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const page = pageOf(await params);
  if (!page) return {};
  return {
    title: `${page.title} | MailFlowAI`,
    description: page.description,
    alternates: { canonical: docPath(page.slug) },
  };
}

export default async function Docs({ params }: { params: Promise<Params> }) {
  const page = pageOf(await params);
  if (!page) notFound();
  return <DocsPage page={page} />;
}
