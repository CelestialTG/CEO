(() => {
  'use strict';
  const TASKS_KEY = 'taskflow.tasks.v1';
  const THEME_KEY = 'taskflow.theme.v1';
  const $ = (selector) => document.querySelector(selector);
  const input = $('#task-input');
  const error = $('#input-error');
  const list = $('#task-list');
  const empty = $('#empty-state');
  const dialog = $('#clear-dialog');
  let filter = 'all';
  let toastTimer;
  let tasks = [];

  try {
    const stored = JSON.parse(localStorage.getItem(TASKS_KEY) || '[]');
    if (Array.isArray(stored)) tasks = stored.filter(task => task && typeof task.id === 'string' && typeof task.text === 'string' && typeof task.completed === 'boolean');
    if (localStorage.getItem(THEME_KEY) === 'dark') document.body.classList.add('dark');
  } catch (_) { /* Start with an empty list if storage is unavailable or invalid. */ }

  function save() {
    try { localStorage.setItem(TASKS_KEY, JSON.stringify(tasks)); return true; }
    catch (_) { notify('Не удалось сохранить задачи в браузере'); return false; }
  }
  function notify(message) {
    const toast = $('#toast');
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
  }
  function updateThemeButton() {
    const dark = document.body.classList.contains('dark');
    $('#theme-toggle').setAttribute('aria-label', dark ? 'Включить светлую тему' : 'Включить тёмную тему');
    $('#theme-toggle').setAttribute('aria-pressed', String(dark));
  }
  $('#theme-toggle').addEventListener('click', () => {
    document.body.classList.toggle('dark');
    updateThemeButton();
    try { localStorage.setItem(THEME_KEY, document.body.classList.contains('dark') ? 'dark' : 'light'); }
    catch (_) { notify('Не удалось сохранить тему в браузере'); }
  });
  updateThemeButton();

  $('#today-date').textContent = new Intl.DateTimeFormat('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date()).replace(/^./, char => char.toUpperCase());
  $('#year').textContent = new Date().getFullYear();

  function icon(type) {
    if (type === 'edit') return '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m4.5 19.5 3.9-.8L19 8.1a2.1 2.1 0 0 0-3-3L5.4 15.7l-.9 3.8ZM13.9 7.2l3 3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    return '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 7h14M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7m-8 0 .7 12a1.5 1.5 0 0 0 1.5 1.4h5.6a1.5 1.5 0 0 0 1.5-1.4L17 7M10 10.5v6m4-6v6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }
  function render() {
    const completed = tasks.filter(task => task.completed).length;
    $('#total-count').textContent = tasks.length;
    $('#active-count').textContent = tasks.length - completed;
    $('#completed-count').textContent = completed;
    $('#heading-count').textContent = tasks.length;
    $('#filter-all-count').textContent = tasks.length;
    $('#clear-button').disabled = tasks.length === 0;
    document.querySelectorAll('.filter').forEach(button => {
      const active = button.dataset.filter === filter;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    const visible = tasks.filter(task => filter === 'all' || (filter === 'completed' ? task.completed : !task.completed));
    list.replaceChildren();
    visible.forEach(task => {
      const item = document.createElement('li');
      item.className = 'task-item' + (task.completed ? ' completed' : '');
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox'; checkbox.className = 'task-check'; checkbox.checked = task.completed;
      checkbox.setAttribute('aria-label', (task.completed ? 'Вернуть в активные: ' : 'Отметить выполненной: ') + task.text);
      checkbox.addEventListener('change', () => {
        task.completed = checkbox.checked;
        if (save()) notify(task.completed ? 'Задача выполнена!' : 'Задача снова активна');
        render();
      });
      const text = document.createElement('span');
      text.className = 'task-text'; text.textContent = task.text;
      const actions = document.createElement('div'); actions.className = 'task-actions';
      const edit = document.createElement('button'); edit.type = 'button'; edit.className = 'task-action'; edit.innerHTML = icon('edit'); edit.setAttribute('aria-label', 'Редактировать: ' + task.text); edit.title = 'Редактировать';
      edit.addEventListener('click', () => startEditing(item, task, text, actions));
      const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'task-action delete'; remove.innerHTML = icon('delete'); remove.setAttribute('aria-label', 'Удалить: ' + task.text); remove.title = 'Удалить';
      remove.addEventListener('click', () => { tasks = tasks.filter(entry => entry.id !== task.id); if (save()) notify('Задача удалена'); render(); });
      actions.append(edit, remove); item.append(checkbox, text, actions); list.append(item);
    });
    empty.hidden = visible.length > 0;
    if (!visible.length) {
      $('#empty-title').textContent = tasks.length === 0 ? 'Здесь пока пусто' : filter === 'active' ? 'Активных задач нет' : 'Выполненных задач пока нет';
      $('#empty-description').innerHTML = tasks.length === 0 ? 'Самое время добавить первую задачу<br>и начать двигаться к цели.' : filter === 'active' ? 'Все задачи выполнены. Отличная работа!' : 'Отмечай выполненные задачи,<br>и они появятся здесь.';
    }
  }
  function startEditing(item, task, text, actions) {
    const form = document.createElement('form'); form.className = 'edit-form';
    const field = document.createElement('input'); field.className = 'edit-input'; field.value = task.text; field.maxLength = 200; field.setAttribute('aria-label', 'Текст задачи');
    const submit = document.createElement('button'); submit.type = 'submit'; submit.className = 'edit-save'; submit.textContent = 'Сохранить';
    const cancel = document.createElement('button'); cancel.type = 'button'; cancel.className = 'edit-cancel'; cancel.textContent = 'Отмена';
    cancel.addEventListener('click', render);
    field.addEventListener('keydown', event => { if (event.key === 'Escape') render(); });
    form.addEventListener('submit', event => {
      event.preventDefault();
      const value = field.value.trim();
      if (!value) { field.setCustomValidity('Введите текст задачи'); field.reportValidity(); field.addEventListener('input', () => field.setCustomValidity(''), { once: true }); return; }
      if (value !== task.text) { task.text = value; if (save()) notify('Задача обновлена'); }
      render();
    });
    form.append(field, submit, cancel); text.replaceWith(form); actions.remove(); field.focus(); field.select();
  }
  $('#add-form').addEventListener('submit', event => {
    event.preventDefault();
    const value = input.value.trim();
    if (!value) { error.textContent = 'Напиши, что нужно сделать'; input.setAttribute('aria-invalid', 'true'); input.focus(); return; }
    error.textContent = ''; input.removeAttribute('aria-invalid');
    tasks.unshift({ id: (globalThis.crypto && crypto.randomUUID) ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2), text: value, completed: false });
    input.value = ''; filter = 'all';
    if (save()) notify('Задача добавлена');
    render(); input.focus();
  });
  input.addEventListener('input', () => { if (input.value.trim()) { error.textContent = ''; input.removeAttribute('aria-invalid'); } });
  document.querySelectorAll('.filter').forEach(button => button.addEventListener('click', () => { filter = button.dataset.filter; render(); }));
  $('#clear-button').addEventListener('click', () => { dialog.returnValue = ''; dialog.showModal(); });
  dialog.addEventListener('close', () => { if (dialog.returnValue === 'confirm') { tasks = []; if (save()) notify('Список очищен'); render(); } });
  render();
})();
