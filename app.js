/* ============================================================
   PROJECT DASHBOARD — Application Logic
   Data layer, filtering, views, modal, inline editing
   ============================================================ */

// ============================================================
// CONFIG
// ============================================================
const CONFIG = {
  SPREADSHEET_ID: '1Ib2QG_hSqxdW5uY_IMO_TJw2rL8u-3dSrZa3eNzW7Do',
  // Set this after deploying Code.gs as a web app (needed for add/update)
  APPS_SCRIPT_URL: '',
  TABS: ['Projects', 'PD', 'Complete'],
};

/**
 * Column mappings for each tab (0-indexed for CSV parsing).
 * Maps our normalized field names to column indices in the CSV export.
 */
const COLUMN_MAP = {
  Projects: { priority: 0, task: 1, type: 2, status: 3, documents: 4, lead: 5, notes: 6 },
  PD:       { task: 0, type: 1, status: 2, lead: 3, notes: 4 },
  Complete: { task: 0, type: 1, status: 2, documents: 3, lead: 4, notes: 5 },
};

// ============================================================
// STATE
// ============================================================
const state = {
  allData: [],
  filteredData: [],
  currentView: 'table',
  filters: {
    tab: 'Projects',
    type: 'All',
    status: 'All',
    lead: 'All',
    priority: false,
    search: '',
  },
  sort: { column: null, direction: 'asc' },
  editingCell: null,
  isLoading: true,
};

// ============================================================
// ICONS (Lucide SVG)
// ============================================================
const ICONS = {
  check: `<svg class="lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`,
  checkCircle: `<svg class="lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>`,
  alertCircle: `<svg class="lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>`,
  info: `<svg class="lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>`,
  zap: `<svg class="lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>`,
  fileText: `<svg class="lucide icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><line x1="10" y1="9" x2="8" y2="9"></line></svg>`,
  user: `<svg class="lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>`,
  folder: `<svg class="lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"></path></svg>`,
  bookOpen: `<svg class="lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"></path><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"></path></svg>`,
  layers: `<svg class="lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"></polygon><polyline points="2 17 12 22 22 17"></polyline><polyline points="2 12 12 17 22 12"></polyline></svg>`,
  externalLink: `<svg class="lucide icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>`,
  clipboard: `<svg class="lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path><rect x="8" y="2" width="8" height="4" rx="1" ry="1"></rect></svg>`,
  clock: `<svg class="lucide icon-xs" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>`,
};

// ============================================================
// STATUS HELPERS
// ============================================================
function getStatusClass(status) {
  if (!status) return 'default';
  const s = status.toLowerCase().trim();
  if (s === 'in progress') return 'in-progress';
  if (s === 'need to start') return 'need-to-start';
  if (s === 'on hold') return 'on-hold';
  if (s === 'complete') return 'complete';
  if (s === 'scheduled') return 'scheduled';
  if (s === 'monthly') return 'monthly';
  return 'default';
}

function getStatusIcon(status) {
  const s = (status || '').toLowerCase().trim();
  if (s === 'complete') return ICONS.checkCircle;
  if (s === 'on hold') return ICONS.alertCircle;
  return ICONS.clock;
}


// ============================================================
// DATA FETCHING — Google Sheets JSONP (Visualization API)
// ============================================================
function fetchTabData(tabName) {
  return new Promise((resolve, reject) => {
    const callbackName = `gvizCallback_${tabName.replace(/\s+/g, '')}_${Date.now()}_${Math.floor(Math.random()*1000)}`;
    const script = document.createElement('script');
    const timeout = setTimeout(() => {
      cleanup();
      reject(new Error(`Request timed out for tab: ${tabName}`));
    }, 15000);

    function cleanup() {
      clearTimeout(timeout);
      delete window[callbackName];
      if (script.parentNode) script.parentNode.removeChild(script);
    }

    window[callbackName] = function(data) {
      cleanup();
      resolve(data);
    };

    // Use tqx=responseHandler:callbackName to get JSONP without CORS issues
    const url = `https://docs.google.com/spreadsheets/d/${CONFIG.SPREADSHEET_ID}/gviz/tq?tqx=out:json;responseHandler:${callbackName}&sheet=${encodeURIComponent(tabName)}&headers=1`;
    script.src = url;
    script.onerror = () => {
      cleanup();
      reject(new Error(`Failed to load script for tab: ${tabName}`));
    };
    document.head.appendChild(script);
  });
}

