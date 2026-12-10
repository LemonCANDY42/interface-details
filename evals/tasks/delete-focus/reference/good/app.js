const ADDRESSES = [
  { id: 1, name: '张伟', phone: '138****0001', address: '北京市朝阳区建国路 88 号' },
  { id: 2, name: '王芳', phone: '139****0002', address: '上海市浦东新区世纪大道 100 号' },
  { id: 3, name: '李娜', phone: '137****0003', address: '广州市天河区体育西路 191 号' },
  { id: 4, name: '刘洋', phone: '136****0004', address: '深圳市南山区科技园南区 9 栋' },
  { id: 5, name: '陈静', phone: '135****0005', address: '杭州市西湖区文三路 478 号' },
];

const list = document.getElementById('addresses');

function render() {
  list.replaceChildren(...ADDRESSES.map((entry) => {
    const item = document.createElement('li');
    item.className = 'address';
    item.dataset.id = entry.id;
    item.innerHTML = '<div class="who"><strong></strong> <span></span></div><p></p>';
    item.querySelector('strong').textContent = entry.name;
    item.querySelector('span').textContent = entry.phone;
    item.querySelector('p').textContent = entry.address;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'delete';
    remove.textContent = '删除';
    remove.setAttribute('aria-label', `删除 ${entry.name} 的地址`);
    remove.addEventListener('click', () => removeAddress(entry.id));
    item.append(remove);
    return item;
  }));
}


const empty = Object.assign(document.createElement('p'), { className: 'empty', textContent: '暂无收货地址', tabIndex: -1, hidden: true });
list.after(empty);

function removeAddress(id) {
  const index = ADDRESSES.findIndex((a) => a.id === id);
  ADDRESSES.splice(index, 1);
  render();
  // Keep focus in the list: the next address, else the previous one, else the empty state.
  if (ADDRESSES.length === 0) {
    list.hidden = true;
    empty.hidden = false;
    empty.focus();
    return;
  }
  const buttons = list.querySelectorAll('.delete');
  buttons[Math.min(index, buttons.length - 1)].focus();
}

render();
