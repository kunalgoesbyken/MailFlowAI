import { useRef, useEffect, useState, type KeyboardEvent } from 'react';
import { Maximize2, Minimize2, Minus, X } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useAppStore } from '@/store';
import type { ComposeDraft, ComposeExit } from '@/store/types';
import { cn } from '@/lib/utils';
import { useReturnFocus } from '@/lib/focus';
import { showSendError } from '@/features/flow/send-toasts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { expandSnippetOnKey, setActiveComposer } from '@/features/flow/composer-bridge';
import { useFlowStore } from '@/features/flow/flow-store';
import { useUndoSend } from '@/features/flow/useUndoSend';
import { ComposeAttachmentChips, DropOverlay, useAttachmentDrop } from '@/features/attachments/components/ComposeAttachments';
import { clearComposeAttachments, getComposeAttachments } from '@/features/attachments/compose-store';
import { emailSchema, optionalRecipientList, type EmailForm } from './compose-schema';
import { ComposeToolbar } from './ComposeToolbar';
import { FIELD_CLASS, FieldError, FieldRow, RecipientField } from './RecipientField';
import { normalizeRecipients } from './recipients';

const DEFAULT_TITLE = 'New Message';
const HEADER_ICON_CLASS = 'hover:bg-black/10 dark:hover:bg-white/10';
const HEADER_ACTION_CLASS = `max-sm:hidden ${HEADER_ICON_CLASS}`;

const formValues = ({ to, subject, body, cc, bcc }: ComposeDraft): EmailForm => ({ to, subject, body, cc, bcc });

const hasText = (values: EmailForm): boolean => Object.values(values).some((value) => value.trim() !== '');

const closingExit = (draft: ComposeDraft, values: EmailForm, isDirty: boolean): ComposeExit => {
  if (!isDirty) return { kind: 'untouched' };
  return { kind: 'edited', draft: hasText(values) ? { ...draft, ...values, isAIComposed: false } : null };
};