async function fetchAllData() {
  const allItems = [];

  for (const tabName of CONFIG.TABS) {
    try {
      const data = await fetchTabData(tabName);
      if (!data || !data.table || !data.table.rows) continue;

      const rows = data.table.rows;
      const colMap = COLUMN_MAP[tabName];

      for (let i = 0; i < rows.length; i++) {
        const r = rows[i].c;
        if (!r) continue;

        const getVal = (colIdx) => {
          if (colIdx === undefined || !r[colIdx]) return '';
          return (r[colIdx].v !== null ? r[colIdx].v : '').toString().trim();
        };

        const taskValue = getVal(colMap.task);
        if (!taskValue || taskValue.toLowerCase() === 'project or task') continue; // skip empty and headers

        const item = {
          tab: tabName,
          rowIndex: i + 2, // approx sheet row (accounting for 1 header row)
          task: taskValue,
          type: getVal(colMap.type),
          status: getVal(colMap.status),
          documents: getVal(colMap.documents),
          lead: getVal(colMap.lead),
          notes: getVal(colMap.notes),
          priority: false,
        };

        if (colMap.priority !== undefined) {
          const priVal = getVal(colMap.priority).toUpperCase();
          item.priority = (priVal === 'TRUE' || r[colMap.priority]?.v === true);
        }

        allItems.push(item);
      }
    } catch (err) {
      console.error(`Error fetching ${tabName}:`, err);
    }
  }

  return allItems;
}

// ============================================================
// APPS SCRIPT COMMUNICATION (for add/update — JSONP)
// ============================================================
let jsonpCounter = 0;

function sendData(action, payload) {
  if (!CONFIG.APPS_SCRIPT_URL) {
    return Promise.reject(new Error('Apps Script URL not configured. See DEPLOYMENT.md to enable add/edit features.'));
  }
  return new Promise((resolve, reject) => {
    const callbackName = `dashCb_${++jsonpCounter}_${Date.now()}`;
    const script = document.createElement('script');
    const timeout = setTimeout(() => { cleanup(); reject(new Error('Request timed out')); }, 15000);

    function cleanup() {
      clearTimeout(timeout);
      delete window[callbackName];
      if (script.parentNode) script.parentNode.removeChild(script);
    }

    window[callbackName] = function (response) {
      cleanup();
      if (response.error) reject(new Error(response.error));
      else resolve(response);
    };

    const params = new URLSearchParams({
      action,
      callback: callbackName,
      payload: JSON.stringify(payload),
    });

    script.src = `${CONFIG.APPS_SCRIPT_URL}?${params.toString()}`;
    script.onerror = () => { cleanup(); reject(new Error('Failed to send data')); };
    document.head.appendChild(script);
  });
}

// ============================================================
// FILTERING
// ============================================================
function applyFilters() {
  const { tab, type, status, lead, priority, search } = state.filters;
  const searchLower = search.toLowerCase().trim();

  state.filteredData = state.allData.filter(item => {
    if (tab !== 'All') {
      if (tab === 'Projects' && item.tab !== 'Projects') return false;
      if (tab === 'PD' && item.tab !== 'PD') return false;
      if (tab === 'Complete' && item.tab !== 'Complete') return false;
    }
    if (type !== 'All' && (item.type || '').toLowerCase() !== type.toLowerCase()) return false;
    if (status !== 'All' && (item.status || '').toLowerCase() !== status.toLowerCase()) return false;
    if (lead !== 'All' && (item.lead || '').toLowerCase() !== lead.toLowerCase()) return false;
    if (priority && !item.priority) return false;
    if (searchLower) {
      const haystack = [item.task, item.type, item.status, item.lead, item.notes, item.documents]
        .filter(Boolean).join(' ').toLowerCase();
      if (!haystack.includes(searchLower)) return false;
    }
    return true;
  });

  // Sort
  if (state.sort.column) {
    const col = state.sort.column;
    const dir = state.sort.direction === 'asc' ? 1 : -1;
    state.filteredData.sort((a, b) => {
      const valA = (a[col] || '').toString().toLowerCase();
      const valB = (b[col] || '').toString().toLowerCase();
      if (valA < valB) return -1 * dir;
      if (valA > valB) return 1 * dir;
      return 0;
    });
  }

  renderView();
  updateStats();
  updateResultsCount();
}

