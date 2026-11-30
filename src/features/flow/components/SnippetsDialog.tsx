import { useState, type FormEvent } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Notice } from '@/components/ui/notice';
import { Textarea } from '@/components/ui/textarea';
import { useFlowStore, useOverlayOpen } from '../flow-store';
import { TRIGGER_PREFIX, validateSnippet, type Snippet } from '../snippets';
import { useSnippetsStore } from '../snippets-store';

function SnippetsBody() {
  const snippets = useSnippetsStore((state) => state.snippets);
  const saveSnippet = useSnippetsStore((state) => state.saveSnippet);
  const removeSnippet = useSnippetsStore((state) => state.removeSnippet);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [trigger, setTrigger] = useState('');
  const [body, setBody] = useState('');
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setEditingId(null);
    setTrigger('');
    setBody('');
    setError(null);
  };

  const edit = (snippet: Snippet) => {
    setEditingId(snippet.id);
    setTrigger(snippet.trigger);
    setBody(snippet.body);
    setError(null);
  };

  const remove = (id: string) => {
    removeSnippet(id);
    if (editingId === id) reset();
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const problem = validateSnippet({ trigger, body }, snippets, editingId);
    if (problem) {
      setError(problem);
      return;
    }
    saveSnippet({ trigger, body }, editingId);
    reset();
  };

  return (
    <>
      <ul aria-label="Saved snippets" className="flex max-h-48 flex-col gap-1 overflow-y-auto">
        {snippets.length === 0 && <li className="text-sm text-ink-muted">No snippets yet.</li>}
        {snippets.map((snippet) => (
          <li key={snippet.id} className="flex items-center gap-2 rounded-md border border-line px-3 py-1.5 text-sm">
            <code className="shrink-0 font-medium">{snippet.trigger}</code>
            <span className="min-w-0 flex-1 truncate text-ink-muted">{snippet.body}</span>
            <Button type="button" variant="ghost" size="sm" onClick={() => edit(snippet)} aria-label={`Edit ${snippet.trigger}`}>
              Edit
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => remove(snippet.id)} aria-label={`Delete ${snippet.trigger}`}>
              Delete
            </Button>
          </li>
        ))}
      </ul>

      <form onSubmit={submit} className="flex flex-col gap-2">
        <label className="text-xs font-medium" htmlFor="snippet-trigger">
          Trigger
        </label>
        <Input
          id="snippet-trigger"
          value={trigger}
          onChange={(event) => setTrigger(event.target.value)}
          placeholder={`${TRIGGER_PREFIX}thanks`}
          autoComplete="off"
        />
        <label className="text-xs font-medium" htmlFor="snippet-body">
          Text to insert
        </label>
        <Textarea
          id="snippet-body"
          value={body}
          onChange={(event) => setBody(event.target.value)}
          placeholder="Thanks so much for your help."
          rows={4}
        />
        {error && (
          <Notice variant="error" className="rounded">
            {error}
          </Notice>
        )}
        <div className="flex justify-end gap-2">
          {editingId && (
            <Button type="button" variant="outline" onClick={reset}>
              Cancel edit
            </Button>
          )}
          <Button type="submit">{editingId ? 'Save changes' : 'Add snippet'}</Button>
        </div>
      </form>
    </>
  );
}

export function SnippetsDialog() {
  const isOpen = useOverlayOpen('snippets');
  const closeOverlay = useFlowStore((state) => state.closeOverlay);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && closeOverlay()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Snippets</DialogTitle>
          <DialogDescription>
            Type a trigger such as {TRIGGER_PREFIX}thanks and press Space or Enter in the composer to expand it. Snippets are saved in this
            browser for the signed-in account only and are removed when you sign out of it.
          </DialogDescription>
        </DialogHeader>
        {isOpen && <SnippetsBody />}
      </DialogContent>
    </Dialog>
  );
}
