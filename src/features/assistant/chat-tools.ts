import { tool } from 'ai';
import { z } from 'zod';
import { VIEWS } from '@/types/email';

const acknowledge = async () => ({ ok: true });

export const APP_TOOL_INPUTS = {
  openEmail: z.object({ emailId: z.string() }),
  navigateView: z.object({ view: z.enum(VIEWS) }),
  composeEmail: z.object({ to: z.string(), subject: z.string(), body: z.string() }),
  replyToEmail: z.object({ emailId: z.string(), body: z.string() }),
};

export const chatTools = {
  openEmail: tool({
    description: 'Open an email listed in the app context.',
    inputSchema: APP_TOOL_INPUTS.openEmail,
    execute: acknowledge,
  }),
  navigateView: tool({
    description: 'Switch the app to one of the listed views.',
    inputSchema: APP_TOOL_INPUTS.navigateView,
    execute: acknowledge,
  }),
  composeEmail: tool({
    description: 'Open the composer with a new draft. The user reviews and sends it. Leave to empty when you have no recipient address you may use.',
    inputSchema: APP_TOOL_INPUTS.composeEmail,
    execute: acknowledge,
  }),
  replyToEmail: tool({
    description: 'Open the composer with a reply draft to an email listed in the app context. The app fills in the recipient and subject. The user reviews and sends it.',
    inputSchema: APP_TOOL_INPUTS.replyToEmail,
    execute: acknowledge,
  }),
};
