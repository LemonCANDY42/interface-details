import { step, expect, activeDescription } from '../../lib/checks.mjs';

const FIRST = '第 1 条 服务条款正文';

async function termsVisible(page) {
  return page.getByText(FIRST, { exact: false }).first().isVisible().catch(() => false);
}

async function waitTerms(page, want, ms = 1500) {
  const end = Date.now() + ms;
  while (Date.now() < end) { if ((await termsVisible(page)) === want) return true; await page.waitForTimeout(50); }
  return (await termsVisible(page)) === want;
}

async function wheel(page, x, y, times) {
  await page.mouse.move(x, y);
  for (let i = 0; i < times; i++) { await page.mouse.wheel(0, 400); await page.waitForTimeout(40); }
  await page.waitForTimeout(400);
}

export default async function grade({ url, chrome }) {
  const functional = [], details = [];
  const page = await chrome.newPage();
  await page.goto(url);
  const openButton = page.getByRole('button', { name: '查看服务条款' });

  await step(functional, 'opens-terms', async () => {
    await openButton.click();
    expect(await waitTerms(page, true), 'the terms did not appear');
  });
  await step(functional, 'escape-closes', async () => {
    await page.keyboard.press('Escape');
    expect(await waitTerms(page, false), 'Esc did not close the terms');
  });
  await step(functional, 'close-button-closes', async () => {
    await openButton.click();
    expect(await waitTerms(page, true), 'the terms did not reopen');
    await page.getByRole('button', { name: '关闭' }).first().click();
    expect(await waitTerms(page, false), '关闭 did not close the terms');
  });

  await step(details, 'modal-scroll-does-not-scroll-page', async () => {
    await openButton.click();
    expect(await waitTerms(page, true), 'the terms did not open');
    // Start mid-page, so a scroll that chains to the page has room to move it.
    await page.evaluate(() => window.scrollTo(0, 300));
    await page.waitForTimeout(200);
    const before = await page.evaluate(() => window.scrollY);
    const box = await page.getByText(FIRST, { exact: false }).first().boundingBox();
    await wheel(page, box.x + box.width / 2, box.y + box.height / 2, 30);
    const after = await page.evaluate(() => window.scrollY);
    expect(Math.abs(after - before) <= 2, `scrolling to the end of the terms moved the page from ${before} to ${after}`);
  });

  await step(details, 'backdrop-does-not-scroll-page', async () => {
    expect(await termsVisible(page), 'the terms are not open');
    await page.evaluate(() => window.scrollTo(0, 300));
    await page.waitForTimeout(200);
    const before = await page.evaluate(() => window.scrollY);
    await wheel(page, 12, 400, 6);
    const after = await page.evaluate(() => window.scrollY);
    expect(Math.abs(after - before) <= 2, `scrolling over the backdrop moved the page from ${before} to ${after}`);
    await page.keyboard.press('Escape');
    await waitTerms(page, false);
  });

  await step(details, 'focus-returns-after-escape', async () => {
    await openButton.focus();
    await page.keyboard.press('Enter');
    expect(await waitTerms(page, true), 'Enter on the focused button did not open the terms');
    await page.keyboard.press('Escape');
    expect(await waitTerms(page, false), 'Esc did not close the terms');
    const active = await activeDescription(page);
    const ok = await openButton.evaluate((el) => document.activeElement === el);
    expect(ok, `focus went to ${active}, not 查看服务条款`);
  });

  await page.close();
  return { functional, details };
}
