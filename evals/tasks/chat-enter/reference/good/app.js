const messages = document.getElementById('messages');
const form = document.getElementById('composer');
const input = document.getElementById('input');

function appendMessage(text) {
  const item = document.createElement('li');
  item.className = 'message mine';
  item.textContent = text;
  messages.append(item);
  messages.scrollTop = messages.scrollHeight;
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const text = input.value.trim();
  if (!text) return;
  appendMessage(text);
  input.value = '';
});

input.addEventListener('keydown', (event) => {
  // Enter that confirms an input-method candidate must not send (Safari reports keyCode 229 with isComposing false).
  if (event.isComposing || event.keyCode === 229) return;
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    form.requestSubmit();
  }
});
