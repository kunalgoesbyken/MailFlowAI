import { cn } from '@/lib/utils';

export const MARK_GLYPH = 'M5 19V13A3.5 3.5 0 0 1 12 13V19M12 14V9.5A3.5 3.5 0 0 1 19 9.5V19';
export const MARK_STROKE = 3.4;
const BRAND_NAME = 'MailFlowAI';
const WORDMARK_HEAD = 'MailFlow';
const WORDMARK_TAIL = 'AI';

function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" role="img" aria-label={BRAND_NAME} className={cn('size-[1.25em] shrink-0 text-accent-600', className)}>
      <path d={MARK_GLYPH} fill="none" stroke="currentColor" strokeWidth={MARK_STROKE} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo({ className, withWordmark = false }: { className?: string; withWordmark?: boolean }) {
  if (!withWordmark) return <Mark className={className} />;
  return (
    <span className={cn('inline-flex items-center gap-1.5 font-semibold tracking-tight', className)}>
      <Mark />
      <span aria-hidden="true">
        {WORDMARK_HEAD}
        <span className="font-normal text-accent-600">{WORDMARK_TAIL}</span>
      </span>
    </span>
  );
}
