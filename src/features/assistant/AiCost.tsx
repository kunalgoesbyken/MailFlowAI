import { plural } from '@/lib/plural';

type AiCostProps = { credits?: number; per?: string };

const FREE_LABEL = 'no credit';

export function AiCost({ credits = 1, per }: AiCostProps) {
  return (
    <span className="text-xs font-normal">
      {credits === 0 ? FREE_LABEL : plural(credits, 'credit')}
      {per && credits > 0 && ` per ${per}`}
    </span>
  );
}