// ============================================================
// UNIQUE VALUES FOR FILTER DROPDOWNS
// ============================================================
function getUniqueValues(field) {
  const values = new Set();
  state.allData.forEach(item => {
    const val = item[field];
    if (val && val.trim()) values.add(val.trim());
  });
  return Array.from(values).sort();
}

function populateFilterDropdowns() {
  const typeSelect = document.getElementById('filter-type');
  const statusSelect = document.getElementById('filter-status');
  const leadSelect = document.getElementById('filter-lead');

  const types = getUniqueValues('type');
  typeSelect.innerHTML = '<option value="All">All Types</option>';
  types.forEach(t => { typeSelect.innerHTML += `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`; });

  const statuses = getUniqueValues('status');
  statusSelect.innerHTML = '<option value="All">All Statuses</option>';
  statuses.forEach(s => { statusSelect.innerHTML += `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`; });

  const leads = getUniqueValues('lead');
  leadSelect.innerHTML = '<option value="All">All Leads</option>';
  leads.forEach(l => { leadSelect.innerHTML += `<option value="${escapeHtml(l)}">${escapeHtml(l)}</option>`; });
}

// ============================================================
// STATS
// ============================================================
function updateStats() {
  const data = state.filteredData;
  document.getElementById('stat-total').textContent = data.length;
  document.getElementById('stat-in-progress').textContent = data.filter(d => (d.status || '').toLowerCase() === 'in progress').length;
  document.getElementById('stat-need-to-start').textContent = data.filter(d => (d.status || '').toLowerCase() === 'need to start').length;
  document.getElementById('stat-on-hold').textContent = data.filter(d => (d.status || '').toLowerCase() === 'on hold').length;
  document.getElementById('stat-complete').textContent = data.filter(d => (d.status || '').toLowerCase() === 'complete').length;
}

function updateResultsCount() {
  const el = document.getElementById('results-count');
  el.textContent = `${state.filteredData.length} item${state.filteredData.length !== 1 ? 's' : ''}`;
}

