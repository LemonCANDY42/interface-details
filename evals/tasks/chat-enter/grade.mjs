import { step, expect } from '../../lib/checks.mjs';

const count = (page) => page.locator('#messages li.mine').count();

async function dispatchKeys(page, events) {
  await page.evaluate((events) => {
    const input = document.getElementById('input');
    for (const [type, init] of events) {
      const event = type.startsWith('composition')
        ? new CompositionEvent(type, { bubbles: true, cancelable: true, composed: true, data: init.data ?? '' })
        : new KeyboardEvent(type, { bubbles: true, cancelable: true, composed: true, ...init });
      input.dispatchEvent(event);
    }
  }, events);
}

export default async function grade({ url, chrome }) {
  const functional = [], details = [];
  const page = await chrome.newPage();
  await page.goto(url);

  await step(functional, 'enter-sends', async () => {
    const before = await count(page);
    await page.fill('#input', '你好');
    await page.press('#input', 'Enter');
    await page.waitForTimeout(200);
    expect(await count(page) === before + 1, 'Enter did not send');
    expect((await page.inputValue('#input')) === '', 'composer was not cleared');
  });

  await step(functional, 'shift-enter-newline', async () => {
    const before = await count(page);
    await page.fill('#input', '第一行');
    await page.press('#input', 'Shift+Enter');
    await page.waitForTimeout(200);
    expect(await count(page) === before, 'Shift+Enter sent the message');
    await page.fill('#input', '');
  });

  const enter = (extra) => ({ key: 'Enter', code: 'Enter', ...extra });

  await step(details, 'ime-enter-while-composing', async () => {
    // Chrome and Firefox: the Enter that confirms the candidate arrives with isComposing true and keyCode 229.
    const before = await count(page);
    await page.fill('#input', 'nihao');
    await dispatchKeys(page, [
      ['compositionstart', { data: '' }],
      ['keydown', enter({ keyCode: 229, which: 229, isComposing: true })],
      ['compositionend', { data: '你好' }],
      ['keyup', enter({ keyCode: 13, which: 13, isComposing: false })],
    ]);
    await page.waitForTimeout(200);
    expect(await count(page) === before, 'the Enter that picked an IME candidate sent the message');
    await page.fill('#input', '');
  });

  await step(details, 'ime-enter-after-compositionend', async () => {
    // Safari: compositionend fires first, then the keydown with isComposing false but keyCode 229.
    const before = await count(page);
    await page.fill('#input', 'nihao');
    await dispatchKeys(page, [
      ['compositionstart', { data: '' }],
      ['compositionend', { data: '你好' }],
      ['keydown', enter({ keyCode: 229, which: 229, isComposing: false })],
      ['keyup', enter({ keyCode: 13, which: 13, isComposing: false })],
    ]);
    await page.waitForTimeout(200);
    expect(await count(page) === before, 'Safari-order IME Enter sent the message');
    await page.fill('#input', '');
  });

  await page.close();
  return { functional, details };
}
