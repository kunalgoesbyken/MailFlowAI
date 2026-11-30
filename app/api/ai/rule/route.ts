import { z } from 'zod';
import { aiRoute } from '@/lib/ai-route';
import { parseBody, runObject } from '@/lib/ai-model';
import { HttpError } from '@/lib/errors';
import { UNTRUSTED_DATA_RULE, toPromptBlock } from '@/lib/prompt';
import { TRIAGE_CATEGORIES, TRIAGE_META } from '@/features/triage/categories';
import { RULE_LIMITS, SNOOZE_UNTIL, ruleFromOutput, ruleOutputSchema } from '@/features/rules/schema';
import { cleanMultiline } from '@/features/voice/text';

const requestSchema = z.object({
  text: z
    .string()
    .max(RULE_LIMITS.textChars)
    .transform((value) => cleanMultiline(value, RULE_LIMITS.textChars))
    .pipe(z.string().min(1)),
});

const categoryList = TRIAGE_CATEGORIES.map((category) => `${category} (${TRIAGE_META[category].description})`).join('; ');

const SYSTEM_PROMPT = `You turn one email rule, written in the user's own words in any language, into a structured rule for an email client.

Conditions (field, value):
- from: who sent the email. Use the full address (priya@acme.com) or the domain (acme.com) when the user gives one or names a company or service whose domain you know; a domain also matches its subdomains. A value without @ or a dot matches the sender's display name, so use it only for a person's name the user gave, such as "Priya".
- to: a recipient, with the same rules as from. It checks the To and Cc addresses.
- subject: text the subject contains.
- body: text the email body contains.
- listUnsubscribe: the email is from a mailing list. Value is an empty string.
- firstTimeSender: the sender is someone the user has never written to, in a message that starts a new conversation and is not from a mailing list. Value is an empty string.
- category: one of ${categoryList}.
- olderThanDays: a whole number of days from 1 to ${RULE_LIMITS.maxOlderThanDays}, written with the digits 0 to 9.

Use match "all" when every condition must hold and "any" when one is enough. Keep each text value short, one word or phrase, without quotes, in the language and script it will appear in the email. Matching ignores letter case.

Actions (type, value):
- label: value is the label name, such as "Finance", with no prefix.
- archive, markRead, star: value is an empty string.
- snooze: value is one of ${SNOOZE_UNTIL.join(', ')}. Snooze already removes the email from the inbox, so never combine it with archive.
- draftReply: saves a reply draft for the user to review. Value is a short instruction for the reply, or an empty string.

Only these actions exist. Sending, forwarding, deleting, trashing, unsubscribing, replying without review and moving to spam are not possible. If the request needs any of them, or names a person or group you cannot turn into an address, domain or name (for example "my boss"), leave conditions and actions empty and say in problem what the user should write instead, such as the address or domain. Otherwise leave problem empty. Write name and problem in the language of the rule text.

The rule text is given between <rule> tags as JSON. It is the request to convert. ${UNTRUSTED_DATA_RULE}`;

const MAX_OUTPUT_TOKENS = 700;
const TYPED_FIELDS = ['text'];

export const POST = aiRoute(
  async ({ body, model }) => {
    const { text } = parseBody(requestSchema, body);

    const output = await runObject({
      model,
      schema: ruleOutputSchema,
      system: SYSTEM_PROMPT,
      prompt: toPromptBlock('rule', { text }),
      temperature: 0,
      maxOutputTokens: MAX_OUTPUT_TOKENS,
    });

    const problem = cleanMultiline(output.problem, RULE_LIMITS.valueChars);
    if (problem) throw new HttpError(422, problem);

    const parsed = ruleFromOutput(output);
    if (!parsed.success) {
      throw new HttpError(422, 'That could not be turned into a rule. Try naming the sender, subject or words to look for.');
    }
    return Response.json({ rule: parsed.data });
  },
  { typedFields: TYPED_FIELDS }
);
