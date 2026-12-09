'use strict';
const $ = id => document.getElementById(id);
let current = null, sheets = [], selected = 0, activeSheet = null;
let liveStream = null;
async function api(url, options = {}) {
  const res = await fetch(url, { credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, ...options });
  const data = await res.json();
  if (!res.ok) throw Error(data.error || 'Ошибка запроса');
  return data;
}
function cell(tag, value) { const el = document.createElement(tag); el.textContent = value == null ? '—' : String(value); return el; }
function display(value, heading) {
  if (typeof value === 'number' && /дата|начало|конец|приёма/i.test(String(heading)) && value > 40000 && value < 80000) {
    return new Date(Date.UTC(1899, 11, 30) + value * 86400000).toLocaleDateString('ru-RU', { timeZone: 'UTC' });
  }
  return value;
}
function insight(title, value, details = []) {
  const box = document.createElement('div'); box.className = 'insight' + (details.length ? ' wide' : '');
  box.append(cell('strong', value), cell('span', title));
  if (details.length) { const list = document.createElement('ul'); details.forEach(x => { const li = cell('li', x); list.append(li); }); box.append(list); }
  return box;
}
async function loadAnalysis() {
  const a = await api('/api/analysis');
  $('analysisPeriod').textContent = `Период исходной книги: ${a.period}`;
  const rub = n => new Intl.NumberFormat('ru-RU').format(Math.round(n)) + ' ₽';
  $('analysis').replaceChildren(
    insight('Выручка витрины по журналу продаж', rub(a.revenue)),
    insight('Продано изделий', new Intl.NumberFormat('ru-RU').format(a.units) + ' шт'),
    insight('Сырьё ниже минимума', a.stockLow.length + ' поз.', a.stockLow.map(x => `${x.name}: ${x.qty} ${x.unit} при минимуме ${x.min}; дозаказ до максимума ${x.order} ${x.unit}`)),
    insight('Сырьё сверх максимума', a.stockHigh.length + ' поз.', a.stockHigh.map(x => `${x.name}: лишние ${x.excess} ${x.unit} при максимуме ${x.max}`)),
    insight('Лидеры продаж по выручке', 'Топ 5', a.top.map(x => `${x.name}: ${rub(x.revenue)}`))
  );
}
function showLogin() { if(liveStream){liveStream.close();liveStream=null;} current = null; $('loginView').classList.remove('hidden'); $('appView').classList.add('hidden'); $('account').classList.add('hidden'); }
async function showApp(user) {
  current = user;
  $('loginView').classList.add('hidden'); $('appView').classList.remove('hidden'); $('account').classList.remove('hidden');
  $('who').textContent = `${user.name} · ${user.role === 'admin' ? 'Администратор' : 'Сотрудник'}`;
  $('adminPanel').classList.toggle('hidden', user.role !== 'admin');
  sheets = (await api('/api/sheets')).sheets;
  const nav = $('nav'); nav.replaceChildren();
  sheets.forEach(sheet => { const b = cell('button', sheet.name.replace(/^\d+_/, '').replaceAll('_', ' ')); b.type = 'button'; b.className = 'nav'; b.addEventListener('click', () => openSheet(sheet.index)); nav.append(b); });
  await openSheet(selected);
  await loadAnalysis();
  document.dispatchEvent(new CustomEvent('bakery:ready',{detail:user}));
  if (user.role === 'admin') await loadUsers();
  if (liveStream) liveStream.close();
  liveStream = new EventSource('/api/live');
  liveStream.onopen = () => { const status=$('liveStatus'); if(status) status.textContent='Живой учёт подключён. Продажи, остатки и отчёт обновляются после каждой операции.'; };
  liveStream.onerror = () => { const status=$('liveStatus'); if(status) status.textContent='Связь с живым учётом прервана; сайт переподключается.'; };
  liveStream.onmessage = async event => { const change=JSON.parse(event.data); document.dispatchEvent(new CustomEvent('bakery:changed',{detail:change})); if (current && change.mode!=='demo') { try { await openSheet(selected,true); } catch {} } };
}
async function openSheet(index,preserveSearch=false) {
  const searchValue = preserveSearch ? $('search').value : '';
  selected = index;
  activeSheet = (await api(`/api/sheet?index=${index}`)).sheet;
  $('sheetTitle').textContent = activeSheet.name.replaceAll('_', ' ');
  $('search').value = searchValue;
  [...$('nav').children].forEach((b, i) => b.classList.toggle('active', i === index));
  renderSheet();
}
function renderSheet() {
  const sheet = activeSheet; if (!sheet) return;
  const header = sheet.rows.find(r => r.number === 4)?.cells || {};
  const keys = Object.keys(header).sort((a,b) => a.length - b.length || a.localeCompare(b));
  const query = $('search').value.trim().toLocaleLowerCase('ru');
  const rows = sheet.rows.filter(r => r.number >= 5 && keys.some(k => r.cells[k] !== undefined));
  const filtered = query ? rows.filter(r => keys.some(k => String(r.cells[k] ?? '').toLocaleLowerCase('ru').includes(query))) : rows;
  $('count').textContent = `${filtered.length} записей${query ? ' по запросу' : ''}`;
  const headRow = document.createElement('tr'); keys.forEach(k => headRow.append(cell('th', header[k]))); $('head').replaceChildren(headRow);
  const fragment = document.createDocumentFragment();
  filtered.forEach(row => { const tr = document.createElement('tr'); keys.forEach(k => {
    const td = cell('td', display(row.cells[k], header[k]));
    if (sheet.name === '06_Склад' && k === 'H' && current.role === 'admin') {
      td.replaceChildren(); const input = document.createElement('input'); input.type = 'number'; input.min = String(row.cells.D || 0); input.step = 'any'; input.value = String(row.cells.H ?? ''); input.style.width = '90px'; input.setAttribute('aria-label', `Максимум для ${row.cells.A}`);
      input.addEventListener('change', async () => { try { await api('/api/limit', { method:'POST', body:JSON.stringify({ row:row.number, maximum:Number(input.value) }) }); await openSheet(selected); await loadAnalysis(); } catch(error) { alert(error.message); input.value = String(row.cells.H ?? ''); } }); td.append(input);
    }
    tr.append(td);
  }); fragment.append(tr); });
  $('rows').replaceChildren(fragment);
}
async function loadUsers() {
  const list = (await api('/api/users')).users; $('users').replaceChildren();
  list.forEach(user => { const div = document.createElement('div'); div.className = 'user'; div.append(cell('span', `${user.name} · ${user.login} · ${user.role === 'admin' ? 'Администратор' : 'Сотрудник'}`));
    if (user.login !== 'admin' && user.login !== current.login) { const button = cell('button', 'Удалить'); button.className = 'danger'; button.type = 'button'; button.onclick = async () => { if (!confirm(`Удалить доступ ${user.login}?`)) return; try { await api('/api/users', { method: 'DELETE', body: JSON.stringify({ login: user.login }) }); await loadUsers(); } catch(e) { $('userError').textContent = e.message; } }; div.append(button); }
    $('users').append(div); });
}
$('loginForm').addEventListener('submit', async e => { e.preventDefault(); $('loginError').textContent = ''; const input = Object.fromEntries(new FormData(e.target)); try { const data = await api('/api/login', { method: 'POST', body: JSON.stringify(input) }); e.target.reset(); await showApp(data.user); } catch(error) { $('loginError').textContent = error.message; } });
$('logout').addEventListener('click', async () => { await api('/api/logout', { method: 'POST' }); showLogin(); });
$('search').addEventListener('input', renderSheet);
$('addUser').addEventListener('submit', async e => { e.preventDefault(); $('userError').textContent = ''; try { await api('/api/users', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(e.target))) }); e.target.reset(); await loadUsers(); } catch(error) { $('userError').textContent = error.message; } });
api('/api/me').then(data => showApp(data.user)).catch(showLogin);
