/* app.js
   CRUD completo para TaskFlow usando localStorage
   Inclua este arquivo em todas as páginas (index/add/edit/list).
*/

/* ---------- Configurações ---------- */
const STORAGE_KEY = 'taskflow_tasks_v1';

/* ---------- Utilitários ---------- */
function getTasks() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        return raw ? JSON.parse(raw) : [];
    } catch (e) {
        console.error('Erro ao ler localStorage', e);
        return [];
    }
}

function saveTasks(tasks) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch (e) {
        console.error('Erro ao salvar localStorage', e);
    }
}

function generateId() {
    return 't_' + Date.now().toString(36) + '_' + Math.floor(Math.random() * 10000).toString(36);
}

function findTaskIndexById(id) {
    const tasks = getTasks();
    return tasks.findIndex(t => t.id === id);
}

function findTaskById(id) {
    const tasks = getTasks();
    return tasks.find(t => t.id === id) || null;
}

/* ---------- Feedback com Bootstrap Toast ---------- */
function showToast(message, type = 'primary') {
    // cria container se não existir
    let container = document.getElementById('taskflow-toast-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'taskflow-toast-container';
        container.style.position = 'fixed';
        container.style.right = '20px';
        container.style.bottom = '20px';
        container.style.zIndex = 1080;
        document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = 'toast align-items-center text-bg-' + (type === 'error' ? 'danger' : type) + ' border-0';
    toast.role = 'alert';
    toast.ariaLive = 'assertive';
    toast.ariaAtomic = 'true';
    toast.style.minWidth = '220px';

    toast.innerHTML = `
    <div class="d-flex">
      <div class="toast-body">${message}</div>
      <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button>
    </div>
  `;

    container.appendChild(toast);
    const bsToast = new bootstrap.Toast(toast, { delay: 3000 });
    bsToast.show();
    toast.addEventListener('hidden.bs.toast', () => toast.remove());
}

/* ---------- Validação ---------- */
function validatePayload(payload) {
    const errors = [];
    if (!payload.title || payload.title.trim().length < 2) {
        errors.push('Título deve ter ao menos 2 caracteres.');
    }
    if (payload.due && !/^\d{4}-\d{2}-\d{2}$/.test(payload.due)) {
        errors.push('Data de conclusão inválida.');
    }
    if (!['low', 'medium', 'high'].includes(payload.priority)) {
        errors.push('Prioridade inválida.');
    }
    return errors;
}

/* ---------- CRUD: Create ---------- */
function createTask(payload) {
    const tasks = getTasks();
    tasks.unshift(payload);
    saveTasks(tasks);
}

/* ---------- CRUD: Read (com filtros/pesquisa/ordenação) ---------- */
function queryTasks({ status = '', priority = '', q = '', sort = 'createdDesc' } = {}) {
    let tasks = getTasks();

    // filtro por status
    if (status) {
        if (status === 'pending') tasks = tasks.filter(t => t.status === 'pending');
        if (status === 'inprogress') tasks = tasks.filter(t => t.status === 'inprogress');
        if (status === 'done') tasks = tasks.filter(t => t.status === 'done');
    }

    // filtro por prioridade
    if (priority) {
        tasks = tasks.filter(t => t.priority === priority);
    }

    // pesquisa simples em título e descrição
    if (q && q.trim()) {
        const term = q.trim().toLowerCase();
        tasks = tasks.filter(t => (t.title || '').toLowerCase().includes(term) || (t.description || '').toLowerCase().includes(term));
    }

    // ordenação
    switch (sort) {
        case 'dueAsc':
            tasks.sort((a, b) => (a.due || '').localeCompare(b.due || ''));
            break;
        case 'dueDesc':
            tasks.sort((a, b) => (b.due || '').localeCompare(a.due || ''));
            break;
        case 'priorityHigh':
            const map = { high: 3, medium: 2, low: 1 };
            tasks.sort((a, b) => (map[b.priority] - map[a.priority]));
            break;
        case 'createdAsc':
            tasks.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
            break;
        case 'createdDesc':
        default:
            tasks.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
            break;
    }

    return tasks;
}

/* ---------- CRUD: Update ---------- */
function updateTask(id, patch) {
    const tasks = getTasks();
    const idx = tasks.findIndex(t => t.id === id);
    if (idx === -1) return false;
    tasks[idx] = { ...tasks[idx], ...patch, updatedAt: new Date().toISOString() };
    saveTasks(tasks);
    return true;
}

/* ---------- CRUD: Delete ---------- */
function deleteTask(id) {
    const tasks = getTasks();
    const idx = tasks.findIndex(t => t.id === id);
    if (idx === -1) return false;
    tasks.splice(idx, 1);
    saveTasks(tasks);
    return true;
}

/* ---------- Helpers de UI para listagem ---------- */
function createTaskElement(task) {
    const wrapper = document.createElement('div');
    wrapper.className = 'list-group-item task-item mb-3 p-3 card-surface';
    wrapper.dataset.id = task.id;

    const priorityBadge = {
        low: '<span class="badge badge-priority-low mb-2">Baixa</span>',
        medium: '<span class="badge badge-priority-medium mb-2">Média</span>',
        high: '<span class="badge badge-priority-high mb-2">Alta</span>'
    }[task.priority] || '<span class="badge badge-priority-low mb-2">Baixa</span>';

    const statusLabel = {
        pending: 'Pendente',
        inprogress: 'Em andamento',
        done: 'Concluída'
    }[task.status] || 'Pendente';

    wrapper.innerHTML = `
    <div class="d-flex justify-content-between align-items-start">
      <div>
        <h5 class="mb-1">${escapeHtml(task.title)}</h5>
        <div class="muted small">Prazo: ${task.due || '—'} • ${escapeHtml(task.description || '')}</div>
        <div class="mt-2 small text-muted">Status: ${statusLabel}</div>
      </div>
      <div class="text-end">
        ${priorityBadge}
        <div class="mt-2">
          <a href="edit.html?id=${encodeURIComponent(task.id)}" class="btn btn-sm btn-outline-light me-1">Editar</a>
          <button class="btn btn-sm btn-outline-danger btn-delete">Excluir</button>
        </div>
      </div>
    </div>
  `;

    // evento excluir
    const btnDelete = wrapper.querySelector('.btn-delete');
    btnDelete.addEventListener('click', () => {
        if (!confirm('Excluir esta tarefa?')) return;
        const ok = deleteTask(task.id);
        if (ok) {
            wrapper.remove();
            showToast('Tarefa excluída', 'primary');
            // atualiza contador se existir
            updateListCount();
        } else {
            showToast('Não foi possível excluir', 'error');
        }
    });

    return wrapper;
}

function escapeHtml(str = '') {
    return String(str)
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#039;');
}

/* ---------- Render da página de lista ---------- */
function renderListPage() {
    const container = document.querySelector('.list-group');
    const countEl = document.querySelector('.muted.small') || document.querySelector('.muted');
    if (!container) return;

    // lê filtros da UI
    const statusSelect = document.querySelector('select.form-select[name="filter-status"]') || document.querySelectorAll('.search')[0];
    const prioritySelect = document.querySelector('select.form-select[name="filter-priority"]') || document.querySelectorAll('.search')[1];
    const searchInput = document.querySelector('input[type="search"]') || document.querySelectorAll('.search')[2];
    const sortSelect = document.querySelector('select[name="sort"]');

    const status = statusSelect ? statusSelect.value : '';
    const priority = prioritySelect ? prioritySelect.value : '';
    const q = searchInput ? searchInput.value : '';
    const sort = sortSelect ? sortSelect.value : 'createdDesc';

    const tasks = queryTasks({ status, priority, q, sort });

    // limpa e renderiza
    container.innerHTML = '';
    if (tasks.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'text-center muted py-4';
        empty.textContent = 'Nenhuma tarefa encontrada';
        container.appendChild(empty);
    } else {
        tasks.forEach(t => container.appendChild(createTaskElement(t)));
    }

    // atualiza contador
    if (countEl) {
        countEl.textContent = `${tasks.length} tarefa${tasks.length !== 1 ? 's' : ''} encontrada${tasks.length !== 1 ? 's' : ''}`;
    }
}

function updateListCount() {
    const countEl = document.querySelector('.muted.small') || document.querySelector('.muted');
    if (!countEl) return;
    const tasks = getTasks();
    countEl.textContent = `${tasks.length} tarefa${tasks.length !== 1 ? 's' : ''} encontrada${tasks.length !== 1 ? 's' : ''}`;
}

/* ---------- Integração com formulários ---------- */
function initAddForm() {
    const form = document.querySelector('form');
    if (!form) return;

    // se botão for type="button", tratamos clique
    const submitBtn = form.querySelector('button[type="submit"], .btn-primary');
    function submitHandler(e) {
        e.preventDefault();
        const payload = {
            id: generateId(),
            title: (form.querySelector('#title')?.value || '').trim(),
            description: (form.querySelector('#desc')?.value || '').trim(),
            due: form.querySelector('#due')?.value || '',
            priority: form.querySelector('#priority')?.value || 'medium',
            status: 'pending',
            createdAt: new Date().toISOString()
        };

        const errors = validatePayload(payload);
        if (errors.length) {
            showToast(errors.join(' '), 'error');
            return;
        }

        createTask(payload);
        showToast('Tarefa criada com sucesso!', 'primary');
        form.reset();

        // opcional: redireciona para lista após 700ms
        setTimeout(() => {
            if (location.pathname.endsWith('add.html')) location.href = 'list.html';
        }, 700);
    }

    if (submitBtn) {
        submitBtn.addEventListener('click', submitHandler);
    } else {
        form.addEventListener('submit', submitHandler);
    }
}

function initEditForm() {
    const form = document.querySelector('form');
    if (!form) return;

    // obtém id da query string
    const params = new URLSearchParams(location.search);
    const id = params.get('id');
    if (!id) {
        showToast('ID da tarefa não fornecido', 'error');
        return;
    }

    const task = findTaskById(id);
    if (!task) {
        showToast('Tarefa não encontrada', 'error');
        return;
    }

    // popula campos (ajuste ids conforme seu HTML)
    const titleEl = form.querySelector('input[type="text"], #title') || form.querySelector('input');
    const dueEl = form.querySelector('input[type="date"], #due');
    const descEl = form.querySelector('textarea, #desc');
    const statusEl = form.querySelector('select') || form.querySelector('#status');
    const priorityEl = form.querySelector('#priority') || form.querySelector('select[name="priority"]');

    if (titleEl) titleEl.value = task.title || '';
    if (dueEl) dueEl.value = task.due || '';
    if (descEl) descEl.value = task.description || '';
    if (statusEl) statusEl.value = task.status || 'pending';
    if (priorityEl) priorityEl.value = task.priority || 'medium';

    // salvar alterações
    const saveBtn = form.querySelector('button[type="submit"], .btn-primary');
    function saveHandler(e) {
        e.preventDefault();
        const patch = {
            title: (titleEl?.value || '').trim(),
            description: (descEl?.value || '').trim(),
            due: dueEl?.value || '',
            priority: priorityEl?.value || 'medium',
            status: statusEl?.value || 'pending'
        };

        const errors = validatePayload({ ...task, ...patch });
        if (errors.length) {
            showToast(errors.join(' '), 'error');
            return;
        }

        const ok = updateTask(id, patch);
        if (ok) {
            showToast('Tarefa atualizada', 'primary');
            setTimeout(() => {
                location.href = 'list.html';
            }, 600);
        } else {
            showToast('Erro ao atualizar', 'error');
        }
    }

    if (saveBtn) {
        saveBtn.addEventListener('click', saveHandler);
    } else {
        form.addEventListener('submit', saveHandler);
    }
}

/* ---------- Inicialização da página de lista: eventos de filtro e pesquisa ---------- */
function initListPage() {
    // tenta mapear selects/inputs conforme seu HTML
    const selects = document.querySelectorAll('.search');
    const statusSelect = document.querySelector('select.form-select[name="filter-status"]') || selects[0];
    const prioritySelect = document.querySelector('select.form-select[name="filter-priority"]') || selects[1];
    const searchInput = document.querySelector('input[type="search"]') || selects[2];
    const applyBtn = document.querySelector('.btn.btn-primary');

    // cria um select de ordenação se não existir
    let sortSelect = document.querySelector('select[name="sort"]');
    if (!sortSelect) {
        sortSelect = document.createElement('select');
        sortSelect.name = 'sort';
        sortSelect.className = 'form-select mt-2';
        sortSelect.innerHTML = `
      <option value="createdDesc">Mais recentes</option>
      <option value="createdAsc">Mais antigos</option>
      <option value="dueAsc">Prazo crescente</option>
      <option value="dueDesc">Prazo decrescente</option>
      <option value="priorityHigh">Prioridade alta</option>
    `;
        // insere antes do botão aplicar se existir
        if (applyBtn && applyBtn.parentElement) applyBtn.parentElement.insertBefore(sortSelect, applyBtn);
    }

    function applyFilters() {
        renderListPage();
    }

    if (applyBtn) applyBtn.addEventListener('click', applyFilters);
    if (statusSelect) statusSelect.addEventListener('change', applyFilters);
    if (prioritySelect) prioritySelect.addEventListener('change', applyFilters);
    if (searchInput) searchInput.addEventListener('input', () => {
        // debounce simples
        clearTimeout(searchInput._deb);
        searchInput._deb = setTimeout(() => renderListPage(), 250);
    });
    if (sortSelect) sortSelect.addEventListener('change', applyFilters);

    // render inicial
    renderListPage();
}

/* ---------- Inicialização geral ---------- */
function initApp() {
    const path = location.pathname.split('/').pop();

    // index.html não precisa de lógica extra
    if (path === '' || path === 'index.html') {
        // nada específico por enquanto
        return;
    }

    if (path === 'add.html') {
        initAddForm();
        return;
    }

    if (path === 'edit.html') {
        initEditForm();
        return;
    }

    if (path === 'list.html') {
        initListPage();
        return;
    }

    // fallback: se houver formulário de add em outra página
    const form = document.querySelector('form');
    if (form) {
        // decide se é add ou edit por presença de id na query
        const params = new URLSearchParams(location.search);
        if (params.get('id')) initEditForm();
        else initAddForm();
    }
}

/* ---------- Inicializa quando DOM pronto ---------- */
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
} else {
    initApp();
}
