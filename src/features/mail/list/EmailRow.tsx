import { memo, type MouseEvent } from 'react';
import { Paperclip, Star } from 'lucide-react';
import { cn, truncate } from '@/lib/utils';
import { formatDate } from '@/lib/format';
import type { Email } from '@/types/email';
import { IconButton } from '@/components/ui/icon-button';
import { CategoryMenu } from '@/features/triage/components/CategoryMenu';
import { RowCheckbox } from '@/features/bulk/components/RowCheckbox';
import { useMultiSelect } from '@/features/bulk/multi-select';
import { starEmail } from '../actions';
import { isStarred } from '../email-state';
import { rowOpenerProps } from '../row-focus';
import { selectEmail } from '../select';
import { useProviderCapabilities } from '../useProviderCapabilities';
import { RowActions, rowActionName, swipeActionOf } from './RowActions';
import { RowLabels } from './RowLabels';
import { RowParticipants } from './RowParticipants';
import { SwipeRow } from './SwipeRow';
import { useLongPress } from './useLongPress';

type EmailRowProps = {
  email: Email;
  isSelected: boolean;
};

const SNIPPET_CHARS = 200;
const ABOVE_OVERLAY = 'relative z-10';

const ROW_SHAPE =
  'group relative flex items-center gap-1 border-b border-line/70 px-2 text-sm max-md:h-row-tall md:h-row md:px-4 pointer-coarse:md:min-h-12';
const ROW_ELEVATION = 'pointer-fine:[&:is(:hover,:focus-within)]:z-[1] pointer-fine:[&:is(:hover,:focus-within)]:shadow-row-hover';
const ROW_TINT = {
  selected: 'bg-row-selected',
  unread: 'bg-surface font-semibold',
  read: 'bg-surface-muted',
};
const SENDER_COLUMN = 'md:w-sender-min md:shrink-0 md:@xl:w-32 md:@3xl:w-40 md:@5xl:w-sender-max';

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

export const EmailRow = memo(function EmailRow({ email, isSelected }: EmailRowProps) {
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
    <SwipeRow action={swipeActionOf(email)}>
      <div data-testid="email-row" {...handlers} className={cn(ROW_SHAPE, ROW_ELEVATION, tintOf(email, isChecked))}>
        <RowCheckbox emailId={email.id} subject={email.subject} sender={email.from} />

        {canStar && (
          <IconButton
            size="sm"
            icon={Star}
            label={rowActionName(starred ? 'Unstar' : 'Star', email)}
            aria-pressed={starred}
            onClick={always(() => starEmail(email.id))}
            className={cn(
              ABOVE_OVERLAY,
              'max-md:absolute max-md:bottom-0.5 max-md:end-1 [&_svg]:size-5',
              starred ? 'text-warning [&_svg]:fill-current' : 'text-ink-muted hover:text-ink'
            )}
          />
        )}

        <button
          type="button"
          onClick={open}
          aria-current={isSelected ? 'true' : undefined}
          {...rowOpenerProps(email.id)}
          className="flex h-full min-w-0 flex-1 text-start after:absolute after:inset-0 max-md:flex-col max-md:justify-start max-md:pt-1.5 max-md:ps-2 max-md:pe-16 md:items-center md:gap-3 md:ps-2"
        >
          <span dir="auto" className={cn('truncate', SENDER_COLUMN)}>
            <RowParticipants email={email} />
          </span>
          <span dir="auto" className="min-w-0 max-md:flex max-md:flex-col md:flex-1 md:truncate">
            <bdi className="max-md:truncate">{email.subject || '(no subject)'}</bdi>
            <span aria-hidden className="max-md:hidden">
              {' – '}
            </span>
            <span className="font-normal text-ink-muted max-md:truncate">
              {truncate(email.snippet || email.body, SNIPPET_CHARS)}
            </span>
          </span>
        </button>

        <RowLabels labelIds={email.labels} />

        {!!email.attachments?.length && (
          <Paperclip
            className="size-4 shrink-0 text-ink-muted max-md:absolute max-md:bottom-3.5 max-md:end-12"
            role="img"
            aria-label="Has attachments"
          />
        )}

        <span className={cn(ABOVE_OVERLAY, 'max-md:hidden')}>
          <CategoryMenu emailId={email.id} labels={email.labels} />
        </span>

        <span
          className={cn(
            'min-w-16 shrink-0 whitespace-nowrap text-end text-xs tabular-nums max-md:absolute max-md:end-4 max-md:top-1.5 max-md:min-w-0 max-md:leading-5',
            !email.isUnread && 'text-ink-muted'
          )}
        >
          {formatDate(email.date)}
        </span>

        <RowActions email={email} once={once} />
      </div>
    </SwipeRow>
  );
});
