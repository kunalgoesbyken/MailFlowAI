import type { Metadata } from 'next';
import { LegalPage } from '@/features/legal/LegalPage';
import { privacy } from '@/features/legal/policies';
import { PRIVACY_PATH } from '@/lib/routes';
import '@/features/landing/landing.css';
import '@/features/legal/legal.css';

export const metadata: Metadata = {
  title: `${privacy.title} | MailFlowAI`,
  description: privacy.description,
  alternates: { canonical: PRIVACY_PATH },
};

export default function PrivacyPage() {
  return <LegalPage document={privacy} />;
}
