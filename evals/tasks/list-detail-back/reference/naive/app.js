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


async function renderDetail(id) {
  app.innerHTML = '<p class="loading">正在加载…</p>';
  const note = await loadNote(id);
  app.innerHTML = '';
  const section = document.createElement('section');
  section.className = 'detail';
  section.innerHTML = '<a href="/" class="back">返回</a><h1></h1><p></p>';
  section.querySelector('h1').textContent = note.title;
  section.querySelector('p').textContent = note.summary;
  app.append(section);
  window.scrollTo(0, 0);
}

function route() {
  const match = location.pathname.match(/^\/item\/(\d+)$/);
  if (match) renderDetail(match[1]);
  else renderList();
}

app.addEventListener('click', (event) => {
  const back = event.target.closest('a.back');
  if (back) {
    event.preventDefault();
    history.pushState({}, '', '/');
    route();
    return;
  }
  const item = event.target.closest('.note');
  if (!item) return;
  history.pushState({}, '', `/item/${item.dataset.id}`);
  route();
});

window.addEventListener('popstate', route);
route();
