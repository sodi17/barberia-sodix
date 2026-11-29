import { expect, test } from '@playwright/test';

test('landing page loads correctly and renders frontend UI', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL('http://localhost:5173/');

  const body = page.locator('body');
  await expect(body).toBeVisible();
});
