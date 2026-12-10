const termsButton = document.getElementById('terms-button');

document.querySelector('.signup').addEventListener('submit', (event) => {
  event.preventDefault();
  alert('注册成功');
});

const overlay = document.createElement('div');
overlay.className = 'modal-overlay';
overlay.hidden = true;
overlay.innerHTML = `
  <div class="modal" role="dialog" aria-modal="true" aria-labelledby="terms-title">
    <h2 id="terms-title">服务条款</h2>
    <div class="modal-body"></div>
    <button type="button" class="modal-close">关闭</button>
  </div>`;
overlay.querySelector('.modal-body').innerHTML = TERMS.map((p) => `<p>${p}</p>`).join('');
document.body.append(overlay);

function openTerms() { overlay.hidden = false; overlay.querySelector('.modal-close').focus(); }
function closeTerms() { overlay.hidden = true; }

termsButton.addEventListener('click', openTerms);
overlay.querySelector('.modal-close').addEventListener('click', closeTerms);
document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && !overlay.hidden) closeTerms(); });
