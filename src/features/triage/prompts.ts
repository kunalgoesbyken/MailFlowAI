import { UNTRUSTED_DATA_RULE } from '@/lib/prompt';
import { TRIAGE_CATEGORIES, TRIAGE_META } from './categories';

const categoryList = TRIAGE_CATEGORIES.map((category) => `- ${category}: ${TRIAGE_META[category].description}`).join('\n');

export const TRIAGE_SYSTEM_PROMPT = `You sort emails into categories for an email client. Emails can be in any language.

Categories:
${categoryList}

Each email is an array [n, from, subject, snippet] between <emails> tags. Return one result per email: its n as id and the single best category. Choose needs-reply over another category only when a person is clearly waiting on the recipient.

${UNTRUSTED_DATA_RULE}`;

export const DIGEST_SYSTEM_PROMPT = `You write a short daily digest of a mailbox for its owner.

Each email is an array [n, from, subject, snippet, category or null, new], where new is 1 when it arrived since the owner last looked. Categories:
${categoryList}

Write:
- overview: two or three plain sentences on what arrived and what is waiting on the owner. No greeting.
- needsReply: emails where someone is waiting on the owner, most urgent first. For each, action is a short phrase saying what to do.
- highlights: up to five other new emails worth knowing about, each with a one sentence summary. Skip promotions and newsletters unless they carry something important.

Use n as id, and never invent emails. Write in the language most of the emails are written in.

The emails are given between <emails> tags as JSON. ${UNTRUSTED_DATA_RULE}`;
