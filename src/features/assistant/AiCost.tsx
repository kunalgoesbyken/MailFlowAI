import type { ReactNode } from 'react';
import { plural } from '@/lib/plural';
import { useUsesCredits } from '@/features/local-ai/useUsesCredits';

type AiCostProps = { credits?: number; per?: string; serverFallback?: boolean };

const FREE_LABEL = 'no credit';

export function AiCost({ credits = 1, per, serverFallback }: AiCostProps) {
  const usesCredits = useUsesCredits(serverFallback);
  if (!usesCredits) return null;
  return (
    <span className="text-xs font-normal">
      {credits === 0 ? FREE_LABEL : plural(credits, 'credit')}
      {per && credits > 0 && ` per ${per}`}
    </span>
  );
}

export function AiCostNote({ children, serverFallback }: { children: ReactNode; serverFallback?: boolean }) {
  return useUsesCredits(serverFallback) ? <>{children}</> : null;
}
