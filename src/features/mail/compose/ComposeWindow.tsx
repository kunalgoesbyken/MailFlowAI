import { useRef, useEffect, useState, type KeyboardEvent } from 'react';
import { ChevronDown, ChevronUp, Maximize2, Minimize2, Minus, X } from 'lucide-react';
import { toast } from 'sonner';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useAppStore } from '@/store';
import type { ComposeDraft, ComposeExit } from '@/store/types';
import { cn } from '@/lib/utils';
import { useReturnFocus } from '@/lib/focus';
import { showSendError } from '@/features/flow/send-toasts';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { IconButton } from '@/components/ui/icon-button';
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
import { discardSavedDraft } from './drafts';
import { contentOf, formValues, hasText, joinedBody } from './form-values';
import { normalizeRecipients } from './recipients';
import { useDraftPersistence } from './useDraftPersistence';

const DEFAULT_TITLE = 'New Message';
const HEADER_ACTION_CLASS = 'max-sm:hidden';

const ATTACHMENTS_NOT_SAVED = 'Draft saved. Attachments are not saved with drafts.';

const closingExit = (draft: ComposeDraft, values: EmailForm, isDirty: boolean): ComposeExit => {
  if (!isDirty && !draft.isAIComposed) return { kind: 'untouched' };
  const content = { to: values.to, cc: values.cc, bcc: values.bcc, subject: values.subject, body: joinedBody(values) };
  return { kind: 'edited', draft: hasText(content) ? { ...draft, ...content, isAIComposed: false } : null };
};

export function ComposeWindow({ draft }: { draft: ComposeDraft }) {
  const closeCompose = useAppStore((state) => state.closeCompose);
  const restoreNonce = useFlowStore((state) => state.composeRestoreNonce);
  const { queueEmail } = useUndoSend();
  const [showCc, setShowCc] = useState(!!draft.cc);
  const [showBcc, setShowBcc] = useState(!!draft.bcc);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [showQuote, setShowQuote] = useState(false);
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

  const { persist, settle } = useDraftPersistence(draft, isDirty, () => contentOf(getValues(), draft.replyTo));

  const exit = (how: ComposeExit) => {
    settle();
    clearComposeAttachments();
    closeCompose(how);
  };

  const close = () => {
    const how = closingExit(draft, getValues(), isDirty);
    if (how.kind === 'edited') {
      persist(contentOf(getValues(), draft.replyTo));
      if (getComposeAttachments().length > 0) toast.info(ATTACHMENTS_NOT_SAVED);
    }
    exit(how);
  };

  const discard = () => {
    void discardSavedDraft(draft.draftKey);
    exit({ kind: 'edited', draft: null });
  };

  const { to, subject, body, cc, bcc } = draft;
  useEffect(() => {
    reset(formValues({ to, subject, body, cc, bcc }));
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
        body: joinedBody(data),
        cc: optionalRecipientList(data.cc),
        bcc: optionalRecipientList(data.bcc),
        attachments: getComposeAttachments(),
        replyTo: draft.replyTo,
        draftKey: draft.draftKey,
      });
      void discardSavedDraft(draft.draftKey);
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
  const quotedLength = (watch('quoted') ?? '').length;
  const currentSubject = watch('subject') ?? '';
  const bodyField = register('body');
  const hasQuote = quotedLength > 0;

  return (
    <div
      role="dialog"
      aria-label="Compose email"
      onKeyDown={handleKeyDown}
      {...dropHandlers}
      className={cn(
        'fixed inset-x-0 bottom-0 top-app-header z-50 flex flex-col border-line bg-surface pb-[env(safe-area-inset-bottom)]',
        'sm:inset-x-auto sm:right-4 sm:top-auto sm:h-compose-height sm:max-h-[calc(100dvh-var(--spacing-app-header))] sm:w-compose-width sm:max-w-[calc(100vw-2rem)] sm:rounded-t-lg sm:border sm:border-b-0 sm:pb-0 sm:shadow-menu',
        isMinimized && 'sm:h-auto sm:w-60',
        isFullScreen && !isMinimized && 'sm:inset-x-[10%] sm:bottom-[5%] sm:top-[5%] sm:h-auto sm:max-h-none sm:w-auto sm:max-w-none sm:rounded-lg sm:border-b'
      )}
    >
      {isDragging && <DropOverlay />}
      <div className="flex min-h-10 shrink-0 items-center gap-1 bg-compose-header py-0.5 pl-4 pr-2 sm:rounded-t-lg">
        <div
          dir="auto"
          onClick={isMinimized ? () => setIsMinimized(false) : undefined}
          className="min-w-0 flex-1 truncate text-sm font-medium text-ink"
        >
          {currentSubject.trim() || DEFAULT_TITLE}
          {draft.isAIComposed && !isDirty && (
            <span className="ml-2 text-xs font-normal text-ink-muted">drafted by assistant</span>
          )}
        </div>
        <IconButton
          type="button"
          icon={Minus}
          label={isMinimized ? 'Restore' : 'Minimize'}
          className={HEADER_ACTION_CLASS}
          onClick={() => setIsMinimized((value) => !value)}
        />
        <IconButton
          type="button"
          icon={isFullScreen ? Minimize2 : Maximize2}
          label={isFullScreen ? 'Exit full screen' : 'Full screen'}
          className={HEADER_ACTION_CLASS}
          onClick={() => {
            setIsMinimized(false);
            setIsFullScreen((value) => !value);
          }}
        />
        <IconButton type="button" icon={X} label="Close" onClick={close} />
      </div>

      <form onSubmit={submit} noValidate className={cn('flex min-h-0 flex-1 flex-col overflow-y-auto', isMinimized && 'sm:hidden')}>
        <RecipientField
          name="to"
          label="To"
          register={register}
          error={errors.to?.message}
          trailing={
            <>
              <Chip pressed={showCc} onClick={() => setShowCc((value) => !value)}>
                Cc
              </Chip>
              <Chip pressed={showBcc} onClick={() => setShowBcc((value) => !value)}>
                Bcc
              </Chip>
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
          className="min-h-24 flex-1 resize-none rounded-none border-0 bg-transparent px-4 py-3 pointer-coarse:text-base"
        />
        <FieldError id="compose-body-error" message={errors.body?.message} />

        {hasQuote && (
          <div className="px-4 pb-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-expanded={showQuote}
              onClick={() => setShowQuote((value) => !value)}
            >
              {showQuote ? <ChevronUp aria-hidden /> : <ChevronDown aria-hidden />}
              {showQuote ? 'Hide quoted text' : 'Show quoted text'}
            </Button>
            {showQuote && (
              <Textarea
                {...register('quoted')}
                dir="auto"
                aria-label="Quoted text"
                className="mt-1 h-40 resize-y border-0 bg-transparent px-0 text-ink-muted"
              />
            )}
          </div>
        )}

        <ComposeAttachmentChips />

        <ComposeToolbar
          bodyRef={bodyRef}
          body={currentBody}
          totalLength={currentBody.length + quotedLength}
          onBodyChange={(next) => setValue('body', next, { shouldDirty: true })}
          onDiscard={discard}
          isSubmitting={isSubmitting}
        />
      </form>
    </div>
  );
}
