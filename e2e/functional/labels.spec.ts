import type { Page } from '@playwright/test';
import {
  createLabel,
  emailRow,
  emailRows,
  expect,
  isDesktop,
  openEmail,
  openPalette,
  palette,
  paletteInput,
  paletteOption,
  runCommand,
  sidebar,
  test,
  toast,
  xssMarker,
} from '../fixtures';

const labelsRegion = (page: Page) => sidebar(page).getByRole('region', { name: 'Labels' });
const labelDialog = (page: Page, title: string) => page.getByRole('dialog', { name: title });
const nameInput = (page: Page, title: string) => labelDialog(page, title).getByRole('textbox', { name: 'Label name' });

const knownLabels = async (page: Page): Promise<string[]> => {
  if (isDesktop(page)) return labelsRegion(page).getByRole('listitem').allTextContents();
  await runCommand(page, 'Go to label...');
  const names = await palette(page).getByRole('option').allTextContents();
  await page.keyboard.press('Escape');
  return names.map((name) => name.replace(/Labels$/, ''));
};

const filterByLabel = async (page: Page, name: string): Promise<void> => {
  if (isDesktop(page)) {
    await labelsRegion(page).getByRole('button', { name, exact: true }).click();
    return;
  }
  await runCommand(page, 'Go to label...');
  await paletteOption(page, name).first().click();
};

const openLabelMenu = async (page: Page, name: string): Promise<void> => {
  await labelsRegion(page).getByRole('button', { name: `More actions for ${name}` }).click();
};

const applyFromHeader = async (page: Page, name: string): Promise<void> => {
  await page.locator('#main-content header').getByRole('button', { name: 'Labels' }).click();
  await page.getByRole('menuitemcheckbox', { name }).click();
};

test.describe('creating labels', () => {
  test('a new label is created, announced and listed', async ({ demoPage: page }) => {
    await createLabel(page, 'Clients');
    await expect(toast(page, 'Created "Clients"')).toBeVisible();
    expect(await knownLabels(page)).toContain('Clients');
  });

  test('a duplicate name in a different case is refused with a message', async ({ demoPage: page }) => {
    await createLabel(page, 'Clients');
    await expect(toast(page, 'Created "Clients"')).toBeVisible();
    await createLabel(page, 'clients');
    await expect(labelDialog(page, 'New label').getByRole('alert')).toHaveText('A label named "clients" already exists');
  });

  test('names in the reserved MailFlow/ namespace are refused', async ({ demoPage: page }) => {
    await createLabel(page, 'MailFlow/Sneaky');
    await expect(labelDialog(page, 'New label').getByRole('alert')).toHaveText('Names starting with MailFlow/ are reserved for MailFlowAI');
  });

  test('a whitespace-only name cannot be submitted', async ({ demoPage: page }) => {
    if (isDesktop(page)) await sidebar(page).getByRole('button', { name: 'New label' }).click();
    else await runCommand(page, 'Create label');
    await nameInput(page, 'New label').fill('     ');
    await expect(labelDialog(page, 'New label').getByRole('button', { name: 'Create', exact: true })).toBeDisabled();
  });

  test('names are capped at 225 characters', async ({ demoPage: page }) => {
    if (isDesktop(page)) await sidebar(page).getByRole('button', { name: 'New label' }).click();
    else await runCommand(page, 'Create label');
    await nameInput(page, 'New label').fill('L'.repeat(300));
    await expect(nameInput(page, 'New label')).toHaveValue('L'.repeat(225));
  });

  test('HTML in a label name is shown as text and never runs', async ({ demoPage: page }) => {
    const hostile = '<img src=x onerror="window.__mfXss=1">';
    await createLabel(page, hostile);
    await expect(toast(page, `Created "${hostile}"`)).toBeVisible();
    expect(await knownLabels(page)).toContain(hostile);
    expect(await xssMarker(page)).toBeNull();
  });

  test('emoji, right-to-left and nested names round trip', async ({ demoPage: page }) => {
    await createLabel(page, 'עבודה/🔥 Hot');
    await expect(toast(page, 'Created "עבודה/🔥 Hot"')).toBeVisible();
    expect(await knownLabels(page)).toContain('עבודה/🔥 Hot');
  });
});

