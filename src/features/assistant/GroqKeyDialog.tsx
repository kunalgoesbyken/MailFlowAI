import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { getGroqKey, setGroqKey } from '@/lib/ai-client';
import { GROQ_KEY_MAX_LENGTH, GROQ_KEY_PREFIX, isGroqKeyShape } from '@/lib/groq-key';

const GROQ_CONSOLE_URL = 'https://console.groq.com/keys';
const VISIBLE_KEY_TAIL = 4;

type GroqKeyFormProps = { onDone: () => void };

const GroqKeyForm = ({ onDone }: GroqKeyFormProps) => {
  const [savedKey, setSavedKey] = useState(getGroqKey);
  const [draft, setDraft] = useState('');
  const trimmed = draft.trim();
  const invalid = trimmed.length > 0 && !isGroqKeyShape(trimmed);

  const save = () => {
    if (!trimmed || invalid) return;
    setGroqKey(trimmed);
    onDone();
  };

  const remove = () => {
    setGroqKey(null);
    setSavedKey(null);
  };

  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      <DialogHeader>
        <DialogTitle>Assistant settings</DialogTitle>
        <DialogDescription>
          Use your own Groq key so the assistant is not limited by the shared one. It is stored only in this
          browser and sent only to your own MailFlow server route to call Groq. Get a free key at{' '}
          <a
            href={GROQ_CONSOLE_URL}
            target="_blank"
            rel="noreferrer"
            className="underline hover:text-neutral-900 dark:hover:text-neutral-200"
          >
            console.groq.com
          </a>
          .
        </DialogDescription>
      </DialogHeader>

      {savedKey && (
        <p className="text-sm">
          Saved key: {GROQ_KEY_PREFIX}...{savedKey.slice(-VISIBLE_KEY_TAIL)}
        </p>
      )}

      <div className="grid gap-1">
        <label htmlFor="groq-key" className="text-sm font-medium">
          {savedKey ? 'Replace key' : 'Groq API key'}
        </label>
        <Input
          id="groq-key"
          type="password"
          autoComplete="off"
          spellCheck={false}
          maxLength={GROQ_KEY_MAX_LENGTH}
          placeholder={`${GROQ_KEY_PREFIX}...`}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          aria-invalid={invalid}
        />
        {invalid && <p className="text-xs text-error-ink">A Groq key starts with {GROQ_KEY_PREFIX}</p>}
      </div>

      <DialogFooter className="gap-2 sm:gap-0">
        {savedKey && (
          <Button type="button" variant="outline" onClick={remove}>
            Remove key
          </Button>
        )}
        <Button type="submit" disabled={!trimmed || invalid}>
          Save key
        </Button>
      </DialogFooter>
    </form>
  );
};

type GroqKeyDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export const GroqKeyDialog = ({ open, onOpenChange }: GroqKeyDialogProps) => (
  <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent>
      <GroqKeyForm onDone={() => onOpenChange(false)} />
    </DialogContent>
  </Dialog>
);
