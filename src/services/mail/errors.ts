export class MessageGoneError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MessageGoneError';
  }
}

export const isMessageGone = (error: unknown): boolean => error instanceof MessageGoneError;
