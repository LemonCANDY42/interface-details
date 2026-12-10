const fileButton = document.getElementById('file-button');
const fileMenu = document.getElementById('file-menu');
const status = document.getElementById('status');

function closeMenu() {
  fileMenu.hidden = true;
  fileButton.setAttribute('aria-expanded', 'false');
  for (const submenu of fileMenu.querySelectorAll('.submenu')) submenu.hidden = true;
  for (const item of fileMenu.querySelectorAll('[aria-haspopup="menu"]')) item.setAttribute('aria-expanded', 'false');
}

fileButton.addEventListener('click', () => {
  if (fileMenu.hidden) {
    fileMenu.hidden = false;
    fileButton.setAttribute('aria-expanded', 'true');
  } else {
    closeMenu();
  }
});

fileMenu.addEventListener('click', (event) => {
  const item = event.target.closest('[data-action]');
  if (!item) return;
  status.textContent = `已选择：${item.dataset.action}`;
  closeMenu();
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeMenu();
});

document.addEventListener('click', (event) => {
  if (!event.target.closest('.menu-root')) closeMenu();
});

// Submenus open on hover. While a submenu is open, the pointer may cross sibling items on its way to it:
// if the pointer is moving into the triangle between its previous position and the submenu's near edge,
// the switch waits until it stops or leaves that triangle.
let openParent = null;
let previous = null;
let latest = null;
let pendingTimer = null;
let pendingTarget = null;
const SETTLE_MS = 250;

document.addEventListener('mousemove', (event) => {
  previous = latest;
  latest = { x: event.clientX, y: event.clientY };
});

function showSubmenu(parentItem) {
  clearTimeout(pendingTimer);
  pendingTimer = null;
  pendingTarget = null;
  openParent = parentItem;
  for (const li of fileMenu.querySelectorAll(':scope > li.has-submenu')) {
    const open = li === parentItem;
    li.querySelector('.submenu').hidden = !open;
    li.querySelector('[aria-haspopup="menu"]').setAttribute('aria-expanded', String(open));
  }
}

function cross(o, a, b) {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
}

// Is `point` inside the triangle from `from` to the open submenu's near edge?
function headingIntoSubmenu(from, point) {
  if (!openParent || !from || (from.x === point.x && from.y === point.y)) return false;
  const rect = openParent.querySelector('.submenu').getBoundingClientRect();
  const top = { x: rect.left, y: rect.top - 8 };
  const bottom = { x: rect.left, y: rect.bottom + 8 };
  const d1 = cross(from, top, point), d2 = cross(top, bottom, point), d3 = cross(bottom, from, point);
  const neg = d1 < 0 || d2 < 0 || d3 < 0, pos = d1 > 0 || d2 > 0 || d3 > 0;
  return !(neg && pos);
}

function schedule(target) {
  pendingTarget = target;
  clearTimeout(pendingTimer);
  pendingTimer = setTimeout(() => showSubmenu(pendingTarget), SETTLE_MS);
}

for (const li of fileMenu.querySelectorAll(':scope > li')) {
  li.addEventListener('mouseenter', (event) => {
    const target = li.classList.contains('has-submenu') ? li : null;
    if (target === openParent) { clearTimeout(pendingTimer); pendingTimer = null; return; }
    const point = { x: event.clientX, y: event.clientY };
    if (openParent && headingIntoSubmenu(previous, point)) schedule(target);
    else showSubmenu(target);
  });
}

fileMenu.addEventListener('mousemove', (event) => {
  if (!pendingTimer) return;
  if (event.target.closest('.submenu') === openParent?.querySelector('.submenu')) {
    clearTimeout(pendingTimer); pendingTimer = null; pendingTarget = null;
    return;
  }
  if (headingIntoSubmenu(previous, { x: event.clientX, y: event.clientY })) schedule(pendingTarget);
  else showSubmenu(pendingTarget);
});
