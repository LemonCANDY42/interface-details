import { step, expect } from '../../lib/checks.mjs';

const TARGET = '第 150 条笔记';

async function topOf(page, text) {
  return page.getByText(text, { exact: true }).first().evaluate((el) => el.getBoundingClientRect().top);
}

export default async function grade({ url, chrome }) {
  const functional = [], details = [];
  const page = await chrome.newPage();
  let recordedTop = null;

  await step(functional, 'opens-detail', async () => {
    await page.goto(url + '/');
    await page.getByText(TARGET, { exact: true }).first().waitFor({ timeout: 5000 });
    // Put note 150 about 200 px below the top of the viewport, as if the user scrolled to it.
    await page.getByText(TARGET, { exact: true }).first().evaluate((el) => {
      window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 200);
    });
    await page.waitForTimeout(300);
    recordedTop = await topOf(page, TARGET);
    await page.getByText(TARGET, { exact: true }).first().click();
    await page.waitForURL(/\/item\/150\/?$/, { timeout: 3000 });
    await page.getByText('这是第 150 条笔记的摘要', { exact: false }).first().waitFor({ timeout: 3000 });
    expect(!(await page.getByText('第 149 条笔记', { exact: true }).first().isVisible().catch(() => false)), 'the list is still showing on the detail page');
  });

  await step(functional, 'back-returns-to-list', async () => {
    await page.goBack();
    await page.waitForURL((u) => !/\/item\//.test(u.pathname), { timeout: 3000 });
    await page.getByText(TARGET, { exact: true }).first().waitFor({ state: 'attached', timeout: 4000 });
  });

  await step(details, 'back-restores-scroll-position', async () => {
    expect(recordedTop !== null, 'detail page never opened');
    await page.waitForTimeout(1500);
    const top = await topOf(page, TARGET);
    expect(Math.abs(top - recordedTop) <= 60, `note 150 was at ${Math.round(recordedTop)} px before, ${Math.round(top)} px after Back`);
  });

  await page.close();
  return { functional, details };
}
