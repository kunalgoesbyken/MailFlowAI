import { expect, type Locator, type Page } from '@playwright/test';

type OptionRole = 'option' | 'menuitemradio';

export const chooseOption = async (page: Page, trigger: Locator, label: string, role: OptionRole = 'option'): Promise<void> => {
  await trigger.click();
  const option = page.getByRole(role, { name: label, exact: true });
  await expect(option).toBeVisible();
  await option.click();
  await expect(option).toBeHidden();
  await expect(trigger).toHaveText(label);
};
