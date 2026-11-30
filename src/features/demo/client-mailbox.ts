import { createDemoFetch, createDemoMailbox } from './mailbox';

export const demoFetch = createDemoFetch(createDemoMailbox());
