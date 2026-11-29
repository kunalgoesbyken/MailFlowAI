import { describeChatError } from './chat-errors';

type ChatErrorProps = {
  error: Error;
};

export const ChatError = ({ error }: ChatErrorProps) => (
  <p role="alert" className="text-xs text-error-ink">
    {describeChatError(error.message)}
  </p>
);
