import { cn } from '@/lib/utils';

const TILE = 'M7 1H17A6 6 0 0 1 23 7V17A6 6 0 0 1 17 23H1V7A6 6 0 0 1 7 1Z';
const RIBBON = 'M5.5 13C11 13 11 7 18.5 7A2 2 0 0 1 18.5 11C11 11 11 17 5.5 17A2 2 0 0 1 5.5 13Z';
const BRAND_NAME = 'MailFlowAI';
const WORDMARK_HEAD = 'MailFlow';
const WORDMARK_TAIL = 'AI';

function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" role="img" aria-label={BRAND_NAME} className={cn('size-[1.25em] shrink-0 text-accent-600 dark:text-accent-400', className)}>
      <path fill="currentColor" fillRule="evenodd" d={`${TILE}${RIBBON}`} />
    </svg>
  );
}

export function Logo({ className, withWordmark = false }: { className?: string; withWordmark?: boolean }) {
  if (!withWordmark) return <Mark className={className} />;
  return (
    <span className={cn('inline-flex items-center gap-2 font-semibold tracking-tight', className)}>
      <Mark />
      <span aria-hidden="true">
        {WORDMARK_HEAD}
        <span className="font-normal">{WORDMARK_TAIL}</span>
      </span>
    </span>
  );
}
