import { expect, test, type Page } from '@playwright/test';
import {
  BASE_USE,
  CORE_SIZES,
  MAX_CLS,
  closeAssistant,
  composeDialog,
  emailRows,
  expectNoHorizontalOverflow,
  gotoView,
  openAssistant,
  openCompose,
  openDemo,
  openPalette,
  openLabelDialog,
  openThread,
  probe,
  settle,
  threadHeading,
} from './helpers';

test.use(BASE_USE);

const SETTLE_FRAMES = 60;
const THREAD_CYCLES = 200;
const WARMUP_CYCLES = 5;
const MAX_DOM_GROWTH_RATIO = 1.1;
const MAX_HEAP_GROWTH_BYTES = 15 * 1024 * 1024;
const RESIZE_ROUNDS = 20;

const waitFrames = (page: Page, frames: number) =>
  page.evaluate(
    (count) =>
      new Promise<void>((resolve) => {
        let left = count;
        const tick = () => (--left <= 0 ? resolve() : requestAnimationFrame(tick));
        requestAnimationFrame(tick);
      }),
    frames
  );

async function heapAfterGc(page: Page): Promise<number> {
  const session = await page.context().newCDPSession(page);
  await session.send('HeapProfiler.collectGarbage');
  const { usedSize } = (await session.send('Runtime.getHeapUsage')) as { usedSize: number };
  await session.detach();
  return usedSize;
}

for (const [name, size] of Object.entries(CORE_SIZES)) {
  test(`${name}: cumulative layout shift stays under ${MAX_CLS} and stops once fonts and images settle`, async ({ page }) => {
    await openDemo(page, { size });
    const atReady = await probe.cls(page);
    expect(atReady, 'layout-shift observer is supported').toBeGreaterThanOrEqual(0);
    expect(atReady, `CLS at first usable inbox (${size.width}px)`).toBeLessThan(MAX_CLS);
    await waitFrames(page, SETTLE_FRAMES);
    expect(await probe.cls(page), 'no further layout shift after the inbox settled').toBeCloseTo(atReady, 3);
  });
}

test('opening a thread does not shift the layout once the conversation loads', async ({ page }) => {
  await openDemo(page, { size: CORE_SIZES.laptop });
  const before = await probe.cls(page);
  await openThread(page);
  await waitFrames(page, SETTLE_FRAMES);
  expect(await probe.cls(page), 'shifts not caused by the click itself').toBeLessThan(before + MAX_CLS);
});

for (const [name, size] of Object.entries(CORE_SIZES)) {
  test(`${name}: no sideways scroll after opening and closing every panel`, async ({ page }) => {
    test.setTimeout(120_000);
    await openDemo(page, { size });
    const steps: [string, () => Promise<void>][] = [
      ['assistant open', () => openAssistant(page)],
      ['assistant closed', () => closeAssistant(page)],
      ['compose open', async () => void (await openCompose(page))],
      ['compose closed', () => composeDialog(page).getByRole('button', { name: 'Close', exact: true }).click()],
      ['palette open', () => openPalette(page)],
      ['palette closed', () => page.keyboard.press('Escape')],
      ['settings open', async () => void (await openLabelDialog(page))],
      ['settings closed', () => page.keyboard.press('Escape')],
      ['assistant closed again', () => closeAssistant(page)],
      ['shortcuts open', () => page.keyboard.press('?')],
      ['shortcuts closed', () => page.keyboard.press('Escape')],
      ['thread open', async () => void (await openThread(page))],
      ['thread closed', () => page.getByRole('button', { name: 'Back' }).click()],
      ['cleanup', () => gotoView(page, 'cleanup')],
      ['insights', () => gotoView(page, 'insights')],
      ['inbox again', () => gotoView(page, 'inbox')],
    ];
    for (const [label, step] of steps) {
      await step();
      await settle(page);
      await expectNoHorizontalOverflow(page, `${name} after ${label}`);
    }
  });
}

test('rapid resizing between 375 and 1920px keeps the open thread and the compose draft', async ({ page }) => {
  await openDemo(page, { size: CORE_SIZES.desktop });
  const subject = await openThread(page);
  await openCompose(page);
  const draft = 'Draft that must survive resizing';
  await composeDialog(page).getByPlaceholder('Write your message').fill(draft);
  for (let i = 0; i < RESIZE_ROUNDS; i += 1) {
    await page.setViewportSize(i % 2 ? CORE_SIZES.desktop : CORE_SIZES.mobile);
  }
  await page.setViewportSize(CORE_SIZES.mobile);
  await settle(page);
  await expect(composeDialog(page).getByPlaceholder('Write your message')).toHaveValue(draft);
  await composeDialog(page).getByRole('button', { name: 'Close', exact: true }).click();
  await expect(threadHeading(page)).toHaveText(subject);
  await expectNoHorizontalOverflow(page, 'after rapid resize at 375px');
  await page.setViewportSize(CORE_SIZES.desktop);
  await settle(page);
  await expect(threadHeading(page)).toHaveText(subject);
  await expectNoHorizontalOverflow(page, 'after rapid resize at 1920px');
});

test(`opening and closing a thread ${THREAD_CYCLES} times keeps the DOM and heap bounded`, async ({ page }) => {
  test.setTimeout(300_000);
  await openDemo(page, { size: CORE_SIZES.laptop });
  const cycle = async () => {
    await emailRows(page).first().click();
    await expect(threadHeading(page)).toBeVisible();
    await page.getByRole('button', { name: 'Back' }).click();
    await expect(emailRows(page).first()).toBeVisible();
  };
  for (let i = 0; i < WARMUP_CYCLES; i += 1) await cycle();
  const nodesBefore = await probe.domNodes(page);
  const heapBefore = await heapAfterGc(page);
  for (let i = 0; i < THREAD_CYCLES; i += 1) await cycle();
  const nodesAfter = await probe.domNodes(page);
  const heapAfter = await heapAfterGc(page);
  expect(nodesAfter, `DOM nodes ${nodesBefore} -> ${nodesAfter}`).toBeLessThanOrEqual(Math.ceil(nodesBefore * MAX_DOM_GROWTH_RATIO));
  expect(heapAfter - heapBefore, `JS heap ${heapBefore} -> ${heapAfter} bytes`).toBeLessThanOrEqual(MAX_HEAP_GROWTH_BYTES);
});
