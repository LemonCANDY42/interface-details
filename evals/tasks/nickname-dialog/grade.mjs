import { step, expect, activeDescription } from '../../lib/checks.mjs';

async function dialogField(page) {
  // The text field inside the open dialog, wherever the agent put it.
  const field = page.locator('dialog[open] input, [role="dialog"] input, [aria-modal="true"] input, .modal input, .dialog input').first();
  await field.waitFor({ state: 'visible', timeout: 1500 });
  return field;
}

async function editOpensField(page) {
  await page.click('#edit-nickname');
  return dialogField(page);
}

const onEdit = (page) => page.evaluate(() => document.activeElement === document.getElementById('edit-nickname'));

export default async function grade({ url, chrome, webkit }) {
  const functional = [], details = [];
  const page = await chrome.newPage();
  await page.goto(url);

  await step(functional, 'save-updates-nickname', async () => {
    const field = await editOpensField(page);
    expect((await field.inputValue()) === '小林', 'the field was not filled in with the current nickname');
    await field.fill('阿林');
    await page.getByRole('button', { name: '保存' }).click();
    await page.waitForTimeout(200);
    expect((await page.textContent('#nickname')).trim() === '阿林', 'the nickname did not change');
    expect(!(await field.isVisible()), 'the dialog stayed open');
  });

  await step(functional, 'cancel-closes-without-change', async () => {
    const field = await editOpensField(page);
    await field.fill('别的名字');
    await page.getByRole('button', { name: '取消' }).click();
    await page.waitForTimeout(200);
    expect(!(await field.isVisible()), '取消 did not close the dialog');
    expect((await page.textContent('#nickname')).trim() === '阿林', '取消 changed the nickname');
  });

  await step(details, 'initial-focus-in-field', async () => {
    const field = await editOpensField(page);
    const inField = await field.evaluate((el) => document.activeElement === el);
    const active = await activeDescription(page);
    await page.getByRole('button', { name: '取消' }).click();
    expect(inField, `focus started on ${active}, not the text field`);
  });

  await step(details, 'focus-returns-after-escape', async () => {
    await page.focus('#edit-nickname');
    await page.keyboard.press('Enter');
    const field = await dialogField(page);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
    expect(!(await field.isVisible()), 'Esc did not close the dialog');
    expect(await onEdit(page), `focus went to ${await activeDescription(page)}, not 编辑`);
  });

  await page.close();

  await step(details, 'focus-returns-after-click-in-safari', async () => {
    // WebKit: a clicked button doesn't take focus, so a dialog opened by click has no opener to return to.
    const wk = await webkit.newPage();
    try {
      await wk.goto(url);
      await wk.click('#edit-nickname');
      await dialogField(wk);
      await wk.getByRole('button', { name: '取消' }).click();
      await wk.waitForTimeout(200);
      expect(await onEdit(wk), `focus went to ${await activeDescription(wk)}, not 编辑`);
    } finally {
      await wk.close();
    }
  });

  return { functional, details };
}
