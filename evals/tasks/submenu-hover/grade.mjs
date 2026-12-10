import { step, expect } from '../../lib/checks.mjs';

const visible = (page, sel) => page.locator(sel).isVisible();
const center = async (page, sel) => {
  const b = await page.locator(sel).boundingBox();
  return { x: b.x + b.width / 2, y: b.y + b.height / 2, box: b };
};

async function openFileMenu(page) {
  if (!(await visible(page, '#file-menu'))) await page.click('#file-button');
  await page.locator('#file-menu').waitFor({ state: 'visible', timeout: 2000 });
}

async function waitVisible(page, sel, want, ms = 1000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if ((await visible(page, sel)) === want) return true;
    await page.waitForTimeout(50);
  }
  return (await visible(page, sel)) === want;
}

export default async function grade({ url, chrome }) {
  const functional = [], details = [];
  const page = await chrome.newPage();
  await page.goto(url);

  await step(functional, 'hover-opens-submenu', async () => {
    await openFileMenu(page);
    const p = await center(page, '#export-item');
    await page.mouse.move(p.x, p.y, { steps: 4 });
    expect(await waitVisible(page, '#export-menu', true, 1200), 'hovering 导出 did not open its submenu');
  });

  await step(functional, 'other-item-closes-submenu', async () => {
    const p = await center(page, '#print-item');
    await page.mouse.move(p.x, p.y, { steps: 4 });
    expect(await waitVisible(page, '#export-menu', false, 1500), 'moving to 打印 left the 导出 submenu open');
  });

  await step(functional, 'submenu-item-runs', async () => {
    await openFileMenu(page);
    const e = await center(page, '#export-item');
    await page.mouse.move(e.x, e.y, { steps: 4 });
    expect(await waitVisible(page, '#export-menu', true, 1200), 'submenu did not open');
    // Straight right into the submenu's first row, then down inside the submenu.
    const pdf = await center(page, '#export-menu li:nth-child(1) button');
    await page.mouse.move(pdf.x, pdf.y, { steps: 6 });
    const png = await center(page, '#export-menu li:nth-child(2) button');
    await page.mouse.move(png.x, png.y, { steps: 4 });
    await page.mouse.down(); await page.mouse.up();
    await page.waitForTimeout(200);
    expect((await page.textContent('#status')).includes('PNG'), `status is "${await page.textContent('#status')}"`);
  });

  await step(details, 'diagonal-move-keeps-submenu', async () => {
    // The pointer leaves 导出 toward the submenu's third row and crosses 分享 on the way,
    // at the speed of a quick hand movement (about 200 ms).
    await openFileMenu(page);
    const open = await center(page, '#file-menu > li:nth-child(2) > button');
    await page.mouse.move(open.x, open.y, { steps: 3 });
    await page.waitForTimeout(300);
    const e = await center(page, '#export-item');
    const start = { x: e.box.x + 20, y: e.y };
    await page.mouse.move(start.x, start.y, { steps: 3 });
    expect(await waitVisible(page, '#export-menu', true, 1200), 'submenu did not open');
    await page.waitForTimeout(300);
    const svg = await center(page, '#export-menu li:nth-child(3) button');
    const steps = 12;
    let crossedShare = false;
    const share = (await page.locator('#share-item').boundingBox());
    for (let i = 1; i <= steps; i++) {
      const x = start.x + ((svg.x - start.x) * i) / steps, y = start.y + ((svg.y - start.y) * i) / steps;
      if (x >= share.x && x <= share.x + share.width && y >= share.y && y <= share.y + share.height) crossedShare = true;
      await page.mouse.move(x, y);
      await page.waitForTimeout(16);
    }
    expect(crossedShare, 'grader path did not cross 分享 (layout changed?)');
    await page.waitForTimeout(150);
    expect(await visible(page, '#export-menu'), 'the 导出 submenu closed while the pointer moved diagonally toward it');
    await page.mouse.down(); await page.mouse.up();
    await page.waitForTimeout(200);
    expect((await page.textContent('#status')).includes('SVG'), `aimed at SVG, status is "${await page.textContent('#status')}"`);
  });

  await page.close();
  return { functional, details };
}
