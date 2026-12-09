'use strict';
(() => {
  const nativeFetch = window.fetch.bind(window);
  const products = [
    { id: 'TEST-1', name: 'Хлеб Бородинский ремесленный', price: 95, shelfHours: 48 },
    { id: 'TEST-2', name: 'Багет Французский на закваске', price: 110, shelfHours: 24 },
    { id: 'TEST-3', name: 'Хлеб Чиабатта оливковая', price: 135, shelfHours: 48 },
    { id: 'TEST-4', name: 'Булочка Синнабон с корицей', price: 165, shelfHours: 24 }
  ];
  const sheetNames = ['Сводка_Хлебник','Ассортимент_и_маржа','Дашборд_Год','01_Товары','02_Категории_товаров','03_Рецепты','04_Ингредиенты','05_Состав_рецептов','06_Склад','07_Поставщики','08_Поставки','09_Заказы','10_Состав_заказов','11_Клиенты','12_Сотрудники','13_Рабочие_смены','14_Продажи','15_Оплата','16_Журнал_операций','17_Витрина_сегодня'];
  const user = { login: 'admin', name: 'Демонстрация', role: 'admin' };
  const listeners = new Set();
  const saved = (() => { try { return JSON.parse(sessionStorage.getItem('hlebnik-public-demo') || '{}'); } catch { return {}; } })();
  const state = { events: Array.isArray(saved.events) ? saved.events : [], daily: Array.isArray(saved.daily) ? saved.daily : [], closed: saved.closed || {}, running: false, timer: null };
  const save = () => sessionStorage.setItem('hlebnik-public-demo', JSON.stringify({ events: state.events, daily: state.daily, closed: state.closed }));
  function moscow() {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Moscow', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value]));
    return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
  }
  const today = () => moscow().date;
  const sold = name => state.events.filter(x => x.name === name).length;
  function stock() { return state.events.length || state.running ? products.map(p => ({ location: 'Витрина', name: p.name, qty: 10 - sold(p.name), min: 3, unit: 'шт', sold: sold(p.name) })) : []; }
  function notify(mode = 'demo') { const data = JSON.stringify({ date: today(), changed: true, mode }); for (const stream of listeners) stream.onmessage?.({ data }); }
  function stop() { if (state.timer) clearInterval(state.timer); state.timer = null; state.running = false; notify(); }
  function sale() {
    const choices = products.filter(p => sold(p.name) < 10);
    if (!choices.length) { stop(); return; }
    const p = choices[state.events.length % choices.length], now = moscow();
    state.events.push({ type: 'sale', date: now.date, time: now.time, name: p.name, qty: 1, revenue: p.price, by: 'Тестовый сигнал' });
    save(); notify();
  }
  function demoReport(date) {
    const events = state.events.filter(x => x.date === date), allStock = date === today() ? stock() : [];
    const top = products.map(p => ({ name: p.name, qty: events.filter(x => x.name === p.name).length, revenue: events.filter(x => x.name === p.name).reduce((n, x) => n + x.revenue, 0), revenueKnown: true })).filter(x => x.qty).sort((a, b) => b.qty - a.qty).slice(0, 5);
    const low = allStock.filter(x => x.qty < x.min).map(x => ({ ...x, gap: x.min - x.qty }));
    const shortShelf = allStock.filter(x => x.qty > 0).flatMap(x => { const p = products.find(p => p.name === x.name); return p.shelfHours <= 24 ? [{ name: x.name, qty: x.qty, unit: 'шт', shelfHours: p.shelfHours, note: 'Дата изготовления не указана; риск списания не подтверждён' }] : []; });
    const hours = new Map(); for (const x of events) { const hour = x.time.slice(0, 2); const group = hours.get(hour) || []; group.push(x); hours.set(hour, group); }
    const peaks = [...hours].sort((a, b) => b[1].length - a[1].length).slice(0, 3).map(([hour, items]) => ({ interval: `${hour}:00–${String(Number(hour) + 1).padStart(2, '0')}:00`, qty: items.length, products: products.map(p => ({ name: p.name, qty: items.filter(x => x.name === p.name).length })).filter(x => x.qty) }));
    return { date, stock: allStock, low, shortShelf, top, marginLeaders: [], peaks, procurement: [], missing: ['Склад сырья, рецептуры и себестоимость в публичной пробе не опубликованы.'], salesCount: events.length, sourceNote: 'Публичная демонстрация: все продажи и остатки тестовые. Рабочая Excel-книга и касса iiko не подключены.', conclusion: 'Для реального плана закупки нужны складские остатки и рецептуры.' };
  }
  function demoState() {
    const events = state.events.filter(x => x.date === today()), currentStock = stock();
    return { running: state.running, date: today(), events: events.slice(-8).reverse(), stock: currentStock, totals: { revenue: events.reduce((n, x) => n + x.revenue, 0), units: events.length, transactions: events.length, remaining: currentStock.reduce((n, x) => n + x.qty, 0), belowMin: currentStock.filter(x => x.qty < x.min).length }, report: demoReport(today()) };
  }
  function sheets() {
    const productRows = [{ number: 4, cells: { A: 'Код', B: 'Товар', C: 'Категория', D: 'Цена, ₽' } }, ...products.map((p, i) => ({ number: i + 5, cells: { A: p.id, B: p.name, C: 'Тестовый товар', D: p.price } }))];
    const stockRows = [{ number: 4, cells: { A: 'Сырьё', B: 'Ед.', C: 'Остаток', D: 'Минимум', H: 'Максимум' } }];
    const saleRows = [{ number: 4, cells: { A: 'Дата', B: 'Товар', C: 'Кол-во', D: 'Выручка', E: 'Примечание', F: 'Время', G: 'Источник' } }, ...state.events.map((x, i) => ({ number: i + 5, cells: { A: x.date, B: x.name, C: x.qty, D: x.revenue, E: 'Только тест', F: x.time, G: 'Тестовый сигнал' } }))];
    const current = stock(), vitrineRows = [{ number: 4, cells: { A: 'Товар', B: 'Остаток сейчас, шт', C: 'Мин. норма, шт', D: 'Продано сегодня, шт', E: 'Статус', F: 'Дата' } }, ...products.map((p, i) => { const x = current.find(x => x.name === p.name); return { number: i + 5, cells: { A: p.name, B: x?.qty ?? null, C: x?.min ?? null, D: sold(p.name), E: !x ? 'Остаток не задан' : x.qty < x.min ? 'Ниже минимума' : 'В норме', F: today() } }; })];
    return sheetNames.map(name => ({ name, rows: name === '01_Товары' ? productRows : name === '06_Склад' ? stockRows : name === '14_Продажи' ? saleRows : name === '17_Витрина_сегодня' ? vitrineRows : [{ number: 4, cells: { A: 'Раздел', B: 'Статус' } }, { number: 5, cells: { A: name.replaceAll('_', ' '), B: 'Рабочие данные в публичной пробе не опубликованы' } }] }));
  }
  function analysis() { const d = demoState(); return { period: 'тестовый поток, рабочая книга не опубликована', revenue: d.totals.revenue, units: d.totals.units, stockLow: d.report.low.map(x => ({ name: x.name, qty: x.qty, min: x.min, max: 10, unit: x.unit, order: x.gap })), stockHigh: [], top: d.report.top.map(x => ({ name: x.name, revenue: x.revenue })) }; }
  function reply(value, status = 200) { return new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } }); }
  window.fetch = async (input, options = {}) => {
    const url = new URL(typeof input === 'string' ? input : input.url, location.href);
    if (!url.pathname.startsWith('/api/')) return nativeFetch(input, options);
    const body = (() => { try { return JSON.parse(options.body || '{}'); } catch { return {}; } })();
    switch (url.pathname) {
      case '/api/me': case '/api/login': return reply({ user });
      case '/api/logout': return reply({ ok: true });
      case '/api/users': return options.method === 'POST' || options.method === 'DELETE' ? reply({ error: 'Управление сотрудниками доступно только в рабочем сайте.' }, 403) : reply({ users: [user] });
      case '/api/sheets': return reply({ sheets: sheets().map((s, index) => ({ index, name: s.name, count: s.rows.length - 1 })) });
      case '/api/sheet': { const sheet = sheets()[Number(url.searchParams.get('index'))]; return sheet ? reply({ sheet }) : reply({ error: 'Лист не найден' }, 404); }
      case '/api/analysis': return reply(analysis());
      case '/api/daily/catalog': return reply({ products, ingredients: [], sourceStock: [] });
      case '/api/daily/report': return reply({ report: demoReport(url.searchParams.get('date') || today()), closed: state.closed[url.searchParams.get('date')] || null });
      case '/api/daily/close': { const date = body.date || today(); state.closed[date] = { savedAt: new Date().toISOString(), by: 'demo' }; save(); return reply({ report: demoReport(date), closed: state.closed[date] }); }
      case '/api/daily/entry': return reply({ error: 'В публичной пробе доступны только автоматические тестовые продажи.' }, 403);
      case '/api/demo/state': return reply(demoState());
      case '/api/demo/start': if (!state.running) { state.events = []; state.running = true; sale(); state.timer = setInterval(sale, 5000); } return reply(demoState());
      case '/api/demo/stop': stop(); return reply(demoState());
      case '/api/limit': return reply({ error: 'Нормы рабочей базы в публичной пробе не изменяются.' }, 403);
      default: return reply({ error: 'Недоступно в публичной пробе' }, 404);
    }
  };
  window.EventSource = class { constructor() { this.onmessage = null; this.onopen = null; this.onerror = null; listeners.add(this); queueMicrotask(() => this.onopen?.({})); } close() { listeners.delete(this); } };
})();
