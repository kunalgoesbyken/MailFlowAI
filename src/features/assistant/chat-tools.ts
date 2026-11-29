import { tool, type InferUITools } from 'ai';
import { z } from 'zod';
import type { ReadTools } from './read-tools';
import { FOLDERS } from '@/types/email';

const acknowledge = async () => ({ ok: true });

export const chatTools = {
  openEmail: tool({
    description: 'Open an email listed in the app context.',
    inputSchema: z.object({ emailId: z.string() }),
    execute: acknowledge,
  }),
  navigateView: tool({
    description: 'Switch the mailbox view.',
    inputSchema: z.object({ view: z.enum(FOLDERS) }),
    execute: acknowledge,
  }),
  composeEmail: tool({
    description:
      'Open the composer with a new draft. The user reviews and sends it. Leave to empty when the user gave no address.',
    inputSchema: z.object({
      to: z.string(),
      subject: z.string(),
      body: z.string(),
    }),
    execute: acknowledge,
  }),
  replyToEmail: tool({
    description: 'Open the composer with a reply draft to an email listed in the app context. The user reviews and sends it.',
    inputSchema: z.object({ emailId: z.string(), body: z.string() }),
    execute: acknowledge,
  }),
};

export type ChatUITools = InferUITools<typeof chatTools & ReadTools>;
