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

editButton.addEventListener('click', () => {
  field.value = nickname.textContent;
  dialog.showModal();
});
dialog.querySelector('.cancel').addEventListener('click', () => dialog.close());
dialog.querySelector('form').addEventListener('submit', () => {
  const name = field.value.trim();
  if (name) setNickname(name);
});
