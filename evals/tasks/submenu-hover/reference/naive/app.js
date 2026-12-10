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

function showSubmenu(parentItem) {
  for (const li of fileMenu.querySelectorAll(':scope > li.has-submenu')) {
    const open = li === parentItem;
    li.querySelector('.submenu').hidden = !open;
    li.querySelector('[aria-haspopup="menu"]').setAttribute('aria-expanded', String(open));
  }
}

for (const li of fileMenu.querySelectorAll(':scope > li')) {
  li.addEventListener('mouseenter', () => showSubmenu(li.classList.contains('has-submenu') ? li : null));
}
