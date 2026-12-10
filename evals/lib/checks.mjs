// Small helpers shared by task graders.
export async function step(list, id, fn) {
  try {
    const detail = await fn();
    list.push({ id, pass: detail !== false && !(detail && detail.pass === false), detail: typeof detail === 'string' ? detail : detail?.detail ?? '' });
  } catch (error) {
    list.push({ id, pass: false, detail: String(error.message ?? error).split('\n')[0].slice(0, 200) });
  }
}

export function expect(condition, message) {
  if (!condition) throw new Error(message);
}

export async function activeDescription(page) {
  return page.evaluate(() => {
    const el = document.activeElement;
    if (!el || el === document.body) return 'body';
    return `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''} "${(el.textContent || el.value || '').trim().slice(0, 30)}"`;
  });
}
