import { useRef, useEffect, useState, type KeyboardEvent } from 'react';
import { X } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useAppStore } from '@/store';
import type { ComposeDraft, ComposeExit } from '@/store/types';
import { cn } from '@/lib/utils';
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
import { FIELD_CLASS, FieldError, RecipientField } from './RecipientField';
import { normalizeRecipients } from './recipients';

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
  const bodyRef = useRef<HTMLTextAreaElement>(null);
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

  const { to, subject, body, cc, bcc } = draft;
  useEffect(() => {
    reset({ to, subject, body, cc, bcc });
    setShowCc(!!cc);
    setShowBcc(!!bcc);
  }, [to, subject, body, cc, bcc, reset, restoreNonce]);

  useEffect(() => {
    bodyRef.current?.focus();
  }, []);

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
  const bodyField = register('body');

  return (
    <div
      role="dialog"
      aria-label="Compose email"
      onKeyDown={handleKeyDown}
      {...dropHandlers}
      className="fixed inset-x-0 bottom-0 z-50 flex h-[75dvh] flex-col border border-neutral-200 bg-surface pb-[env(safe-area-inset-bottom)] dark:border-neutral-800 sm:inset-x-auto sm:right-4 sm:h-[480px] sm:w-[560px] sm:max-w-[calc(100vw-2rem)] sm:rounded-t-lg sm:pb-0"
    >
      {isDragging && <DropOverlay />}
      <div className="flex items-center justify-between border-b border-neutral-200 px-4 py-2 dark:border-neutral-800">
        <span className="text-sm font-medium">
          New message
          {draft.isAIComposed && !isDirty && (
            <span className="ml-2 text-xs font-normal text-accent-600 dark:text-accent-400">drafted by assistant</span>
          )}
        </span>
        <Button variant="ghost" size="icon" onClick={close} aria-label="Close compose">
          <X />
        </Button>
      </div>

      <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
        <RecipientField name="to" label="To" register={register} error={errors.to?.message} />
        {showCc && <RecipientField name="cc" label="Cc" register={register} error={errors.cc?.message} />}
        {showBcc && <RecipientField name="bcc" label="Bcc" register={register} error={errors.bcc?.message} />}

        <Input
          {...register('subject')}
          dir="auto"
          placeholder="Subject"
          aria-label="Subject"
          aria-invalid={!!errors.subject}
          aria-describedby={errors.subject ? 'compose-subject-error' : undefined}
          className={cn(FIELD_CLASS, 'font-medium')}
        />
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
          className="min-h-0 flex-1 resize-none rounded-none border-0 px-4 py-3"
        />
        <FieldError id="compose-body-error" message={errors.body?.message} />

        <ComposeAttachmentChips />

        <ComposeToolbar
          showCc={showCc}
          showBcc={showBcc}
          onToggleCc={() => setShowCc((value) => !value)}
          onToggleBcc={() => setShowBcc((value) => !value)}
          bodyRef={bodyRef}
          body={currentBody}
          onBodyChange={(next) => setValue('body', next, { shouldDirty: true })}
          isSubmitting={isSubmitting}
        />
      </form>
    </div>
  );
}
