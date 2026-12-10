const termsButton = document.getElementById('terms-button');

document.querySelector('.signup').addEventListener('submit', (event) => {
  event.preventDefault();
  alert('注册成功');
});

const dialog = document.createElement('dialog');
dialog.className = 'terms-dialog';
dialog.setAttribute('aria-labelledby', 'terms-title');
dialog.innerHTML = `
  <h2 id="terms-title" tabindex="-1">服务条款</h2>
  <div class="modal-body"></div>
  <button type="button" class="modal-close">关闭</button>`;
dialog.querySelector('.modal-body').innerHTML = TERMS.map((p) => `<p>${p}</p>`).join('');
document.body.append(dialog);

let opener = null;

function openTerms() {
  opener = document.activeElement instanceof HTMLElement ? document.activeElement : termsButton;
  if (opener === document.body) opener = termsButton;
  document.documentElement.classList.add('modal-open');
  dialog.showModal();
  dialog.querySelector('#terms-title').focus(); // long content: start at the heading
}

dialog.addEventListener('close', () => {
  document.documentElement.classList.remove('modal-open');
  (opener ?? termsButton).focus();
});

termsButton.addEventListener('click', () => { opener = termsButton; openTerms(); });
dialog.querySelector('.modal-close').addEventListener('click', () => dialog.close());