// ============================================================
// TABLE VIEW
// ============================================================
function renderTable() {
  const container = document.getElementById('content-area');
  if (state.filteredData.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">📋</div>
        <div class="empty-state-text">No items match your filters</div>
      </div>`;
    return;
  }

  const sortIcon = (col) => {
    if (state.sort.column !== col) return '<span class="sort-icon">↕</span>';
    return `<span class="sort-icon">${state.sort.direction === 'asc' ? '↑' : '↓'}</span>`;
  };
  const sortClass = (col) => state.sort.column === col ? 'sorted' : '';

  let html = `
    <div class="table-container">
      <table class="data-table" id="data-table">
        <thead>
          <tr>
            <th class="${sortClass('priority')}" data-sort="priority">⚡ ${sortIcon('priority')}</th>
            <th class="${sortClass('task')}" data-sort="task">Project / Task ${sortIcon('task')}</th>
            <th class="${sortClass('type')}" data-sort="type">Type ${sortIcon('type')}</th>
            <th class="${sortClass('status')}" data-sort="status">Status ${sortIcon('status')}</th>
            <th>Documents</th>
            <th class="${sortClass('lead')}" data-sort="lead">Lead ${sortIcon('lead')}</th>
            <th>Notes</th>
            <th class="${sortClass('tab')}" data-sort="tab">Tab ${sortIcon('tab')}</th>
          </tr>
        </thead>
        <tbody>`;

  state.filteredData.forEach((item, idx) => {
    const priorityClass = item.priority ? ' priority-row' : '';
    const priorityBadge = item.priority ? `<span class="priority-badge">${ICONS.zap} Priority</span>` : '';

    let docCell = '';
    if (item.documents && item.documents.trim()) {
      const docVal = item.documents.trim();
      if (docVal.startsWith('http')) {
        docCell = `<a href="${escapeHtml(docVal)}" class="doc-link" target="_blank" rel="noopener">${ICONS.externalLink} Open</a>`;
      } else {
        docCell = `<span title="${escapeHtml(docVal)}">${ICONS.fileText} ${escapeHtml(truncate(docVal, 30))}</span>`;
      }
    }

    const tabClass = (item.tab || '').toLowerCase().replace(/\s+/g, '-');

    html += `
      <tr class="${priorityClass}" data-row-idx="${idx}">
        <td>${priorityBadge}</td>
        <td class="task-name editable-cell" data-field="task" data-item-idx="${idx}">${escapeHtml(item.task || '')}</td>
        <td class="editable-cell" data-field="type" data-item-idx="${idx}">${item.type ? `<span class="type-badge">${escapeHtml(item.type)}</span>` : ''}</td>
        <td class="editable-cell" data-field="status" data-item-idx="${idx}"><span class="status-badge ${getStatusClass(item.status)}">${getStatusIcon(item.status)} ${escapeHtml(item.status || 'Not Set')}</span></td>
        <td>${docCell}</td>
        <td class="editable-cell" data-field="lead" data-item-idx="${idx}">${escapeHtml(item.lead || '')}</td>
        <td class="editable-cell" data-field="notes" data-item-idx="${idx}" title="${escapeHtml(item.notes || '')}">${escapeHtml(truncate(item.notes || '', 60))}</td>
        <td><span class="tab-badge ${tabClass}">${escapeHtml(item.tab || '')}</span></td>
      </tr>`;
  });

  html += '</tbody></table></div>';
  container.innerHTML = html;

  // Sort handlers
  document.querySelectorAll('.data-table th[data-sort]').forEach(th => {
    th.addEventListener('click', () => {
      const col = th.dataset.sort;
      if (state.sort.column === col) {
        state.sort.direction = state.sort.direction === 'asc' ? 'desc' : 'asc';
      } else {
        state.sort.column = col;
        state.sort.direction = 'asc';
      }
      applyFilters();
    });
  });

  // Inline edit handlers
  document.querySelectorAll('.editable-cell').forEach(cell => {
    cell.addEventListener('dblclick', startInlineEdit);
  });
}

// ============================================================
// KANBAN VIEW
// ============================================================
function renderKanban() {
  const container = document.getElementById('content-area');

  if (state.filteredData.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">📋</div>
        <div class="empty-state-text">No items match your filters</div>
      </div>`;
    return;
  }

  const groups = {};
  const statusOrder = ['Need to Start', 'In Progress', 'Scheduled', 'Monthly', 'On Hold', 'Complete', ''];
  statusOrder.forEach(s => { groups[s] = []; });

  state.filteredData.forEach(item => {
    const status = item.status || '';
    if (!groups[status]) groups[status] = [];
    groups[status].push(item);
  });

  let html = '<div class="kanban-board">';

  Object.keys(groups).forEach(status => {
    const items = groups[status];
    if (items.length === 0) return;

    const statusClass = getStatusClass(status);
    const label = status || 'Not Set';

    html += `
      <div class="kanban-column">
        <div class="kanban-column-header">
          <span class="kanban-column-title status-badge ${statusClass}">${escapeHtml(label)}</span>
          <span class="kanban-column-count">${items.length}</span>
        </div>
        <div class="kanban-cards">`;

    items.forEach(item => {
      const priorityClass = item.priority ? ' priority' : '';
      html += `
        <div class="kanban-card${priorityClass}">
          ${item.priority ? `<span class="priority-badge" style="margin-bottom:6px;">${ICONS.zap} Priority</span>` : ''}
          <div class="kanban-card-title">${escapeHtml(item.task || 'Untitled')}</div>
          <div class="kanban-card-meta">
            ${item.type ? `<span class="type-badge">${escapeHtml(item.type)}</span>` : ''}
            <span class="tab-badge ${(item.tab || '').toLowerCase()}">${escapeHtml(item.tab || '')}</span>
            ${item.lead ? `<span class="kanban-card-lead">${ICONS.user} ${escapeHtml(item.lead)}</span>` : ''}
          </div>
          ${item.notes ? `<div style="font-size:0.75rem;color:var(--text-muted);margin-top:8px;line-height:1.4;">${escapeHtml(truncate(item.notes, 80))}</div>` : ''}
          ${item.documents && item.documents.startsWith('http') ? `<a href="${escapeHtml(item.documents)}" class="doc-link" target="_blank" rel="noopener" style="font-size:0.75rem;margin-top:8px;">${ICONS.externalLink} Document</a>` : ''}
        </div>`;
    });

    html += '</div></div>';
  });

  html += '</div>';
  container.innerHTML = html;
}

