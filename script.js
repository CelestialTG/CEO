(() => {
  'use strict';
  const TASKS_KEY = 'taskflow.tasks.v1';
  const THEME_KEY = 'taskflow.theme.v1';
  const categories = { personal: 'Личное', work: 'Работа', study: 'Учёба', other: 'Другое' };
  const priorities = { high: 'Высокий приоритет', normal: 'Обычный приоритет', low: 'Низкий приоритет' };
  const $ = selector => document.querySelector(selector);
  const input = $('#task-input');
  const error = $('#input-error');
  const list = $('#task-list');
  const empty = $('#empty-state');
  const dialog = $('#clear-dialog');
  const editDialog = $('#edit-dialog');
  let filter = 'all';
  let toastTimer;
  let tasks = [];
  let editingId = null;
  let confirmAction = null;

  function validDate(value) {
    if (value === '') return true;
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    return year >= 1000 && date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
  }
  function normalizeTask(task) {
    if (!task || typeof task.id !== 'string' || !task.id || typeof task.text !== 'string' || !task.text.trim() || task.text.length > 200 || typeof task.completed !== 'boolean') return null;
    if (task.due !== undefined && !validDate(task.due)) return null;
    if (task.priority !== undefined && !Object.hasOwn(priorities, task.priority)) return null;
    if (task.category !== undefined && !Object.hasOwn(categories, task.category)) return null;
    return { id: task.id, text: task.text.trim(), completed: task.completed, due: task.due || '', priority: task.priority || 'normal', category: task.category || 'personal' };
  }
  try {
    const stored = JSON.parse(localStorage.getItem(TASKS_KEY) || '[]');
    if (Array.isArray(stored)) tasks = stored.map(normalizeTask).filter(Boolean);
    if (localStorage.getItem(THEME_KEY) === 'dark') document.body.classList.add('dark');
  } catch (_) { /* The app remains usable if browser storage is unavailable. */ }

  function save() {
    try { localStorage.setItem(TASKS_KEY, JSON.stringify(tasks)); return true; }
    catch (_) { notify('Не удалось сохранить задачи в браузере'); return false; }
  }
  function notify(message) {
    const toast = $('#toast');
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 3000);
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

  function todayString() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }
  function formatDate(value) {
    const [year, month, day] = value.split('-').map(Number);
    return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short', ...(year !== new Date().getFullYear() ? { year: 'numeric' } : {}) }).format(new Date(year, month - 1, day));
  }
  function icon(type) {
    if (type === 'edit') return '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m4.5 19.5 3.9-.8L19 8.1a2.1 2.1 0 0 0-3-3L5.4 15.7l-.9 3.8ZM13.9 7.2l3 3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    return '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 7h14M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7m-8 0 .7 12a1.5 1.5 0 0 0 1.5 1.4h5.6a1.5 1.5 0 0 0 1.5-1.4L17 7M10 10.5v6m4-6v6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }
  function tag(text, className = '') {
    const element = document.createElement('span');
    element.className = `task-tag ${className}`;
    element.textContent = text;
    return element;
  }
  function render() {
    const completed = tasks.filter(task => task.completed).length;
    $('#total-count').textContent = tasks.length;
    $('#active-count').textContent = tasks.length - completed;
    $('#completed-count').textContent = completed;
    $('#heading-count').textContent = tasks.length;
    $('#filter-all-count').textContent = tasks.length;
    $('#clear-button').disabled = tasks.length === 0;
    $('#clear-completed').disabled = completed === 0;
    const percent = tasks.length ? Math.round(completed / tasks.length * 100) : 0;
    $('#progress-percent').textContent = `${percent}%`;
    $('#progress-bar').style.width = `${percent}%`;
    $('.progress-track').setAttribute('aria-valuenow', String(percent));
    $('#progress-text').textContent = !tasks.length ? 'Начни с первого шага' : percent === 100 ? 'Все задачи выполнены!' : 'Ты на верном пути';
    $('#progress-caption').textContent = tasks.length ? `Выполнено: ${completed} из ${tasks.length}` : 'Каждая задача приближает к цели';
    document.querySelectorAll('.filter').forEach(button => {
      const active = button.dataset.filter === filter;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    const query = $('#search-input').value.trim().toLocaleLowerCase('ru');
    const categoryFilter = $('#category-filter').value;
    const visible = tasks.filter(task => (filter === 'all' || (filter === 'completed' ? task.completed : !task.completed)) && (categoryFilter === 'all' || task.category === categoryFilter) && task.text.toLocaleLowerCase('ru').includes(query));
    const sort = $('#sort-select').value;
    const priorityOrder = { high: 0, normal: 1, low: 2 };
    if (sort === 'due') visible.sort((a, b) => (a.due || '9999-99-99').localeCompare(b.due || '9999-99-99'));
    if (sort === 'priority') visible.sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);
    if (sort === 'name') visible.sort((a, b) => a.text.localeCompare(b.text, 'ru'));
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
      const content = document.createElement('div'); content.className = 'task-content';
      const text = document.createElement('div'); text.className = 'task-text'; text.textContent = task.text;
      const meta = document.createElement('div'); meta.className = 'task-meta';
      meta.append(tag(categories[task.category]));
      if (task.priority !== 'normal') meta.append(tag(priorities[task.priority], task.priority));
      if (task.due) {
        const today = todayString();
        const state = !task.completed && task.due < today ? 'overdue' : !task.completed && task.due === today ? 'due-today' : '';
        const prefix = state === 'overdue' ? 'Просрочено · ' : state === 'due-today' ? 'Сегодня · ' : 'До ';
        meta.append(tag(prefix + formatDate(task.due), state));
      }
      content.append(text, meta);
      const actions = document.createElement('div'); actions.className = 'task-actions';
      const edit = document.createElement('button'); edit.type = 'button'; edit.className = 'task-action'; edit.innerHTML = icon('edit'); edit.setAttribute('aria-label', 'Редактировать: ' + task.text); edit.title = 'Редактировать';
      edit.addEventListener('click', () => startEditing(task));
      const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'task-action delete'; remove.innerHTML = icon('delete'); remove.setAttribute('aria-label', 'Удалить: ' + task.text); remove.title = 'Удалить';
      remove.addEventListener('click', () => { tasks = tasks.filter(entry => entry.id !== task.id); if (save()) notify('Задача удалена'); render(); });
      actions.append(edit, remove); item.append(checkbox, content, actions); list.append(item);
    });
    empty.hidden = visible.length > 0;
    if (!visible.length) {
      $('#empty-title').textContent = (query || categoryFilter !== 'all') ? 'Ничего не найдено' : tasks.length === 0 ? 'Здесь пока пусто' : filter === 'active' ? 'Активных задач нет' : 'Выполненных задач пока нет';
      $('#empty-description').textContent = (query || categoryFilter !== 'all') ? 'Попробуй изменить поиск или категорию.' : tasks.length === 0 ? 'Самое время добавить первую задачу и начать двигаться к цели.' : filter === 'active' ? 'Все задачи выполнены. Отличная работа!' : 'Отмечай выполненные задачи, и они появятся здесь.';
    }
  }
  function startEditing(task) {
    editingId = task.id;
    $('#edit-text').value = task.text;
    $('#edit-date').value = task.due;
    $('#edit-priority').value = task.priority;
    $('#edit-category').value = task.category;
    $('#edit-error').textContent = '';
    editDialog.showModal();
    $('#edit-text').focus();
  }
  $('#edit-close').addEventListener('click', () => editDialog.close());
  $('#edit-cancel').addEventListener('click', () => editDialog.close());
  $('#edit-form').addEventListener('submit', event => {
    event.preventDefault();
    const task = tasks.find(entry => entry.id === editingId);
    const value = $('#edit-text').value.trim();
    if (!value) { $('#edit-error').textContent = 'Напиши, что нужно сделать'; $('#edit-text').focus(); return; }
    if (!task) { editDialog.close(); return; }
    task.text = value; task.due = $('#edit-date').value; task.priority = $('#edit-priority').value; task.category = $('#edit-category').value;
    editDialog.close(); if (save()) notify('Задача обновлена'); render();
  });
  $('#add-form').addEventListener('submit', event => {
    event.preventDefault();
    const value = input.value.trim();
    if (!value) { error.textContent = 'Напиши, что нужно сделать'; input.setAttribute('aria-invalid', 'true'); input.focus(); return; }
    error.textContent = ''; input.removeAttribute('aria-invalid');
    tasks.unshift({ id: (globalThis.crypto && crypto.randomUUID) ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2), text: value, completed: false, due: $('#new-date').value, priority: $('#new-priority').value, category: $('#new-category').value });
    input.value = ''; $('#new-date').value = ''; $('#new-priority').value = 'normal'; $('#new-category').value = 'personal'; $('#search-input').value = ''; $('#category-filter').value = 'all'; filter = 'all';
    if (save()) notify('Задача добавлена');
    render(); input.focus();
  });
  input.addEventListener('input', () => { if (input.value.trim()) { error.textContent = ''; input.removeAttribute('aria-invalid'); } });
  document.querySelectorAll('.filter').forEach(button => button.addEventListener('click', () => { filter = button.dataset.filter; render(); }));
  $('#search-input').addEventListener('input', render);
  $('#sort-select').addEventListener('change', render);
  $('#category-filter').addEventListener('change', render);
  function confirm(title, description, action) {
    $('#clear-title').textContent = title;
    $('#clear-description').textContent = description;
    $('.danger-button').textContent = title.startsWith('Импорт') ? 'Заменить' : 'Удалить';
    confirmAction = action; dialog.returnValue = ''; dialog.showModal();
  }
  $('#clear-button').addEventListener('click', () => confirm('Очистить список?', 'Все задачи будут удалены. Отменить это действие не получится.', () => { tasks = []; if (save()) notify('Список очищен'); render(); }));
  $('#clear-completed').addEventListener('click', () => confirm('Убрать выполненные?', 'Выполненные задачи будут удалены. Активные останутся на месте.', () => { tasks = tasks.filter(task => !task.completed); if (save()) notify('Выполненные задачи удалены'); render(); }));
  dialog.addEventListener('close', () => { const action = confirmAction; confirmAction = null; if (dialog.returnValue === 'confirm' && action) action(); });
  $('#export-button').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify({ version: 1, tasks }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a'); link.href = url; link.download = 'taskflow-backup.json'; document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000); notify('Резервная копия скачивается');
  });
  $('#import-button').addEventListener('click', () => $('#import-file').click());
  $('#import-file').addEventListener('change', async event => {
    const file = event.target.files[0]; event.target.value = '';
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { notify('Файл слишком большой: максимум 2 МБ'); return; }
    try {
      const data = JSON.parse(await file.text());
      if (!data || data.version !== 1 || !Array.isArray(data.tasks)) throw new Error('invalid');
      const imported = data.tasks.map(normalizeTask);
      if (imported.some(task => !task) || new Set(imported.map(task => task.id)).size !== imported.length) throw new Error('invalid');
      confirm('Импортировать задачи?', 'Текущий список будет заменён задачами из файла. Сначала можно сохранить его через «Экспорт».', () => { tasks = imported; filter = 'all'; $('#search-input').value = ''; $('#category-filter').value = 'all'; if (save()) notify('Задачи импортированы'); render(); });
    } catch (_) { notify('Не удалось прочитать файл TaskFlow'); }
  });
  render();
})();
