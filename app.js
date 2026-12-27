(function () {
  'use strict';

  const STORAGE_KEY = 'iptv-manager:v1';
  const DURATIONS = ['1m', '2m', '3m', '4m', '5m', '6m', '7m', '8m', '9m', '10m', '11m', '1y'];
  const DEFAULT_SERVERS = ['S4k'];

  const els = {
    todayLabel: document.getElementById('todayLabel'),
    totalCount: document.getElementById('totalCount'),
    countMeta: document.getElementById('countMeta'),
    totalPaid: document.getElementById('totalPaid'),
    paidMeta: document.getElementById('paidMeta'),
    totalUnpaid: document.getElementById('totalUnpaid'),
    unpaidMeta: document.getElementById('unpaidMeta'),
    searchInput: document.getElementById('searchInput'),
    rowCount: document.getElementById('rowCount'),
    subBody: document.getElementById('subBody'),
    emptyState: document.getElementById('emptyState'),
    emptyTitle: document.getElementById('emptyTitle'),
    emptyText: document.getElementById('emptyText'),
    emptyAddBtn: document.getElementById('emptyAddBtn'),
    addBtn: document.getElementById('addBtn'),
    modalBackdrop: document.getElementById('modalBackdrop'),
    modalTitle: document.getElementById('modalTitle'),
    modalCloseBtn: document.getElementById('modalCloseBtn'),
    cancelBtn: document.getElementById('cancelBtn'),
    saveBtn: document.getElementById('saveBtn'),
    subForm: document.getElementById('subForm'),
    formError: document.getElementById('formError'),
    fDate: document.getElementById('fDate'),
    fName: document.getElementById('fName'),
    fBox: document.getElementById('fBox'),
    fDuration: document.getElementById('fDuration'),
    fServer: document.getElementById('fServer'),
    fPrice: document.getElementById('fPrice'),
    fPaid: document.getElementById('fPaid'),
    manageServersBtn: document.getElementById('manageServersBtn'),
    serverBackdrop: document.getElementById('serverBackdrop'),
    serverCloseBtn: document.getElementById('serverCloseBtn'),
    newServerInput: document.getElementById('newServerInput'),
    addServerBtn: document.getElementById('addServerBtn'),
    serverList: document.getElementById('serverList'),
    toast: document.getElementById('toast')
  };

  let state = loadState();
  let editingId = null;
  let toastTimer = null;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const items = (Array.isArray(parsed.items) ? parsed.items : []).map(function (it) {
          if (it.duration === '12m') it.duration = '1y';
          if (DURATIONS.indexOf(it.duration) === -1) it.duration = '1m';
          return it;
        });
        return {
          items: items,
          servers: Array.isArray(parsed.servers) && parsed.servers.length ? parsed.servers.slice() : DEFAULT_SERVERS.slice()
        };
      }
    } catch (err) {
      /* ignore corrupt storage */
    }
    return { items: [], servers: DEFAULT_SERVERS.slice() };
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      showToast('Could not save to this browser');
    }
  }

  function uid() {
    return 's_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  }

  function todayISO() {
    const d = new Date();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }

  function formatDate(iso) {
    if (!iso) return '—';
    const parts = String(iso).split('-');
    if (parts.length !== 3) return iso;
    const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    if (isNaN(d.getTime())) return iso;
    return d.getDate() + ' ' + d.toLocaleString('en-US', { month: 'short' }) + ' ' + d.getFullYear();
  }

  function money(n) {
    const v = Number(n) || 0;
    return '$' + v.toFixed(2);
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      els.toast.classList.remove('show');
    }, 1800);
  }

  function durationMonths(dur) {
    if (dur === '1y') return 12;
    const n = parseInt(dur, 10);
    return isNaN(n) ? 1 : n;
  }

  function addMonths(date, months) {
    const d = new Date(date.getTime());
    const day = d.getDate();
    d.setMonth(d.getMonth() + months);
    if (d.getDate() < day) d.setDate(0);
    return d;
  }

  function expiryInfo(iso, duration) {
    if (!iso) return null;
    const parts = String(iso).split('-');
    if (parts.length !== 3) return null;
    const start = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    if (isNaN(start.getTime())) return null;
    const end = addMonths(start, durationMonths(duration));
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const endDay = new Date(end.getTime());
    endDay.setHours(0, 0, 0, 0);
    const days = Math.round((endDay - today) / 86400000);
    const label = end.getDate() + ' ' + end.toLocaleString('en-US', { month: 'short' }) + ' ' + end.getFullYear();
    let badge = '';
    if (days < 0) {
      badge = '<span class="expiry-badge expiry-expired">Expired ' + (-days) + 'd ago</span>';
    } else if (days === 0) {
      badge = '<span class="expiry-badge expiry-soon">Expires today</span>';
    } else if (days <= 7) {
      badge = '<span class="expiry-badge expiry-soon">Expires in ' + days + 'd</span>';
    }
    return { label: label, badge: badge, days: days };
  }

  function getServers() {
    const list = state.servers.slice();
    state.items.forEach(function (it) {
      if (it.server && list.indexOf(it.server) === -1) list.push(it.server);
    });
    return list;
  }

  function getAllServersWithNew() {
    return getServers().concat(['__new']);
  }

  function serverOptionsHtml(selected) {
    return getServers().map(function (s) {
      return '<option value="' + escapeHtml(s) + '"' + (s === selected ? ' selected' : '') + '>' + escapeHtml(s) + '</option>';
    }).join('') + '<option value="__new">+ Add server…</option>';
  }

  function durationOptionsHtml(selected) {
    return DURATIONS.map(function (d) {
      return '<option value="' + escapeHtml(d) + '"' + (d === selected ? ' selected' : '') + '>' + escapeHtml(d) + '</option>';
    }).join('');
  }

  function renderStats() {
    const items = state.items;
    let paidSum = 0, unpaidSum = 0, paidCount = 0, unpaidCount = 0;
    items.forEach(function (it) {
      const p = Number(it.price) || 0;
      if (it.paid) { paidSum += p; paidCount++; }
      else { unpaidSum += p; unpaidCount++; }
    });

    els.totalCount.textContent = String(items.length);
    els.countMeta.textContent = items.length === 0 ? 'No subscriptions yet' : items.length + (items.length === 1 ? ' subscription' : ' subscriptions');
    els.totalPaid.textContent = money(paidSum);
    els.paidMeta.textContent = paidCount + ' paid';
    els.totalUnpaid.textContent = money(unpaidSum);
    els.unpaidMeta.textContent = unpaidCount + ' unpaid';
  }

  function getVisibleItems() {
    const q = els.searchInput.value.trim().toLowerCase();
    const list = state.items.slice();
    list.sort(function (a, b) {
      const da = a.date || '';
      const db = b.date || '';
      if (da !== db) return db.localeCompare(da);
      return (b.createdAt || 0) - (a.createdAt || 0);
    });
    if (!q) return list;
    return list.filter(function (it) {
      return String(it.name || '').toLowerCase().indexOf(q) !== -1;
    });
  }

  function renderTable() {
    const visible = getVisibleItems();
    const hasQuery = els.searchInput.value.trim().length > 0;

    els.subBody.innerHTML = visible.map(function (it) {
      const exp = expiryInfo(it.date, it.duration);
      const dateCell =
        '<td class="cell-date">' +
          '<span class="date-main">' + escapeHtml(formatDate(it.date)) + '</span>' +
          (exp
            ? '<span class="expiry-note">ends ' + escapeHtml(exp.label) + '</span>' + exp.badge
            : '') +
        '</td>';
      return '' +
        '<tr data-id="' + escapeHtml(it.id) + '" class="' + (it.paid ? 'row-paid' : 'row-unpaid') + '">' +
          dateCell +
          '<td class="cell-name"><span class="name-text" title="' + escapeHtml(it.name) + '">' + escapeHtml(it.name) + '</span></td>' +
          '<td class="center"><label class="cell-check"><input type="checkbox" class="row-box" aria-label="Box for ' + escapeHtml(it.name) + '"' + (it.box ? ' checked' : '') + '></label></td>' +
          '<td><select class="table-select duration-select" aria-label="Duration for ' + escapeHtml(it.name) + '">' + durationOptionsHtml(it.duration) + '</select></td>' +
          '<td><select class="table-select server-select" aria-label="Server for ' + escapeHtml(it.name) + '">' + serverOptionsHtml(it.server) + '</select></td>' +
          '<td class="num cell-price"><span class="price-wrap"><span aria-hidden="true">$</span><input type="number" class="table-price" min="0" step="0.01" inputmode="decimal" aria-label="Price for ' + escapeHtml(it.name) + '" value="' + escapeHtml((Number(it.price) || 0).toFixed(2)) + '"></span></td>' +
          '<td class="center"><label class="cell-check"><input type="checkbox" class="row-paid-toggle" aria-label="Paid for ' + escapeHtml(it.name) + '"' + (it.paid ? ' checked' : '') + '></label></td>' +
          '<td class="actions-col">' +
            '<div class="row-actions">' +
              '<button type="button" class="icon-btn" data-action="edit" aria-label="Edit ' + escapeHtml(it.name) + '" title="Edit">' +
                '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3Z"/><path d="m14 7 3 3"/></svg>' +
              '</button>' +
              '<button type="button" class="icon-btn danger" data-action="delete" aria-label="Delete ' + escapeHtml(it.name) + '" title="Delete">' +
                '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12M10 11v5M14 11v5"/></svg>' +
              '</button>' +
            '</div>' +
          '</td>' +
        '</tr>';
    }).join('');

    els.rowCount.textContent = visible.length + (visible.length === 1 ? ' entry' : ' entries');

    const isEmpty = visible.length === 0;
    els.emptyState.hidden = !isEmpty;
    if (isEmpty) {
      if (hasQuery) {
        els.emptyTitle.textContent = 'No matching subscriptions';
        els.emptyText.textContent = 'Try a different name or clear the search.';
        els.emptyAddBtn.hidden = true;
      } else {
        els.emptyTitle.textContent = 'No subscriptions yet';
        els.emptyText.textContent = 'Add your first subscription and it will appear here.';
        els.emptyAddBtn.hidden = false;
      }
    }
  }

  function renderAll() {
    renderStats();
    renderTable();
  }

  function findItem(id) {
    for (let i = 0; i < state.items.length; i++) {
      if (state.items[i].id === id) return state.items[i];
    }
    return null;
  }

  /* ----- Server creation ----- */
  function promptNewServer() {
    const name = window.prompt('New server name:');
    if (name === null) return null;
    const clean = name.trim();
    if (!clean) return null;
    if (getServers().indexOf(clean) === -1) {
      state.servers.push(clean);
      saveState();
    }
    return clean;
  }

  /* ----- Modal ----- */
  function fillServerSelect(selected) {
    els.fServer.innerHTML = getServers().map(function (s) {
      return '<option value="' + escapeHtml(s) + '"' + (s === selected ? ' selected' : '') + '>' + escapeHtml(s) + '</option>';
    }).join('') + '<option value="__new">+ Add server…</option>';
  }

  function openModal(item) {
    editingId = item ? item.id : null;
    els.formError.hidden = true;
    els.formError.textContent = '';
    els.subForm.querySelectorAll('.invalid').forEach(function (el) { el.classList.remove('invalid'); });

    if (item) {
      els.modalTitle.textContent = 'Edit subscription';
      els.saveBtn.textContent = 'Save changes';
      els.fDate.value = item.date || todayISO();
      els.fName.value = item.name || '';
      els.fBox.checked = !!item.box;
      els.fDuration.value = item.duration || '1m';
      fillServerSelect(item.server || getServers()[0]);
      els.fPrice.value = item.price != null ? Number(item.price).toFixed(2) : '';
      els.fPaid.checked = !!item.paid;
    } else {
      els.modalTitle.textContent = 'Add subscription';
      els.saveBtn.textContent = 'Add subscription';
      els.fDate.value = todayISO();
      els.fName.value = '';
      els.fBox.checked = false;
      els.fDuration.value = '1m';
      fillServerSelect(getServers()[0]);
      els.fPrice.value = '';
      els.fPaid.checked = false;
    }

    els.modalBackdrop.hidden = false;
    document.body.style.overflow = 'hidden';
    setTimeout(function () { els.fName.focus(); }, 20);
  }

  function closeModal() {
    els.modalBackdrop.hidden = true;
    document.body.style.overflow = '';
    editingId = null;
  }

  els.addBtn.addEventListener('click', function () { openModal(null); });
  els.emptyAddBtn.addEventListener('click', function () { openModal(null); });
  els.modalCloseBtn.addEventListener('click', closeModal);
  els.cancelBtn.addEventListener('click', closeModal);
  els.modalBackdrop.addEventListener('mousedown', function (e) {
    if (e.target === els.modalBackdrop) closeModal();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (!els.serverBackdrop.hidden) closeServersModal();
    if (!els.modalBackdrop.hidden) closeModal();
  });

  els.fServer.addEventListener('change', function () {
    if (els.fServer.value === '__new') {
      const created = promptNewServer();
      fillServerSelect(created || getServers()[0]);
    }
  });

  els.subForm.addEventListener('submit', function (e) {
    e.preventDefault();
    const date = els.fDate.value ? els.fDate.value : todayISO();
    const name = els.fName.value.trim();
    const priceRaw = els.fPrice.value.trim();
    const price = priceRaw === '' ? 0 : Number(priceRaw);
    let server = els.fServer.value;
    if (server === '__new') server = getServers()[0];

    els.formError.hidden = true;
    els.subForm.querySelectorAll('.invalid').forEach(function (el) { el.classList.remove('invalid'); });

    if (!name) {
      els.fName.classList.add('invalid');
      els.formError.textContent = 'Please enter a name.';
      els.formError.hidden = false;
      els.fName.focus();
      return;
    }
    if (isNaN(price) || price < 0) {
      els.fPrice.classList.add('invalid');
      els.formError.textContent = 'Please enter a valid price (0 or more).';
      els.formError.hidden = false;
      els.fPrice.focus();
      return;
    }

    const payload = {
      date: date,
      name: name,
      box: els.fBox.checked,
      duration: DURATIONS.indexOf(els.fDuration.value) !== -1 ? els.fDuration.value : '1m',
      server: server || getServers()[0],
      price: price,
      paid: els.fPaid.checked
    };

    if (editingId) {
      const existing = findItem(editingId);
      if (existing) Object.assign(existing, payload, { updatedAt: Date.now() });
      showToast('Subscription updated');
    } else {
      state.items.push(Object.assign({ id: uid(), createdAt: Date.now() }, payload));
      showToast('Subscription added');
    }

    saveState();
    closeModal();
    renderAll();
  });

  /* ----- Search ----- */
  els.searchInput.addEventListener('input', renderTable);

  /* ----- Inline table edits (delegation) ----- */
  els.subBody.addEventListener('change', function (e) {
    const tr = e.target.closest('tr');
    if (!tr) return;
    const item = findItem(tr.dataset.id);
    if (!item) return;

    if (e.target.classList.contains('row-box')) {
      item.box = e.target.checked;
    } else if (e.target.classList.contains('row-paid-toggle')) {
      item.paid = e.target.checked;
    } else if (e.target.classList.contains('duration-select')) {
      if (e.target.value === '__new') { e.target.value = item.duration; return; }
      item.duration = e.target.value;
    } else if (e.target.classList.contains('server-select')) {
      if (e.target.value === '__new') {
        const created = createServerFromInline(e.target, item.server);
        if (!created) { e.target.value = item.server; return; }
        item.server = created;
      } else {
        item.server = e.target.value;
      }
    } else if (e.target.classList.contains('table-price')) {
      const v = e.target.value.trim();
      const num = v === '' ? 0 : Number(v);
      item.price = isNaN(num) || num < 0 ? 0 : num;
    } else {
      return;
    }

    item.updatedAt = Date.now();
    saveState();
    renderAll();
  });

  function createServerFromInline(selectEl, previous) {
    const name = promptNewServer();
    if (name) return name;
    return null;
  }

  els.subBody.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target.classList.contains('table-price')) {
      e.preventDefault();
      e.target.blur();
    }
  });

  els.subBody.addEventListener('click', function (e) {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const tr = btn.closest('tr');
    if (!tr) return;
    const item = findItem(tr.dataset.id);
    if (!item) return;

    if (btn.dataset.action === 'edit') {
      openModal(item);
    } else if (btn.dataset.action === 'delete') {
      if (!window.confirm('Delete "' + item.name + '"?')) return;
      state.items = state.items.filter(function (it) { return it.id !== item.id; });
      saveState();
      renderAll();
      showToast('Subscription deleted');
    }
  });

  /* ----- Manage servers ----- */
  function renderServerList() {
    els.serverList.innerHTML = getServers().map(function (s) {
      return '<li class="server-item" data-server="' + escapeHtml(s) + '">' +
        '<span class="server-name">' + escapeHtml(s) + '</span>' +
        '<span class="row-actions">' +
          '<button type="button" class="icon-btn" data-server-action="edit" aria-label="Rename ' + escapeHtml(s) + '" title="Rename">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3Z"/><path d="m14 7 3 3"/></svg>' +
          '</button>' +
          '<button type="button" class="icon-btn danger" data-server-action="remove" aria-label="Remove ' + escapeHtml(s) + '" title="Remove">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12M10 11v5M14 11v5"/></svg>' +
          '</button>' +
        '</span>' +
      '</li>';
    }).join('');
  }

  function refreshServerSelects(selectedServer) {
    if (selectedServer && getServers().indexOf(selectedServer) === -1) {
      selectedServer = getServers()[0];
    }
    if (!els.modalBackdrop.hidden) fillServerSelect(selectedServer || els.fServer.value);
    renderAll();
  }

  function openServersModal() {
    renderServerList();
    els.newServerInput.value = '';
    els.serverBackdrop.hidden = false;
    document.body.style.overflow = 'hidden';
    setTimeout(function () { els.newServerInput.focus(); }, 20);
  }

  function closeServersModal() {
    els.serverBackdrop.hidden = true;
    if (els.modalBackdrop.hidden) document.body.style.overflow = '';
  }

  function addServerName(raw) {
    const name = String(raw || '').trim();
    if (!name) { showToast('Enter a server name'); return false; }
    if (getServers().some(function (s) { return s.toLowerCase() === name.toLowerCase(); })) {
      showToast('Server already exists');
      return false;
    }
    state.servers.push(name);
    saveState();
    refreshServerSelects();
    renderServerList();
    showToast('Server added');
    return true;
  }

  els.manageServersBtn.addEventListener('click', openServersModal);
  els.serverCloseBtn.addEventListener('click', closeServersModal);
  els.serverBackdrop.addEventListener('mousedown', function (e) {
    if (e.target === els.serverBackdrop) closeServersModal();
  });

  els.addServerBtn.addEventListener('click', function () {
    if (addServerName(els.newServerInput.value)) els.newServerInput.value = '';
  });
  els.newServerInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (addServerName(els.newServerInput.value)) els.newServerInput.value = '';
    }
  });

  els.serverList.addEventListener('click', function (e) {
    const btn = e.target.closest('button[data-server-action]');
    if (!btn) return;
    const li = btn.closest('.server-item');
    if (!li) return;
    const name = li.dataset.server;

    if (btn.dataset.serverAction === 'edit') {
      const next = window.prompt('Rename server "' + name + '" to:', name);
      if (next === null) return;
      const clean = next.trim();
      if (!clean) { showToast('Name cannot be empty'); return; }
      if (clean === name) return;
      if (state.servers.concat(getServers()).some(function (s) { return s.toLowerCase() === clean.toLowerCase() && s !== name; })) {
        showToast('That server already exists');
        return;
      }
      state.servers = state.servers.map(function (s) { return s === name ? clean : s; });
      state.items.forEach(function (it) { if (it.server === name) it.server = clean; });
      saveState();
      refreshServerSelects(clean);
      renderServerList();
      showToast('Server renamed');
    } else if (btn.dataset.serverAction === 'remove') {
      const all = getServers();
      if (all.length <= 1) { showToast('Keep at least one server'); return; }
      const inUse = state.items.filter(function (it) { return it.server === name; }).length;
      const fallback = all.filter(function (s) { return s !== name; })[0];
      const msg = inUse
        ? 'Remove "' + name + '"? ' + inUse + ' subscription(s) will move to "' + fallback + '".'
        : 'Remove "' + name + '"?';
      if (!window.confirm(msg)) return;
      state.servers = state.servers.filter(function (s) { return s !== name; });
      state.items.forEach(function (it) { if (it.server === name) it.server = fallback; });
      saveState();
      refreshServerSelects();
      renderServerList();
      showToast('Server removed');
    }
  });

  /* ----- Init ----- */
  const now = new Date();
  els.todayLabel.textContent = now.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });

  renderAll();
})();