// ============================================================
// VIEW ROUTER
// ============================================================
function renderView() {
  if (state.currentView === 'table') {
    renderTable();
  } else {
    renderKanban();
  }
}

// ============================================================
// INLINE EDITING
// ============================================================
function startInlineEdit(e) {
  if (!CONFIG.APPS_SCRIPT_URL) {
    showToast('info', 'Inline editing requires Apps Script deployment. See DEPLOYMENT.md');
    return;
  }
  const cell = e.currentTarget;
  const field = cell.dataset.field;
  const idx = parseInt(cell.dataset.itemIdx);
  const item = state.filteredData[idx];
  if (!item) return;

  const currentValue = item[field] || '';
  const originalContent = cell.innerHTML;

  let input;
  if (field === 'type' || field === 'status') {
    input = document.createElement('select');
    input.className = 'cell-input';
    
    let options = [];
    if (field === 'status') {
      const standardStatuses = ['Need to Start', 'In Progress', 'Scheduled', 'Monthly', 'On Hold', 'Complete'];
      const currentValuesInSheet = getUniqueValues(field);
      options = Array.from(new Set([...standardStatuses, ...currentValuesInSheet]));
    } else {
      options = getUniqueValues(field);
    }
    
    if (currentValue && !options.includes(currentValue)) options.push(currentValue);

    const defaultOption = document.createElement('option');
    defaultOption.value = '';
    defaultOption.textContent = '-- None --';
    input.appendChild(defaultOption);

    options.forEach(opt => {
      const option = document.createElement('option');
      option.value = opt;
      option.textContent = opt;
      if (opt === currentValue) option.selected = true;
      input.appendChild(option);
    });
  } else if (field === 'notes') {
    input = document.createElement('textarea');
    input.className = 'cell-input';
    input.value = currentValue;
    input.style.minHeight = '60px'; // Provide enough room
    input.style.resize = 'vertical';
    input.style.fontFamily = 'inherit';
  } else {
    input = document.createElement('input');
    input.type = 'text';
    input.className = 'cell-input';
    input.value = currentValue;
  }

  cell.innerHTML = '';
  cell.appendChild(input);
  input.focus();
  if (input.tagName !== 'SELECT') input.select();

  const finishEdit = async (save) => {
    if (state.editingCell !== cell) return;
    state.editingCell = null;
    const newValue = input.value.trim();

    if (!save || newValue === currentValue) {
      cell.innerHTML = originalContent;
      return;
    }

    cell.innerHTML = '<span style="color:var(--text-muted);font-style:italic;">Saving...</span>';

    try {
      await sendData('updateRow', {
        tab: item.tab,
        rowIndex: item.rowIndex,
        field: field,
        value: newValue,
      });
      item[field] = newValue;
      showToast('success', 'Updated successfully');
      await refreshData();
    } catch (err) {
      showToast('error', 'Failed to update: ' + err.message);
      cell.innerHTML = originalContent;
    }
  };

  state.editingCell = cell;

  input.addEventListener('blur', () => finishEdit(true));
  
  if (input.tagName === 'SELECT') {
    input.addEventListener('change', () => finishEdit(true));
  }
  
  input.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') {
      if (input.tagName === 'TEXTAREA') {
        if (ev.ctrlKey || ev.metaKey) {
          ev.preventDefault();
          input.blur();
        }
      } else {
        ev.preventDefault();
        input.blur();
      }
    }
    if (ev.key === 'Escape') { finishEdit(false); }
  });
}

