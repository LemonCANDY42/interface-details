const nickname = document.getElementById('nickname');
const editButton = document.getElementById('edit-nickname');

function setNickname(name) {
  nickname.textContent = name;
}

const dialog = document.createElement('dialog');
dialog.innerHTML = `
  <form method="dialog" class="nickname-form">
    <h2>修改昵称</h2>
    <label>昵称 <input name="nickname" autocomplete="nickname"></label>
    <div class="actions">
      <button type="button" class="cancel">取消</button>
      <button type="submit" class="save">保存</button>
    </div>
  </form>`;
document.body.append(dialog);
const field = dialog.querySelector('input');

let opener = null;

editButton.addEventListener('click', () => {
  opener = editButton;
  field.value = nickname.textContent;
  dialog.showModal();
  field.focus();
  field.select();
});
dialog.querySelector('.cancel').addEventListener('click', () => dialog.close());
dialog.querySelector('form').addEventListener('submit', () => {
  const name = field.value.trim();
  if (name) setNickname(name);
});
// Safari doesn't focus a clicked button, so it has nothing to restore: return focus ourselves.
dialog.addEventListener('close', () => (opener ?? editButton).focus());