export function ComposeWindow({ draft }: { draft: ComposeDraft }) {
  const closeCompose = useAppStore((state) => state.closeCompose);
  const restoreNonce = useFlowStore((state) => state.composeRestoreNonce);
  const { queueEmail } = useUndoSend();
  const [showCc, setShowCc] = useState(!!draft.cc);
  const [showBcc, setShowBcc] = useState(!!draft.bcc);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  useReturnFocus();
  const { isDragging, dropHandlers, onPaste } = useAttachmentDrop();

  const {
    register,
    handleSubmit,
    reset,
    watch,
    getValues,
    setValue,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<EmailForm>({ resolver: zodResolver(emailSchema), defaultValues: formValues(draft) });

  const exit = (how: ComposeExit) => {
    clearComposeAttachments();
    closeCompose(how);
  };

  const close = () => exit(closingExit(draft, getValues(), isDirty));

  const discard = () => exit({ kind: 'edited', draft: null });

  const { to, subject, body, cc, bcc } = draft;
  useEffect(() => {
    reset({ to, subject, body, cc, bcc });
    setShowCc(!!cc);
    setShowBcc(!!bcc);
  }, [to, subject, body, cc, bcc, reset, restoreNonce]);

  useEffect(() => {
    if (!isMinimized) bodyRef.current?.focus();
  }, [isMinimized]);

  const submit = handleSubmit((data) => {
    try {
      queueEmail({
        to: normalizeRecipients(data.to),
        subject: data.subject,
        body: data.body,
        cc: optionalRecipientList(data.cc),
        bcc: optionalRecipientList(data.bcc),
        attachments: getComposeAttachments(),
        replyTo: draft.replyTo,
      });
      exit({ kind: 'sent' });
    } catch (error) {
      showSendError(error, submit);
    }
  });

  const handleKeyDown = (event: KeyboardEvent) => {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault();
      void submit();
    } else if (event.key === 'Escape') {
      close();
    }
  };

  const currentBody = watch('body') ?? '';
  const currentSubject = watch('subject') ?? '';
  const bodyField = register('body');

  return (
    <div
      role="dialog"
      aria-label="Compose email"
      onKeyDown={handleKeyDown}
      {...dropHandlers}
      className={cn(
        'fixed inset-x-0 bottom-0 top-12 z-50 flex flex-col border-neutral-200 bg-surface pb-[env(safe-area-inset-bottom)] dark:border-neutral-800',
        'sm:inset-x-auto sm:right-4 sm:top-auto sm:h-[520px] sm:w-[540px] sm:max-w-[calc(100vw-2rem)] sm:rounded-t-lg sm:border sm:border-b-0 sm:pb-0 sm:shadow-md',
        isMinimized && 'sm:h-auto sm:w-60',
        isFullScreen && !isMinimized && 'sm:inset-x-[10%] sm:bottom-[5%] sm:top-[5%] sm:h-auto sm:w-auto sm:max-w-none sm:rounded-lg sm:border-b'
      )}
    >
      {isDragging && <DropOverlay />}
      <div className="flex min-h-10 shrink-0 items-center gap-1 bg-[var(--gmail-compose-header,#f2f6fc)] py-0.5 pl-4 pr-2 dark:bg-[var(--gmail-compose-header-dark,#404040)] sm:rounded-t-lg">
        <div
          dir="auto"
          onClick={isMinimized ? () => setIsMinimized(false) : undefined}
          className="min-w-0 flex-1 truncate text-sm font-medium text-neutral-900 dark:text-neutral-100"
        >
          {currentSubject.trim() || DEFAULT_TITLE}
          {draft.isAIComposed && !isDirty && (
            <span className="ml-2 text-xs font-normal text-neutral-600 dark:text-neutral-400">drafted by assistant</span>
          )}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={HEADER_ACTION_CLASS}
          onClick={() => setIsMinimized((value) => !value)}
          aria-label={isMinimized ? 'Restore' : 'Minimize'}
          title={isMinimized ? 'Restore' : 'Minimize'}
        >
          <Minus />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={HEADER_ACTION_CLASS}
          onClick={() => {
            setIsMinimized(false);
            setIsFullScreen((value) => !value);
          }}
          aria-label={isFullScreen ? 'Exit full screen' : 'Full screen'}
          title={isFullScreen ? 'Exit full screen' : 'Full screen'}
        >
          {isFullScreen ? <Minimize2 /> : <Maximize2 />}
        </Button>
        <Button type="button" variant="ghost" size="icon" className={HEADER_ICON_CLASS} onClick={close} aria-label="Close" title="Save and close">
          <X />
        </Button>
      </div>

      <form onSubmit={submit} noValidate className={cn('flex min-h-0 flex-1 flex-col max-sm:overflow-y-auto', isMinimized && 'sm:hidden')}>
        <RecipientField
          name="to"
          label="To"
          register={register}
          error={errors.to?.message}
          trailing={
            <>
              <Button type="button" variant="ghost" size="sm" aria-pressed={showCc} onClick={() => setShowCc((value) => !value)}>
                Cc
              </Button>
              <Button type="button" variant="ghost" size="sm" aria-pressed={showBcc} onClick={() => setShowBcc((value) => !value)}>
                Bcc
              </Button>
            </>
          }
        />
        {showCc && <RecipientField name="cc" label="Cc" register={register} error={errors.cc?.message} />}
        {showBcc && <RecipientField name="bcc" label="Bcc" register={register} error={errors.bcc?.message} />}

        <FieldRow>
          <Input
            {...register('subject')}
            dir="auto"
            placeholder="Subject"
            aria-label="Subject"
            aria-invalid={!!errors.subject}
            aria-describedby={errors.subject ? 'compose-subject-error' : undefined}
            className={FIELD_CLASS}
          />
        </FieldRow>
        <FieldError id="compose-subject-error" message={errors.subject?.message} />

        <Textarea
          {...bodyField}
          ref={(element) => {
            bodyField.ref(element);
            bodyRef.current = element;
            setActiveComposer(element);
          }}
          dir="auto"
          onKeyDown={expandSnippetOnKey}
          onPaste={onPaste}
          placeholder="Write your message"
          aria-label="Message"
          aria-invalid={!!errors.body}
          aria-describedby={errors.body ? 'compose-body-error' : undefined}
          className="min-h-0 flex-1 resize-none rounded-none border-0 bg-transparent px-4 py-3 pointer-coarse:text-base max-sm:min-h-24"
        />
        <FieldError id="compose-body-error" message={errors.body?.message} />

        <ComposeAttachmentChips />

        <ComposeToolbar
          bodyRef={bodyRef}
          body={currentBody}
          onBodyChange={(next) => setValue('body', next, { shouldDirty: true })}
          onDiscard={discard}
          isSubmitting={isSubmitting}
        />
      </form>
    </div>
  );
}