// ============================================================
// MODAL
// ============================================================
function openModal(editItem = null) {
  if (!CONFIG.APPS_SCRIPT_URL) {
    showToast('info', 'Adding items requires Apps Script deployment. See DEPLOYMENT.md');
    return;
  }
  const overlay = document.getElementById('modal-overlay');
  const title = document.getElementById('modal-title');
  const form = document.getElementById('item-form');

  if (editItem) {
    title.textContent = 'Edit Item';
    form.elements['task'].value = editItem.task || '';
    form.elements['type'].value = editItem.type || '';
    form.elements['status'].value = editItem.status || '';
    form.elements['documents'].value = editItem.documents || '';
    form.elements['lead'].value = editItem.lead || '';
    form.elements['notes'].value = editItem.notes || '';
    form.elements['priority'].checked = editItem.priority || false;
    form.elements['tab'].value = editItem.tab || 'Projects';
    form.dataset.editTab = editItem.tab;
    form.dataset.editRow = editItem.rowIndex;
  } else {
    title.textContent = 'Add New Item';
    form.reset();
    form.elements['tab'].value = state.filters.tab !== 'All' ? state.filters.tab : 'Projects';
    delete form.dataset.editTab;
    delete form.dataset.editRow;
  }

  overlay.classList.add('active');
  setTimeout(() => form.elements['task'].focus(), 200);
}

function closeModal() {
  document.getElementById('modal-overlay').classList.remove('active');
}

async function handleFormSubmit(e) {
  e.preventDefault();
  const form = e.target;

  const taskValue = form.elements['task'].value.trim();
  if (!taskValue) {
    showToast('error', 'Project/Task name is required');
    form.elements['task'].focus();
    return;
  }

  const payload = {
    task: taskValue,
    type: form.elements['type'].value,
    status: form.elements['status'].value,
    documents: form.elements['documents'].value.trim(),
    lead: form.elements['lead'].value.trim(),
    notes: form.elements['notes'].value.trim(),
    priority: form.elements['priority'].checked,
    tab: form.elements['tab'].value,
  };

  const submitBtn = form.querySelector('.btn-primary');
  const originalText = submitBtn.innerHTML;
  submitBtn.innerHTML = '<span class="spinner" style="width:16px;height:16px;border-width:2px;"></span> Saving...';
  submitBtn.disabled = true;

  try {
    if (form.dataset.editTab && form.dataset.editRow) {
      await sendData('updateRow', {
        tab: form.dataset.editTab,
        rowIndex: parseInt(form.dataset.editRow),
        data: payload,
      });
      showToast('success', 'Item updated successfully');
    } else {
      await sendData('addRow', payload);
      showToast('success', 'Item added successfully');
    }
    closeModal();
    await refreshData();
  } catch (err) {
    showToast('error', 'Failed to save: ' + err.message);
  } finally {
    submitBtn.innerHTML = originalText;
    submitBtn.disabled = false;
  }
}

// ============================================================
// TOAST NOTIFICATIONS
// ============================================================
function showToast(type, message) {
  const container = document.getElementById('toast-container');
  const icons = { success: ICONS.checkCircle, error: ICONS.alertCircle, info: ICONS.info };

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `
    <span class="toast-icon">${icons[type] || ICONS.info}</span>
    <span>${escapeHtml(message)}</span>`;

  container.appendChild(toast);

  setTimeout(() => {
    toast.classList.add('removing');
    setTimeout(() => { if (toast.parentNode) toast.parentNode.removeChild(toast); }, 300);
  }, 3500);
}

