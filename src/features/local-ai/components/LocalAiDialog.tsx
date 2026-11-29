import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { LOCAL_AI_COPY } from '../copy';
import { closeLocalAiSetup, useLocalAiStore } from '../store';
import { LocalAiPanel } from './LocalAiPanel';

export function LocalAiDialog() {
  const open = useLocalAiStore((state) => state.setupOpen);
  const status = useLocalAiStore((state) => state.status);

  return (
    <Dialog open={open} onOpenChange={(next) => !next && closeLocalAiSetup()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{LOCAL_AI_COPY.title}</DialogTitle>
          <DialogDescription>Runs in Chrome on your computer. MailFlowAI never receives your mail.</DialogDescription>
        </DialogHeader>
        <LocalAiPanel />
        {status === 'ready' && (
          <DialogFooter>
            <Button onClick={closeLocalAiSetup}>{LOCAL_AI_COPY.done}</Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