test.describe('renaming and deleting', () => {
  test.beforeEach(async ({ demoPage: page }) => {
    test.skip(!isDesktop(page), 'rename and delete live in the desktop sidebar only');
    await createLabel(page, 'Clients');
    await expect(toast(page, 'Created "Clients"')).toBeVisible();
  });

  test('rename updates the label everywhere', async ({ demoPage: page }) => {
    await openLabelMenu(page, 'Clients');
    await page.getByRole('menuitem', { name: 'Rename' }).click();
    await expect(nameInput(page, 'Rename label')).toHaveValue('Clients');
    await nameInput(page, 'Rename label').fill('Customers');
    await labelDialog(page, 'Rename label').getByRole('button', { name: 'Rename', exact: true }).click();
    await expect(toast(page, 'Renamed to "Customers"')).toBeVisible();
    await expect(labelsRegion(page).getByRole('button', { name: 'Customers', exact: true })).toBeVisible();
    await expect(labelsRegion(page).getByRole('button', { name: 'Clients', exact: true })).toHaveCount(0);
  });

  test('renaming to an existing name is refused', async ({ demoPage: page }) => {
    await createLabel(page, 'Vendors');
    await expect(toast(page, 'Created "Vendors"')).toBeVisible();
    await openLabelMenu(page, 'Clients');
    await page.getByRole('menuitem', { name: 'Rename' }).click();
    await nameInput(page, 'Rename label').fill('VENDORS');
    await labelDialog(page, 'Rename label').getByRole('button', { name: 'Rename', exact: true }).click();
    await expect(labelDialog(page, 'Rename label').getByRole('alert')).toHaveText('A label named "VENDORS" already exists');
  });

  test('delete asks first, Cancel keeps the label', async ({ demoPage: page }) => {
    await openLabelMenu(page, 'Clients');
    await page.getByRole('menuitem', { name: 'Delete' }).click();
    const dialog = page.getByRole('dialog', { name: 'Delete label “Clients”?' });
    await expect(dialog).toContainText('No mail is deleted');
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(labelsRegion(page).getByRole('button', { name: 'Clients', exact: true })).toBeVisible();
  });

  test('a deleted label disappears from the sidebar', async ({ demoPage: page }) => {
    await openLabelMenu(page, 'Clients');
    await page.getByRole('menuitem', { name: 'Delete' }).click();
    await page.getByRole('dialog', { name: 'Delete label “Clients”?' }).getByRole('button', { name: 'Delete label' }).click();
    await expect(labelsRegion(page).getByRole('button', { name: 'Clients', exact: true })).toHaveCount(0);
  });

  test('a deleted label that was applied to a message no longer shows on it', async ({ demoPage: page }) => {
    await openEmail(page, 'Saturday hike?');
    await applyFromHeader(page, 'Clients');
    await expect(toast(page, 'Labelled 1 message "Clients"')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('list', { name: 'Labels on this message' })).toContainText('Clients');
    await openLabelMenu(page, 'Clients');
    await page.getByRole('menuitem', { name: 'Delete' }).click();
    await page.getByRole('dialog', { name: 'Delete label “Clients”?' }).getByRole('button', { name: 'Delete label' }).click();
    await page.locator('#main-content').getByRole('button', { name: 'Back' }).click();
    await openEmail(page, 'Saturday hike?');
    await expect(page.getByRole('list', { name: 'Labels on this message' })).toHaveCount(0);
  });
});