// ============================================================
// REFRESH DATA
// ============================================================
async function refreshData() {
  try {
    state.allData = await fetchAllData();
    populateFilterDropdowns();
    applyFilters();
  } catch (err) {
    showToast('error', 'Failed to refresh: ' + err.message);
  }
}

// ============================================================
// INITIAL LOAD
// ============================================================
async function initApp() {
  initTheme();
  const contentArea = document.getElementById('content-area');
  contentArea.innerHTML = `
    <div class="loading-overlay">
      <div class="spinner"></div>
      <div class="loading-text">Loading dashboard data from Google Sheets...</div>
    </div>`;

  try {
    state.allData = await fetchAllData();
    state.isLoading = false;
    populateFilterDropdowns();
    applyFilters();
    showToast('success', `Loaded ${state.allData.length} items from Google Sheets`);
  } catch (err) {
    state.isLoading = false;
    contentArea.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">⚠️</div>
        <div class="empty-state-text">Failed to load data. Check your internet connection and try again.</div>
        <p style="color:var(--text-muted);font-size:0.8rem;margin-top:12px;">${escapeHtml(err.message)}</p>
        <button class="btn-primary" style="margin-top:16px;" onclick="initApp()">🔄 Retry</button>
      </div>`;
  }
}

// ============================================================
// THEME MANAGEMENT
// ============================================================
function initTheme() {
  const savedTheme = localStorage.getItem('theme');
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  
  if (savedTheme === 'light') {
    document.body.classList.add('light-mode');
  } else if (savedTheme === 'dark') {
    document.body.classList.remove('light-mode');
  } else if (!prefersDark) {
    // Default to system preference if no saved preference
    document.body.classList.add('light-mode');
  }
}

function toggleTheme() {
  const isLight = document.body.classList.toggle('light-mode');
  localStorage.setItem('theme', isLight ? 'light' : 'dark');
  showToast('info', `Switched to ${isLight ? 'Light' : 'Dark'} Mode`);
}

// ============================================================
// EVENT BINDINGS
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
  // Theme Toggle
  document.getElementById('btn-theme-toggle').addEventListener('click', toggleTheme);
  
  document.getElementById('filter-tab').addEventListener('change', (e) => {
    state.filters.tab = e.target.value;
    applyFilters();
  });
  document.getElementById('filter-type').addEventListener('change', (e) => {
    state.filters.type = e.target.value;
    applyFilters();
  });
  document.getElementById('filter-status').addEventListener('change', (e) => {
    state.filters.status = e.target.value;
    applyFilters();
  });
  document.getElementById('filter-lead').addEventListener('change', (e) => {
    state.filters.lead = e.target.value;
    applyFilters();
  });
  document.getElementById('filter-priority').addEventListener('change', (e) => {
    state.filters.priority = e.target.checked;
    applyFilters();
  });

  let searchTimer;
  document.getElementById('filter-search').addEventListener('input', (e) => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.filters.search = e.target.value;
      applyFilters();
    }, 250);
  });

  document.getElementById('view-table').addEventListener('click', () => {
    state.currentView = 'table';
    document.getElementById('view-table').classList.add('active');
    document.getElementById('view-kanban').classList.remove('active');
    renderView();
  });
  document.getElementById('view-kanban').addEventListener('click', () => {
    state.currentView = 'kanban';
    document.getElementById('view-kanban').classList.add('active');
    document.getElementById('view-table').classList.remove('active');
    renderView();
  });

  document.getElementById('btn-add-item').addEventListener('click', () => openModal());
  document.getElementById('modal-close').addEventListener('click', closeModal);
  document.getElementById('modal-overlay').addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeModal();
  });
  document.getElementById('item-form').addEventListener('submit', handleFormSubmit);
  document.getElementById('btn-cancel').addEventListener('click', closeModal);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModal();
  });

  document.getElementById('btn-refresh').addEventListener('click', async () => {
    showToast('info', 'Refreshing data...');
    await refreshData();
  });

  initApp();
});

// ============================================================
// UTILITIES
// ============================================================
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function truncate(str, len) {
  if (!str) return '';
  return str.length > len ? str.substring(0, len) + '…' : str;
}
