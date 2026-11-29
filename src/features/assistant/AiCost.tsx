import { plural } from '@/lib/plural';

type AiCostProps = { credits?: number; per?: string };

export function AiCost({ credits = 1, per }: AiCostProps) {
  return (
    <span className="text-xs font-normal">
      {plural(credits, 'credit')}
      {per && ` per ${per}`}
    </span>
  );
}
