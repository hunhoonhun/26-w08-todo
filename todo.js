const STORAGE_KEY = 'jh-w08-todo-v1';
const form = document.querySelector('#todo-form');
const input = document.querySelector('#todo-input');
const list = document.querySelector('#todo-list');
const emptyState = document.querySelector('#empty-state');
const statusRegion = document.querySelector('#app-status');
const recovery = document.querySelector('#storage-recovery');
const resetButton = document.querySelector('#reset-storage');
const progress = document.querySelector('#progress-bar');
const progressLabel = document.querySelector('#progress-label');
const remainingLabel = document.querySelector('#remaining-count');
const filters = [...document.querySelectorAll('.filter-button')];
let currentFilter = 'all';
let tasks = [];
let storageMode = 'ready';

function isTask(value) {
  return value && typeof value.id === 'string' && typeof value.text === 'string'
    && typeof value.done === 'boolean' && value.text.length > 0 && value.text.length <= 200;
}

function loadTasks() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === null) return;
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed) || !parsed.every(isTask)) {
      storageMode = 'corrupt';
      return;
    }
    tasks = parsed;
  } catch {
    storageMode = 'corrupt';
  }
}

function showStatus(message, persistent = false) {
  statusRegion.textContent = message;
  statusRegion.hidden = !message;
  statusRegion.classList.toggle('alert-warning', persistent && document.body.dataset.variant === 'bootstrap');
  statusRegion.classList.toggle('status-warning', persistent && document.body.dataset.variant === 'tailwind');
}

function saveTasks() {
  if (storageMode !== 'ready') return false;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    return true;
  } catch {
    storageMode = 'unavailable';
    showStatus('브라우저 저장 공간에 접근할 수 없어 변경 사항은 이 페이지를 닫으면 사라집니다.', true);
    return false;
  }
}

function render() {
  list.replaceChildren();
  const visible = tasks.filter((task) => currentFilter === 'all'
    || (currentFilter === 'active' && !task.done)
    || (currentFilter === 'done' && task.done));
  for (const task of visible) {
    const item = document.createElement('li');
    item.className = `todo-item${task.done ? ' is-done' : ''}`;
    item.dataset.taskId = task.id;

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = task.done;
    checkbox.setAttribute('aria-label', `${task.text} 완료`);
    checkbox.dataset.action = 'toggle';

    const label = document.createElement('label');
    label.textContent = task.text;

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'delete-task';
    remove.dataset.action = 'delete';
    remove.textContent = '삭제';
    remove.setAttribute('aria-label', `할 일 삭제: ${task.text}`);

    item.append(checkbox, label, remove);
    list.append(item);
  }
  emptyState.hidden = visible.length > 0;
  if (tasks.length > 0 && visible.length === 0) {
    emptyState.textContent = '이 필터에 해당하는 할 일이 없습니다.';
  } else {
    emptyState.textContent = '아직 할 일이 없습니다. 첫 번째 할 일을 추가해 보세요.';
  }

  const completed = tasks.filter((task) => task.done).length;
  const remaining = tasks.length - completed;
  progress.max = Math.max(tasks.length, 1);
  progress.value = completed;
  progressLabel.textContent = `${completed} / ${tasks.length} 완료`;
  remainingLabel.textContent = `남은 할 일 ${remaining}개`;
  for (const button of filters) {
    button.setAttribute('aria-pressed', String(button.dataset.filter === currentFilter));
  }
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  if (storageMode === 'corrupt') {
    showStatus('저장 데이터를 먼저 초기화해야 목록을 변경할 수 있습니다.', true);
    return;
  }
  const text = input.value.trim();
  if (!text) {
    showStatus('할 일 내용을 입력해 주세요.');
    input.focus();
    return;
  }
  if (text.length > 200) {
    showStatus('할 일은 200자 이내로 입력해 주세요.');
    input.focus();
    return;
  }
  tasks.unshift({ id: crypto.randomUUID(), text, done: false });
  saveTasks();
  render();
  input.value = '';
  input.focus();
  if (storageMode === 'ready') showStatus('할 일을 추가하고 저장했습니다.');
});

list.addEventListener('change', (event) => {
  if (event.target.dataset.action !== 'toggle' || storageMode === 'corrupt') return;
  const item = event.target.closest('[data-task-id]');
  const task = tasks.find((entry) => entry.id === item?.dataset.taskId);
  if (!task) return;
  task.done = event.target.checked;
  saveTasks();
  render();
});

list.addEventListener('click', (event) => {
  const button = event.target.closest('[data-action="delete"]');
  if (!button || storageMode === 'corrupt') return;
  const item = button.closest('[data-task-id]');
  tasks = tasks.filter((task) => task.id !== item.dataset.taskId);
  saveTasks();
  render();
  showStatus('할 일을 삭제했습니다.');
});

for (const button of filters) {
  button.addEventListener('click', () => {
    currentFilter = button.dataset.filter;
    render();
  });
}

resetButton.addEventListener('click', () => {
  try {
    localStorage.removeItem(STORAGE_KEY);
    tasks = [];
    storageMode = 'ready';
    recovery.hidden = true;
    form.querySelector('button').disabled = false;
    for (const control of form.elements) control.disabled = false;
    showStatus('저장 데이터를 초기화했습니다. 새 목록을 만들 수 있습니다.');
    render();
  } catch {
    showStatus('저장 데이터를 초기화하지 못했습니다. 브라우저 저장소 설정을 확인해 주세요.', true);
  }
});

loadTasks();
if (storageMode === 'corrupt') {
  recovery.hidden = false;
  for (const control of form.elements) control.disabled = true;
  showStatus('저장된 목록을 읽지 못했습니다. 확인 전에는 기존 데이터를 덮어쓰지 않습니다.', true);
} else if (storageMode === 'ready') {
  showStatus('할 일은 이 브라우저의 localStorage에 저장됩니다.');
} else {
  showStatus('브라우저 저장 공간에 접근할 수 없습니다. 목록은 이번 화면에서만 유지됩니다.', true);
}
render();
