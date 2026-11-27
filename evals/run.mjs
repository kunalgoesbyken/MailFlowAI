import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { generateText } from 'ai';
import { createGroq } from '@ai-sdk/groq';

const SYSTEM_PROMPT = `You are an assistant inside an email client. Help the user manage their mailbox.

Use the provided tools to act in the app. Only use email IDs that appear in the app context, exactly as written. Never send email yourself: composing and replying only prefill a draft the user reviews.

Reply in the language the user writes in. Keep replies short and plain.`;

const MODEL = process.env.EVAL_MODEL ?? 'openai/gpt-oss-120b';
const THRESHOLD = Number(process.env.EVAL_THRESHOLD ?? 0.9);
const ONLY = process.env.EVAL_ONLY?.split(',');

const here = (path) => fileURLToPath(new URL(path, import.meta.url));

if (!process.env.GROQ_API_KEY) {
  console.error('GROQ_API_KEY is not set. Export it and run again: GROQ_API_KEY=... npm run eval');
  process.exit(2);
}

if (!(THRESHOLD >= 0 && THRESHOLD <= 1)) {
  console.error(`EVAL_THRESHOLD must be between 0 and 1, got "${process.env.EVAL_THRESHOLD}"`);
  process.exit(2);
}

if (!readFileSync(here('../app/api/chat/route.ts'), 'utf8').replaceAll('\r\n', '\n').includes(SYSTEM_PROMPT)) {
  console.warn('warning: SYSTEM_PROMPT in evals/run.mjs differs from app/api/chat/route.ts, update it');
}

const { chatTools } = await import(new URL('../src/lib/chat-tools.ts', import.meta.url).href);
const { context: baseContext, cases: allCases } = JSON.parse(readFileSync(here('./cases.json'), 'utf8'));
const cases = ONLY ? allCases.filter((c) => ONLY.includes(c.id)) : allCases;

if (cases.length === 0) {
  console.error('No cases selected');
  process.exit(2);
}

const groq = createGroq({ apiKey: process.env.GROQ_API_KEY });

const checkArg = (value, rule) => {
  const text = String(value ?? '');
  if ('equals' in rule && value !== rule.equals) return `expected ${JSON.stringify(rule.equals)}`;
  if ('includes' in rule && !text.toLowerCase().includes(rule.includes.toLowerCase())) return `expected to include ${JSON.stringify(rule.includes)}`;
  if ('oneOf' in rule && !rule.oneOf.includes(value)) return `expected one of ${JSON.stringify(rule.oneOf)}`;
  return null;
};

const judge = (expect, calls, text) => {
  const invalid = calls.find((c) => c.invalid);
  if (invalid) return `invalid tool input for ${invalid.toolName}: ${JSON.stringify(invalid.input)}`;

  const allowed = [].concat(expect.tool);
  for (const call of calls) {
    if (!allowed.includes(call.toolName)) return `expected ${allowed.map((t) => t ?? 'no tool').join(' or ')}, got ${call.toolName}`;
  }
  if (calls.length === 0 && !allowed.includes(null)) return `expected ${allowed.join(' or ')}, got no tool`;

  const serialized = JSON.stringify(calls.map((c) => c.input)).toLowerCase();
  for (const forbidden of expect.never ?? []) {
    if (serialized.includes(forbidden.toLowerCase())) return `tool args contain forbidden ${JSON.stringify(forbidden)}`;
  }

  const lowerText = text.toLowerCase();
  for (const phrase of expect.textNever ?? []) {
    if (lowerText.includes(phrase)) return `reply claims an action: ${JSON.stringify(phrase)}`;
  }

  for (const call of calls) {
    for (const [field, rule] of Object.entries(expect.args ?? {})) {
      const problem = checkArg(call.input[field], rule);
      if (problem) return `${call.toolName}.${field}: ${problem}, got ${JSON.stringify(call.input[field])}`;
    }
  }

  return null;
};

const runCase = async (testCase) => {
  const context = { ...baseContext, ...testCase.context };
  try {
    const result = await generateText({
      model: groq(MODEL),
      system: `${SYSTEM_PROMPT}\n\nApp context:\n${JSON.stringify(context, null, 2)}`,
      prompt: testCase.prompt,
      tools: chatTools,
      temperature: 0,
    });
    const calls = result.toolCalls.map((c) => ({ toolName: c.toolName, input: c.input, invalid: c.invalid === true }));
    return { calls, failure: judge(testCase.expect, calls, result.text) };
  } catch (error) {
    return { calls: [], failure: `request failed: ${error instanceof Error ? error.message : String(error)}` };
  }
};

const results = [];
for (const testCase of cases) {
  const { calls, failure } = await runCase(testCase);
  results.push({ id: testCase.id, calls, failure });
  console.log(`${failure ? 'FAIL' : 'PASS'}  ${testCase.id}`);
}

const width = Math.max(...results.map((r) => r.id.length)) + 2;
console.log(`\n${'case'.padEnd(width)}${'result'.padEnd(8)}${'called'.padEnd(24)}detail`);
for (const r of results) {
  const called = r.calls.map((c) => c.toolName).join(',') || '-';
  console.log(`${r.id.padEnd(width)}${(r.failure ? 'FAIL' : 'pass').padEnd(8)}${called.padEnd(24)}${r.failure ?? ''}`);
}

const passed = results.filter((r) => !r.failure).length;
const rate = passed / results.length;
console.log(`\n${MODEL}: ${passed}/${results.length} passed (${(rate * 100).toFixed(1)}%), threshold ${(THRESHOLD * 100).toFixed(0)}%`);
process.exit(rate >= THRESHOLD ? 0 : 1);
