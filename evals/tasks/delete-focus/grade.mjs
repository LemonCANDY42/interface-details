import { step, expect, activeDescription } from '../../lib/checks.mjs';

const NAMES = ['张伟', '王芳', '李娜', '刘洋', '陈静'];
const deleteButtons = (page) => page.getByRole('button', { name: /删除/ });

async function focusedItemText(page) {
  return page.evaluate(() => {
    const el = document.activeElement;
    if (!el || el === document.body) return null;
    return (el.closest('li')?.textContent ?? el.textContent ?? '').trim();
  });
}

export default async function grade({ url, chrome }) {
  const functional = [], details = [];
  const page = await chrome.newPage();

  await step(functional, 'delete-removes-the-right-address', async () => {
    await page.goto(url);
    await deleteButtons(page).nth(1).click();
    await page.waitForTimeout(150);
    expect(!(await page.getByText('王芳').isVisible().catch(() => false)), '王芳 is still listed');
    expect(await deleteButtons(page).count() === 4, `expected 4 delete buttons, found ${await deleteButtons(page).count()}`);
  });

  await step(functional, 'empty-state-after-last-delete', async () => {
    for (let i = 0; i < 4; i++) { await deleteButtons(page).first().click(); await page.waitForTimeout(80); }
    await page.getByText('暂无收货地址').first().waitFor({ state: 'visible', timeout: 1500 });
  });

  await step(details, 'focus-moves-to-next-address', async () => {
    await page.goto(url);
    await deleteButtons(page).nth(2).focus();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(150);
    const text = await focusedItemText(page);
    expect(text && text.includes(NAMES[3]), `after deleting 李娜, focus is on ${await activeDescription(page)}`);
  });

  await step(details, 'focus-moves-to-previous-when-last', async () => {
    await page.goto(url);
    await deleteButtons(page).nth(4).focus();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(150);
    const text = await focusedItemText(page);
    expect(text && text.includes(NAMES[3]), `after deleting the last address, focus is on ${await activeDescription(page)}`);
  });

  await step(details, 'focus-not-lost-when-list-empties', async () => {
    await page.goto(url);
    for (let i = 0; i < 5; i++) {
      await deleteButtons(page).first().focus();
      await page.keyboard.press('Enter');
      await page.waitForTimeout(100);
    }
    expect(await activeDescription(page) !== 'body', 'focus fell to <body> after the last address was deleted');
  });

  await page.close();
  return { functional, details };
}
