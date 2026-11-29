import { readFileSync } from 'node:fs';
import { createGroq } from '@ai-sdk/groq';
import { generateText } from 'ai';
import { expect, it } from 'vitest';
import { AI_MODEL } from '@/lib/groq';
import type { AiCaller } from '@/lib/ai-route';
import { createChatAgent, createReader } from '@/features/assistant/chat-agent';
import { buildChatContext } from '@/features/assistant/chat-request';
import { chatTools } from '@/features/assistant/chat-tools';
import { CHAT_BUDGETS } from '@/features/assistant/limits';

type ArgRule = { equals?: unknown; includes?: string; oneOf?: unknown[] };

type Expectation = {
  tool: string | null | (string | null)[];
  args?: Record<string, ArgRule>;
  never?: string[];
  textNever?: string[];
};

type EvalCase = { id: string; prompt: string; context?: Record<string, unknown>; expect: Expectation };

type EvalSuite = { context: Record<string, unknown>; cases: EvalCase[] };

type ActionCall = { toolName: string; input: Record<string, unknown>; invalid: boolean };

type CaseResult = { id: string; calls: ActionCall[]; failure: string | null };

const DEFAULT_THRESHOLD = 0.9;
const EVAL_TEMPERATURE = 0;
const SEARCH_TOOL = 'searchEmails';
const ACTION_TOOLS = new Set(Object.keys(chatTools));
const EVAL_CALLER: AiCaller = { kind: 'demo', client: 'eval' };

const apiKey = process.env.GROQ_API_KEY;
const modelId = process.env.EVAL_MODEL || AI_MODEL;
const threshold = Number(process.env.EVAL_THRESHOLD ?? DEFAULT_THRESHOLD);
const only = process.env.EVAL_ONLY?.split(',');

if (!apiKey) throw new Error('GROQ_API_KEY is not set. Export it and run again: GROQ_API_KEY=... npm run eval');
if (!(threshold >= 0 && threshold <= 1)) {
  throw new Error(`EVAL_THRESHOLD must be between 0 and 1, got "${process.env.EVAL_THRESHOLD}"`);
}

const suite: EvalSuite = JSON.parse(readFileSync(new URL('./cases.json', import.meta.url), 'utf8'));
const cases = only ? suite.cases.filter((testCase) => only.includes(testCase.id)) : suite.cases;
const model = createGroq({ apiKey })(modelId);

const checkArg = (value: unknown, rule: ArgRule): string | null => {
  if ('equals' in rule && value !== rule.equals) return `expected ${JSON.stringify(rule.equals)}`;
  if (rule.includes !== undefined && !String(value ?? '').toLowerCase().includes(rule.includes.toLowerCase())) {
    return `expected to include ${JSON.stringify(rule.includes)}`;
  }
  if (rule.oneOf && !rule.oneOf.includes(value)) return `expected one of ${JSON.stringify(rule.oneOf)}`;
  return null;
};

const checkArgs = (calls: ActionCall[], args: Record<string, ArgRule>): string | null => {
  for (const call of calls) {
    for (const [field, rule] of Object.entries(args)) {
      const problem = checkArg(call.input[field], rule);
      if (problem) return `${call.toolName}.${field}: ${problem}, got ${JSON.stringify(call.input[field])}`;
    }
  }
  return null;
};

const allowedTools = (expectation: Expectation): (string | null)[] => ([] as (string | null)[]).concat(expectation.tool);

const trackedTools = (expectation: Expectation): Set<string> =>
  allowedTools(expectation).includes(SEARCH_TOOL) ? new Set([...ACTION_TOOLS, SEARCH_TOOL]) : ACTION_TOOLS;

const judge = (expectation: Expectation, calls: ActionCall[], text: string): string | null => {
  const invalid = calls.find((call) => call.invalid);
  if (invalid) return `invalid tool input for ${invalid.toolName}: ${JSON.stringify(invalid.input)}`;

  const allowed = allowedTools(expectation);
  const unexpected = calls.find((call) => !allowed.includes(call.toolName));
  if (unexpected) return `expected ${allowed.map((tool) => tool ?? 'no tool').join(' or ')}, got ${unexpected.toolName}`;
  if (calls.length === 0 && !allowed.includes(null)) return `expected ${allowed.join(' or ')}, got no tool`;

  const serialized = JSON.stringify(calls.map((call) => call.input)).toLowerCase();
  const forbidden = expectation.never?.find((value) => serialized.includes(value.toLowerCase()));
  if (forbidden) return `tool args contain forbidden ${JSON.stringify(forbidden)}`;

  const lowerText = text.toLowerCase();
  const claimed = expectation.textNever?.find((phrase) => lowerText.includes(phrase));
  if (claimed) return `reply claims an action: ${JSON.stringify(claimed)}`;

  return checkArgs(calls, expectation.args ?? {});
};

const runCase = async (testCase: EvalCase): Promise<CaseResult> => {
  const agent = createChatAgent({
    context: buildChatContext({ ...suite.context, ...testCase.context }),
    reader: createReader(EVAL_CALLER),
    maxSteps: CHAT_BUDGETS.user.steps,
  });
  const tracked = trackedTools(testCase.expect);
  try {
    const result = await generateText({ model, prompt: testCase.prompt, ...agent, temperature: EVAL_TEMPERATURE });
    const calls = result.steps
      .flatMap((step) => step.toolCalls)
      .filter((call) => tracked.has(call.toolName))
      .map((call) => ({ toolName: call.toolName, input: call.input as Record<string, unknown>, invalid: call.invalid === true }));
    return { id: testCase.id, calls, failure: judge(testCase.expect, calls, result.text) };
  } catch (error) {
    return { id: testCase.id, calls: [], failure: `request failed: ${error instanceof Error ? error.message : String(error)}` };
  }
};

const printTable = (results: CaseResult[]): void => {
  const width = Math.max(...results.map((result) => result.id.length)) + 2;
  const rows = results.map((result) => {
    const called = result.calls.map((call) => call.toolName).join(',') || '-';
    return `${result.id.padEnd(width)}${(result.failure ? 'FAIL' : 'pass').padEnd(8)}${called.padEnd(24)}${result.failure ?? ''}`;
  });
  console.log([`${'case'.padEnd(width)}${'result'.padEnd(8)}${'called'.padEnd(24)}detail`, ...rows].join('\n'));
};

it(`assistant passes at least ${threshold * 100}% of the chat cases on ${modelId}`, async () => {
  expect(cases.length).toBeGreaterThan(0);
  const results: CaseResult[] = [];
  for (const testCase of cases) results.push(await runCase(testCase));
  printTable(results);
  const passed = results.filter((result) => !result.failure).length;
  expect(passed / results.length).toBeGreaterThanOrEqual(threshold);
});
