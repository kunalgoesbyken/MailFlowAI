import type { ReactNode } from 'react';
import { Logo } from '@/components/Logo';

type AuthCardProps = {
  title: string;
  children: ReactNode;
  actions: ReactNode;
  alert?: boolean;
};

export function AuthCard({ title, children, actions, alert = false }: AuthCardProps) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas px-4 py-8">
      <section role={alert ? 'alert' : undefined} className="w-full max-w-md rounded-dialog border border-line bg-surface-raised p-8 sm:p-10">
        <Logo withWordmark className="text-xl" />
        <h1 className="mt-6 text-title">{title}</h1>
        <div className="mt-3 flex flex-col gap-3 text-sm text-ink-muted">{children}</div>
        <div className="mt-8 flex flex-wrap gap-3">{actions}</div>
      </section>
    </main>
  );
}
