const app = document.getElementById('app');

const NOTES = Array.from({ length: 300 }, (_, i) => ({
  id: i + 1,
  title: `第 ${i + 1} 条笔记`,
  summary: `这是第 ${i + 1} 条笔记的摘要，记录了当天的想法和待办。`,
}));

// Stand-ins for network requests: the list arrives after 250 ms, one note after 150 ms.
function loadNotes() {
  return new Promise((resolve) => setTimeout(() => resolve(NOTES.map((n) => ({ ...n }))), 250));
}

function loadNote(id) {
  return new Promise((resolve) => setTimeout(() => resolve({ ...NOTES.find((n) => n.id === Number(id)) }), 150));
}

async function renderList() {
  app.innerHTML = '<p class="loading">正在加载…</p>';
  const notes = await loadNotes();
  const list = document.createElement('ul');
  list.className = 'notes';
  for (const note of notes) {
    const item = document.createElement('li');
    item.className = 'note';
    item.dataset.id = note.id;
    const title = document.createElement('h2');
    title.textContent = note.title;
    const summary = document.createElement('p');
    summary.textContent = note.summary;
    item.append(title, summary);
    list.append(item);
  }
  app.replaceChildren(list);
}

renderList();