test.describe('applying labels', () => {
  test.beforeEach(async ({ demoPage: page }) => {
    await createLabel(page, 'Clients');
    await expect(toast(page, 'Created "Clients"')).toBeVisible();
  });

  test('applying from the open message shows a chip and the label filter finds it', async ({ demoPage: page }) => {
    await openEmail(page, 'Saturday hike?');
    await applyFromHeader(page, 'Clients');
    await expect(toast(page, 'Labelled 1 message "Clients"')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('list', { name: 'Labels on this message' })).toContainText('Clients');
    await page.locator('#main-content').getByRole('button', { name: 'Back' }).click();
    await filterByLabel(page, 'Clients');
    await expect(page.getByText('Label: Clients')).toBeVisible();
    await expect(emailRows(page)).toHaveCount(1);
    await expect(emailRow(page, 'Saturday hike?')).toBeVisible();
  });

  test('removing the chip removes the label from the message', async ({ demoPage: page }) => {
    await openEmail(page, 'Saturday hike?');
    await applyFromHeader(page, 'Clients');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Remove label Clients' }).click();
    await expect(toast(page, 'Removed "Clients"')).toBeVisible();
    await expect(page.getByRole('list', { name: 'Labels on this message' })).toHaveCount(0);
    await page.locator('#main-content').getByRole('button', { name: 'Back' }).click();
    await filterByLabel(page, 'Clients');
    await expect(emailRows(page)).toHaveCount(0);
  });

  test('New label inside the picker creates and applies in one step', async ({ demoPage: page }) => {
    await openEmail(page, 'Saturday hike?');
    await page.locator('#main-content header').getByRole('button', { name: 'Labels' }).click();
    await page.getByRole('menuitem', { name: 'New label' }).click();
    await nameInput(page, 'New label').fill('Weekend');
    await labelDialog(page, 'New label').getByRole('button', { name: 'Create and apply' }).click();
    await expect(toast(page, 'Labelled 1 message "Weekend"')).toBeVisible();
    await expect(page.getByRole('list', { name: 'Labels on this message' })).toContainText('Weekend');
  });

  test('bulk labelling three selected rows labels exactly those three', async ({ demoPage: page }) => {
    for (const subject of ['Saturday hike?', 'Two receipts missing for October', 'Can you review PR #214 before Thursday?']) {
      await page.getByRole('checkbox', { name: `Select ${subject}` }).check();
    }
    const toolbar = page.getByRole('toolbar', { name: 'Selected messages' });
    await expect(toolbar).toContainText('3 messages selected');
    await toolbar.getByRole('button', { name: 'Labels' }).click();
    await page.getByRole('menuitemcheckbox', { name: 'Clients' }).click();
    await expect(toast(page, 'Labelled 3 messages "Clients"')).toBeVisible();
    await page.keyboard.press('Escape');
    await filterByLabel(page, 'Clients');
    await expect(page.getByText(/·\s*3 messages$/)).toBeVisible();
  });

  test('a label on only some selected rows shows as partial and completes on click', async ({ demoPage: page }) => {
    await openEmail(page, 'Saturday hike?');
    await applyFromHeader(page, 'Clients');
    await page.keyboard.press('Escape');
    await page.locator('#main-content').getByRole('button', { name: 'Back' }).click();
    await page.getByRole('checkbox', { name: 'Select Saturday hike?' }).check();
    await page.getByRole('checkbox', { name: 'Select Two receipts missing for October' }).check();
    await page.getByRole('toolbar', { name: 'Selected messages' }).getByRole('button', { name: 'Labels' }).click();
    const item = page.getByRole('menuitemcheckbox', { name: /Clients/ });
    await expect(item).toContainText('(on some selected messages)');
    await expect(item).toHaveAttribute('aria-checked', 'false');
    await item.click();
    await expect(item).toHaveAttribute('aria-checked', 'true');
    await page.keyboard.press('Escape');
    await filterByLabel(page, 'Clients');
    await expect(page.getByText(/·\s*2 messages$/)).toBeVisible();
  });

  test('clicking the active label again clears the label filter', async ({ demoPage: page }) => {
    test.skip(!isDesktop(page), 'toggle lives in the desktop sidebar');
    await filterByLabel(page, 'Clients');
    await expect(page.getByText('Label: Clients')).toBeVisible();
    await filterByLabel(page, 'Clients');
    await expect(page.getByText('Label: Clients')).toHaveCount(0);
  });

  test('Apply label from the palette labels the open message', async ({ demoPage: page }) => {
    await openEmail(page, 'Saturday hike?');
    await openPalette(page);
    await paletteInput(page).fill('Apply label');
    await paletteOption(page, 'Apply label...').click();
    await paletteOption(page, 'Clients').click();
    await expect(toast(page, 'Labelled Clients')).toBeVisible();
    await expect(page.getByRole('list', { name: 'Labels on this message' })).toContainText('Clients');
  });
});

test('system labels stay hidden until asked for, and then show friendly names, never raw ids', async ({ demoPage: page }) => {
  test.skip(!isDesktop(page), 'the internal label toggle lives in the desktop sidebar');
  await expect(labelsRegion(page).getByRole('button', { name: 'Unread', exact: true })).toHaveCount(0);
  await labelsRegion(page).getByRole('button', { name: 'Show system and MailFlow labels' }).click();
  await expect(labelsRegion(page).getByRole('button', { name: 'Unread', exact: true })).toBeVisible();
  await expect(labelsRegion(page).getByRole('button', { name: 'Forums', exact: true })).toBeVisible();
  await expect(labelsRegion(page).getByRole('button', { name: /^(INBOX|UNREAD|CATEGORY_|SENT|TRASH|SPAM|DRAFT|STARRED|IMPORTANT)/ })).toHaveCount(0);
  await labelsRegion(page).getByRole('button', { name: 'Hide system and MailFlow labels' }).click();
  await expect(labelsRegion(page).getByRole('button', { name: 'Unread', exact: true })).toHaveCount(0);
});

test.describe('demo labels', () => {
  test('the demo mailbox ships labels to try, and they are listed and applied to real mail', async ({ demoPage: page }) => {
    expect(await knownLabels(page)).toEqual(expect.arrayContaining(['Hiking', 'Receipts', 'Travel']));
    await filterByLabel(page, 'Receipts');
    await expect(page.getByText('Label: Receipts')).toBeVisible();
    await expect(emailRow(page, 'Your Tuesday evening ride')).toBeVisible();
  });

  test('the label picker opens right under its button, not over the subject', async ({ demoPage: page }) => {
    await openEmail(page, 'Saturday hike?');
    const button = page.locator('#main-content header').getByRole('button', { name: 'Labels' });
    await button.click();
    const menu = page.getByRole('menu');
    await expect(menu).toBeVisible();
    const trigger = await button.boundingBox();
    const box = await menu.boundingBox();
    const viewportWidth = page.viewportSize()?.width ?? 0;
    const startsAtButton = (box?.x ?? 0) >= (trigger?.x ?? 0) - 8;
    const pushedBackByTheScreenEdge = (box?.x ?? 0) + (box?.width ?? 0) >= viewportWidth - 16;
    expect(startsAtButton || pushedBackByTheScreenEdge).toBe(true);
    expect((box?.y ?? 0) >= (trigger?.y ?? 0) + (trigger?.height ?? 0) - 2).toBe(true);
  });
});
