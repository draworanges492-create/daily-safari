import { expect, test, type Page } from '@playwright/test';

async function answer(page: Page, text: string) {
  const input = page.getByRole('combobox', { name: 'Your answer' });
  await input.fill(text);
  await input.press('Enter');
}

/** Start today's safari, then force a known prompt on the current stop. */
async function startWithPrompt(page: Page, promptId: string) {
  await page.getByRole('button', { name: /Start today’s safari/ }).click();
  await page.evaluate((id) => {
    const key = `akr:game:${JSON.parse(localStorage.getItem('akr:current')!)}`;
    const game = JSON.parse(localStorage.getItem(key)!);
    game.rounds[game.roundIndex].promptId = id;
    localStorage.setItem(key, JSON.stringify(game));
  }, promptId);
  await page.reload();
  await page.getByRole('button', { name: /Continue|Start today’s safari/ }).click();
  await page.getByRole('button', { name: 'Start', exact: true }).click();
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

test('a stop takes one final answer; anything that does not fit is a redo', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'Daily Safari' })).toBeVisible();
  await startWithPrompt(page, 'class-mammal-region-africa');

  await expect(page.locator('.prompt')).toHaveText('Name a mammal native to Africa');
  const feedback = page.locator('.feedback');
  await answer(page, 'bird');
  await expect(feedback).toContainText('Too general. Name a specific kind of bird.');
  await answer(page, 'xylophone');
  await expect(feedback).toContainText('Not in our animal list');
  await answer(page, 'kangaroo');
  await expect(feedback).toContainText('Kangaroo doesn’t fit this prompt. Try another.');
  await answer(page, 'buar');
  await expect(feedback).toContainText('Did you mean bear or wild boar?');
  await page.getByRole('button', { name: 'Wild Boar' }).click();

  await expect(page.locator('.reveal')).toContainText('Wild Boar');
  await expect(page.getByText('Stop 1 of 7').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Next stop' })).toBeVisible();
  await expect(page.locator('.answer-line')).toContainText('Wild Boar');
  // Missed animals are only revealed once the whole safari is finished.
  await expect(page.locator('.chips')).toHaveCount(0);

  const unverified = await page.evaluate(() => localStorage.getItem('akr:unverified'));
  expect(unverified).toContain('xylophone');
});

test('seven stops, then the field log with missed answers, then home shows the score', async ({ page }) => {
  await page.getByRole('button', { name: /Start today’s safari/ }).click();
  for (let i = 1; i <= 7; i++) {
    await expect(page.getByText(`Stop ${i} of 7`).first()).toBeVisible();
    await page.getByRole('button', { name: 'Start', exact: true }).click();
    await page.getByRole('button', { name: 'Skip stop' }).click();
    await page.getByRole('button', { name: i < 7 ? 'Next stop' : 'Finish safari' }).click();
  }
  await expect(page.getByText('Field log')).toBeVisible();
  await page.locator('.log summary').first().click();
  await expect(page.locator('.chips').first()).toContainText('Legendary');
  await page.locator('.chip', { hasText: 'Legendary' }).first().click();
  const legends = await page.locator('.missed').first().locator('li').count();
  expect(legends === 1 || legends === 2).toBe(true);
  await page.getByRole('button', { name: 'Home', exact: true }).click();
  await expect(page.getByRole('button', { name: 'See today’s results' })).toBeVisible();
  await expect(page.getByText(/Next safari in/)).toBeVisible();
  const stats = await page.evaluate(() => JSON.parse(localStorage.getItem('akr:stats')!));
  expect(stats).toMatchObject({ played: 1, streak: 1 });
});

test('the archive replays a past day without touching the streak', async ({ page }) => {
  await page.getByRole('button', { name: /Archive/ }).click();
  await expect(page.getByRole('heading', { name: 'Past safaris' })).toBeVisible();
  await page.locator('.archive button').first().click();
  await expect(page.getByText(/Archive ·/).first()).toBeVisible();
  for (let i = 1; i <= 7; i++) {
    await page.getByRole('button', { name: 'Start', exact: true }).click();
    await page.getByRole('button', { name: 'Skip stop' }).click();
    await page.getByRole('button', { name: i < 7 ? 'Next stop' : 'Finish safari' }).click();
  }
  await expect(page.getByText('Archive safari')).toBeVisible();
  await page.getByRole('button', { name: 'Back to archive' }).click();
  await expect(page.locator('.archive li').first()).toContainText('0 pts');
  const stats = await page.evaluate(() => localStorage.getItem('akr:stats'));
  expect(stats).toBeNull();
});

test('unlimited: three free safaris, then the paywall; the payment return unlocks it', async ({ page }) => {
  await expect(page.getByRole('button', { name: /Unlimited/ })).toContainText('3 of 3 free left');
  await page.evaluate(() => localStorage.setItem('akr:unlimited', JSON.stringify({ played: 3, unlocked: false, best: 0 })));
  await page.reload();
  await expect(page.getByRole('button', { name: /Unlimited/ })).toContainText('Unlock to keep playing');
  await page.getByRole('button', { name: /Unlimited/ }).click();
  await expect(page.getByRole('heading', { name: 'Keep exploring' })).toBeVisible();
  await expect(page.getByText('CHF 2').first()).toBeVisible();
  await page.goto('/#unlocked=safari-unlimited');
  await page.reload(); // the payment page returns with a full page load
  await expect(page.getByRole('button', { name: /Unlimited/ })).toContainText('Unlocked');
  await page.getByRole('button', { name: /Unlimited/ }).click();
  await expect(page.getByText('Unlimited').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start', exact: true })).toBeVisible();
});

test('autocomplete only suggests animals from the Field Journal', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('akr:journal', JSON.stringify(['giraffe'])));
  await page.reload();
  await startWithPrompt(page, 'class-mammal-region-africa');
  const input = page.getByRole('combobox', { name: 'Your answer' });
  await input.pressSequentially('gi');
  await expect(page.getByRole('option')).toHaveCount(1);
  await expect(page.getByRole('option')).toContainText('Giraffe');
  await input.fill('ze'); // zebra is valid but not in the journal: no suggestion
  await input.dispatchEvent('input');
  await expect(page.getByRole('option')).toHaveCount(0);
});

test('works offline after the first load', async ({ page, context }) => {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload(); // now controlled by the service worker
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Daily Safari' })).toBeVisible();
  await page.getByRole('button', { name: /Start today’s safari/ }).click();
  await expect(page.getByRole('button', { name: 'Start', exact: true })).toBeVisible();
  await context.setOffline(false);
});
