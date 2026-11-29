import type { Metadata } from 'next';
import { LegalPage } from '@/features/legal/LegalPage';
import { terms } from '@/features/legal/policies';
import { TERMS_PATH } from '@/lib/routes';
import '@/features/landing/landing.css';
import '@/features/legal/legal.css';

export const metadata: Metadata = {
  title: `${terms.title} | MailFlowAI`,
  description: terms.description,
  alternates: { canonical: TERMS_PATH },
};

export default function TermsPage() {
  return <LegalPage document={terms} />;
}
