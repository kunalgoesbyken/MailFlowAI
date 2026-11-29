import { memo, type MouseEvent, type Ref } from 'react';
import { Paperclip, Star } from 'lucide-react';
import { cn, formatDate, truncate } from '@/lib/utils';
import type { Email } from '@/types/email';
import { CategoryMenu } from '@/features/triage/components/CategoryMenu';
import { RowCheckbox } from '@/features/bulk/components/RowCheckbox';
import { useMultiSelect } from '@/features/bulk/multi-select';
import { senderLabel } from '@/features/safe-html/sender-label';
import { starEmail } from '../actions';
import { isStarred } from '../email-state';
import { selectEmail } from '../select';
import { useProviderCapabilities } from '../useProviderCapabilities';
import { RowActions } from './RowActions';
import { RowLabels } from './RowLabels';
import { useLongPress } from './useLongPress';

type EmailRowProps = {
  email: Email;
  isSelected: boolean;
  measureRef?: Ref<HTMLDivElement>;
};

const SNIPPET_CHARS = 200;
const ABOVE_OVERLAY = 'relative z-10';

const ROW_SHAPE =
  'group relative flex items-center gap-1 border-b border-neutral-200/70 px-2 text-sm max-md:h-[72px] md:h-10 md:px-4 pointer-coarse:md:min-h-12 dark:border-neutral-800/70';
const ROW_ELEVATION =
  'pointer-fine:[&:is(:hover,:focus-within)]:z-[1] pointer-fine:[&:is(:hover,:focus-within)]:[box-shadow:var(--row-hover-shadow,0_1px_2px_0_rgb(0_0_0/0.3),0_1px_3px_1px_rgb(0_0_0/0.15))]';
const ROW_TINT = {
  selected: 'bg-[var(--row-selected,var(--color-accent-100))] dark:bg-[var(--row-selected,var(--color-accent-700))]',
  unread: 'bg-surface font-semibold',
  read: 'bg-[var(--row-read,var(--color-surface-muted))]',
};

const isFollowUpClick = (event: MouseEvent): boolean => event.detail > 1;

const always = (action: () => void) => (event: MouseEvent) => {
  event.stopPropagation();
  action();
};

const once = (action: () => void) => (event: MouseEvent) => {
  event.stopPropagation();
  if (!isFollowUpClick(event)) action();
};

const tintOf = (email: Email, isChecked: boolean): string => {
  if (isChecked) return ROW_TINT.selected;
  return email.isUnread ? ROW_TINT.unread : ROW_TINT.read;
};

export const EmailRow = memo(function EmailRow({ email, isSelected, measureRef }: EmailRowProps) {
  const starred = isStarred(email);
  const { starred: canStar } = useProviderCapabilities();
  const isChecked = useMultiSelect((state) => state.ids.has(email.id));
  const toggleChecked = useMultiSelect((state) => state.toggle);
  const { handlers, consumeLongPress } = useLongPress(() => toggleChecked(email.id));

  const open = (event: MouseEvent): void => {
    if (isFollowUpClick(event) || consumeLongPress()) return;
    void selectEmail(email);
  };

  return (
    <div ref={measureRef} data-testid="email-row" {...handlers} className={cn(ROW_SHAPE, ROW_ELEVATION, tintOf(email, isChecked))}>
      <RowCheckbox emailId={email.id} subject={email.subject} sender={email.from} />

      {canStar && (
        <button
          type="button"
          onClick={always(() => starEmail(email.id))}
          aria-label={starred ? 'Unstar' : 'Star'}
          aria-pressed={starred}
          className={cn(
            ABOVE_OVERLAY,
            'flex size-6 shrink-0 items-center justify-center rounded-full pointer-coarse:size-11 max-md:absolute max-md:bottom-0.5 max-md:end-1',
            starred ? 'text-warning' : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100'
          )}
        >
          <Star className={cn('size-5', starred && 'fill-current')} />
        </button>
      )}

      <button
        type="button"
        onClick={open}
        aria-current={isSelected ? 'true' : undefined}
        className="flex h-full min-w-0 flex-1 text-start after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-accent-500 max-md:flex-col max-md:justify-center max-md:ps-2 max-md:pe-16 md:items-center md:gap-3 md:ps-2"
      >
        <span dir="auto" className="truncate md:w-[clamp(var(--spacing-sender-min),25%,var(--spacing-sender-max))] md:shrink-0">
          {senderLabel(email.from)}
        </span>
        <span dir="auto" className="min-w-0 max-md:flex max-md:flex-col md:flex-1 md:truncate">
          <bdi className="max-md:truncate">{email.subject || '(no subject)'}</bdi>
          <span aria-hidden className="max-md:hidden">
            {' – '}
          </span>
          <span className="font-normal text-neutral-600 max-md:truncate dark:text-neutral-400">
            {truncate(email.snippet || email.body, SNIPPET_CHARS)}
          </span>
        </span>
      </button>

      <RowLabels labelIds={email.labels} />

      {!!email.attachments?.length && (
        <Paperclip
          className="size-4 shrink-0 text-neutral-600 max-md:absolute max-md:bottom-3.5 max-md:end-12 dark:text-neutral-400"
          role="img"
          aria-label="Has attachments"
        />
      )}

      <span className={ABOVE_OVERLAY}>
        <CategoryMenu emailId={email.id} labels={email.labels} />
      </span>

      <span
        className={cn(
          'min-w-16 shrink-0 whitespace-nowrap text-end text-xs tabular-nums max-md:absolute max-md:end-4 max-md:top-2 max-md:min-w-0',
          !email.isUnread && 'text-neutral-600 dark:text-neutral-400'
        )}
      >
        {formatDate(email.date)}
      </span>

      <RowActions email={email} once={once} />
    </div>
  );
});
