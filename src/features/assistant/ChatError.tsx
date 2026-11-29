import { Notice } from '@/components/ui/notice';
import { describeChatError } from './chat-errors';

type ChatErrorProps = {
  error: Error;
};

export const ChatError = ({ error }: ChatErrorProps) => (
  <Notice variant="error" className="rounded-lg px-3 py-1 text-xs">
    {describeChatError(error.message)}
  </Notice>
);
