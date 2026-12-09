'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const dailyAnalyzer = require('./daily-analyzer');

const ROOT = __dirname;
const DATA = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'database.json'), 'utf8'));
const USERS_FILE = path.join(ROOT, 'data', 'users.json');
const LIMITS_FILE = path.join(ROOT, 'data', 'limits.json');
const DAILY_FILE = path.join(ROOT, 'data', 'daily.json');
const REPORTS_FILE = path.join(ROOT, 'data', 'daily-reports.json');
const sessions = new Map();
const attempts = new Map();
const liveClients = new Set();
const PORT = Number(process.env.PORT) || 3001;
const SITE_HOST = process.env.SITE_HOST || '127.0.0.1';
let daily = fs.existsSync(DAILY_FILE) ? JSON.parse(fs.readFileSync(DAILY_FILE, 'utf8')) : [];
let dailyReports = fs.existsSync(REPORTS_FILE) ? JSON.parse(fs.readFileSync(REPORTS_FILE, 'utf8')) : {};
let demoEvents = [], demoTimer = null;
function moscowNow() {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date()).map(x=>[x.type,x.value]));
  return {date:`${parts.year}-${parts.month}-${parts.day}`,time:`${parts.hour}:${parts.minute}`};
}
function broadcast(date,mode='real') {
  for (const res of liveClients) { try { res.write(`data: ${JSON.stringify({date,changed:true,mode})}\n\n`); } catch {liveClients.delete(res);} }
}
function demoState() {
  const date=moscowNow().date;
  const sales=demoEvents.filter(x=>x.type==='sale'&&x.date===date);
  const stock=dailyAnalyzer.currentStock(demoEvents,date).filter(x=>x.location==='Витрина');
  const totals={revenue:sales.reduce((sum,x)=>sum+(x.revenue||0),0),units:sales.reduce((sum,x)=>sum+x.qty,0),transactions:sales.length,remaining:stock.reduce((sum,x)=>sum+x.qty,0),belowMin:stock.filter(x=>x.min!=null&&x.qty<x.min).length};
  const sold=new Map();for(const sale of sales)sold.set(sale.name,(sold.get(sale.name)||0)+sale.qty);
  return {running:!!demoTimer,date,events:sales.slice(-8).reverse(),stock:stock.map(x=>({...x,sold:sold.get(x.name)||0})),totals,report:dailyAnalyzer.analyze(DATA,demoEvents,date,limits)};
}
function demoSale() {
  const cat=dailyAnalyzer.catalog(DATA), now=moscowNow(), products=cat.products.slice(0,4);
  const sales=demoEvents.filter(x=>x.type==='sale').length;
  const product=products[sales%products.length];
  const stock=dailyAnalyzer.currentStock(demoEvents,now.date).find(x=>x.name===product.name&&x.location==='Витрина');
  if (!stock || stock.qty<1) {
    if(dailyAnalyzer.currentStock(demoEvents,now.date).filter(x=>x.location==='Витрина').every(x=>x.qty<1)) {clearInterval(demoTimer);demoTimer=null;broadcast(now.date,'demo');}
    return;
  }
  demoEvents.push({type:'sale',date:now.date,name:product.name,qty:1,time:now.time,revenue:product.price,by:'demo',mode:'demo'});
  broadcast(now.date,'demo');
}

function hash(password, salt = crypto.randomBytes(16).toString('hex')) {
  return { salt, hash: crypto.scryptSync(password, salt, 64).toString('hex') };
}
function saveUsers() { fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2), { mode: 0o600 }); }
let users;
const stock = DATA.find(s => s.name === '06_Склад');
const defaultLimits = { 'Мука пшеничная в/с':100, 'Масло сливочное 82.5%':30, 'Сыр сулугуни рассольный':25, 'Дрожжи прессованные':12, 'Кофе зерновой 100% арабика':16, 'Молоко цельное 3.2%':40, 'Корица молотая Цейлон':3, 'Яйцо куриное С0':240 };
let limits = fs.existsSync(LIMITS_FILE) ? JSON.parse(fs.readFileSync(LIMITS_FILE, 'utf8')) : {};
for (const row of stock.rows.filter(r => r.number >= 5)) {
  const c = row.cells;
  if (!c.A) continue;
  const min = Number(c.D) || 0;
  if (!Number.isFinite(limits[c.A]) || limits[c.A] < min) limits[c.A] = Math.max(min, defaultLimits[c.A] ?? min * 2);
}
fs.writeFileSync(LIMITS_FILE, JSON.stringify(limits, null, 2));
function stockSheet() {
  const quantity = value => Math.round(value * 1000) / 1000;
  const copy = structuredClone(stock);
  const header = copy.rows.find(r => r.number === 4);
  header.cells.H = 'Макс. остаток'; header.cells.I = 'Сверх максимума';
  header.cells.J = 'Дата остатка';
  const today = moscowNow().date;
  const liveStock = new Map(dailyAnalyzer.currentStock(daily,today).filter(x=>x.location==='Склад').map(x=>[x.name,x]));
  for (const row of copy.rows.filter(r => r.number >= 5)) {
    const live = liveStock.get(row.cells.A);
    if (live) { row.cells.C = live.qty; row.cells.D = live.min; }
    row.cells.J = live ? today : '30.11.2026 (исторический снимок)';
    row.cells.H = limits[row.cells.A] ?? null;
    row.cells.I = quantity(Math.max(0, (Number(row.cells.C) || 0) - (Number(row.cells.H) || 0)));
    const qty = Number(row.cells.C) || 0, min = row.cells.D == null || row.cells.D === '' ? null : Number(row.cells.D);
    row.cells.E = min === null ? null : quantity(Math.max(0, qty - min));
    row.cells.F = min === null ? 'Норма не указана' : qty < min ? 'Не хватает' : qty > row.cells.H ? 'Сверх максимума' : 'В норме';
    row.cells.G = min !== null && qty < min ? quantity(Math.max(0, row.cells.H - qty)) : 0;
  }
  return copy;
}
function salesSheet() {
  const copy = structuredClone(DATA.find(s=>s.name==='14_Продажи'));
  const header = copy.rows.find(r=>r.number===4);
  header.cells.F='Время'; header.cells.G='Источник';
  for (const row of copy.rows.filter(r=>r.number>=5)) row.cells.G='Недельная сводка Excel';
  let number = Math.max(...copy.rows.map(r=>r.number),4)+1;
  for (const entry of daily.filter(x=>x.type==='sale')) copy.rows.push({number:number++,cells:{A:entry.date,B:entry.name,C:entry.qty,D:entry.revenue ?? '',E:'',F:entry.time || '',G:'Дневная запись сайта'}});
  return copy;
}
function vitrineSheet() {
  const cat=dailyAnalyzer.catalog(DATA), today=moscowNow().date;
  const live=new Map(dailyAnalyzer.currentStock(daily,today).filter(x=>x.location==='Витрина').map(x=>[x.name,x]));
  const sold=new Map(); for(const x of daily.filter(x=>x.type==='sale'&&x.date===today)) sold.set(x.name,(sold.get(x.name)||0)+x.qty);
  return {name:'17_Витрина_сегодня',rows:[{number:4,cells:{A:'Товар',B:'Остаток сейчас, шт',C:'Мин. норма, шт',D:'Продано сегодня, шт',E:'Статус',F:'Дата'}} ,...cat.products.map((p,i)=>{const x=live.get(p.name);return {number:i+5,cells:{A:p.name,B:x?.qty ?? null,C:x?.min ?? null,D:sold.get(p.name)||0,E:!x?'Остаток не задан':x.min==null?'Норма не указана':x.qty<x.min?'Ниже минимума':'В норме',F:today}}})]};
}
function analysis() {
  const stockRows = stockSheet().rows.filter(r => r.number >= 5 && r.cells.A);
  const salesRows = DATA.find(s => s.name === '14_Продажи').rows.filter(r => r.number >= 5);
  const byProduct = new Map();
  let revenue = 0, units = 0;
  for (const row of salesRows) {
    const c = row.cells, amount = Number(c.D) || 0, count = Number(c.C) || 0;
    revenue += amount; units += count;
    if (c.B) { const item = byProduct.get(c.B) || { name:c.B, revenue:0, units:0 }; item.revenue += amount; item.units += count; byProduct.set(c.B,item); }
  }
  return {
    period: '01.12.2025–30.11.2026', revenue, units,
    salesRows: salesRows.length,
    top: [...byProduct.values()].sort((a,b) => b.revenue-a.revenue).slice(0,5),
    stockLow: stockRows.filter(r => r.cells.F === 'Не хватает').map(r => ({name:r.cells.A, qty:r.cells.C, min:r.cells.D, max:r.cells.H, unit:r.cells.B, order:r.cells.G})),
    stockHigh: stockRows.filter(r => r.cells.F === 'Сверх максимума').map(r => ({name:r.cells.A, qty:r.cells.C, max:r.cells.H, unit:r.cells.B, excess:r.cells.I}))
  };
}
if (fs.existsSync(USERS_FILE)) users = JSON.parse(fs.readFileSync(USERS_FILE, 'utf8'));
else {
  users = [
    { login: 'admin', name: 'Администратор', role: 'admin', salt: 'd34faa53fc4f6f3bbe205335bb8000fa', hash: '148a9171f60be96fad07f4af815ec143e64bebf36b32c2fe7ddf48a9eaaf898e3fe7fc09e5d4c6e50fb41a451543f607e86c737d075cc47b4e59fa8e30deffa4' },
    { login: 'smena', name: 'Сотрудник смены', role: 'staff', salt: '1612ca8dc2b844b5d1974bc8db8b4f8e', hash: '0f0a1b88570aef6bdd74b50eff7b70bef37db5519c6c9dd73f119ea8312c7d04cea51870a04ad4f310aab18aa39b382990c59f13015ec88890ad27bdc3efedf5' }
  ];
  saveUsers();
}
function json(res, code, body) {
  const data = JSON.stringify(body);
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(data);
}
function publicUser(u) { return { login: u.login, name: u.name, role: u.role }; }
function currentUser(req) {
  const token = /(?:^|;\s*)sid=([a-f0-9]{64})/.exec(req.headers.cookie || '')?.[1];
  const session = token && sessions.get(token);
  if (!session) return null;
  if (session.expires < Date.now()) { sessions.delete(token); return null; }
  return users.find(u => u.login === session.login) || null;
}
function body(req) {
  return new Promise((resolve, reject) => {
    let text = '';
    req.on('data', chunk => { text += chunk; if (text.length > 20000) { reject(Error('Too large')); req.destroy(); } });
    req.on('end', () => { try { resolve(JSON.parse(text || '{}')); } catch { reject(Error('Invalid JSON')); } });
    req.on('error', reject);
  });
}
function allowedOrigin(req) {
  const origin = req.headers.origin;
  return !origin || origin === `http://${SITE_HOST}:${PORT}` || origin === `http://127.0.0.1:${PORT}` || origin === `http://localhost:${PORT}`;
}
const server = http.createServer(async (req, res) => {
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'");
  const url = new URL(req.url, `http://localhost:${PORT}`);
  if (req.method === 'GET' && url.pathname === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    return fs.createReadStream(path.join(ROOT, '..', 'index.html')).pipe(res);
  }
  if (req.method === 'GET' && url.pathname === '/excel') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    return fs.createReadStream(path.join(ROOT, 'public', 'index.html')).pipe(res);
  }
  if (req.method === 'GET' && url.pathname === '/app.js') {
    res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store' });
    return fs.createReadStream(path.join(ROOT, 'public', 'app.js')).pipe(res);
  }
  if (req.method === 'GET' && url.pathname === '/dashboard.js') {
    res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store' });
    return fs.createReadStream(path.join(ROOT, 'public', 'dashboard.js')).pipe(res);
  }
  if (req.method === 'GET' && url.pathname === '/analyzer.js') {
    res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store' });
    return fs.createReadStream(path.join(ROOT, 'public', 'analyzer.js')).pipe(res);
  }
  if (!url.pathname.startsWith('/api/')) return json(res, 404, { error: 'Не найдено' });
  if (!allowedOrigin(req)) return json(res, 403, { error: 'Запрос отклонён' });
  try {
    if (req.method === 'POST' && url.pathname === '/api/integrations/sale') {
      const secret=process.env.SALE_WEBHOOK_TOKEN;
      const supplied=(req.headers.authorization||'').replace(/^Bearer\s+/i,'');
      if (!secret) return json(res,503,{error:'Источник продаж не подключён'});
      const a=Buffer.from(supplied),b=Buffer.from(secret);
      if (a.length!==b.length || !crypto.timingSafeEqual(a,b)) return json(res,401,{error:'Неверный ключ источника'});
      const input=await body(req),cat=dailyAnalyzer.catalog(DATA);
      const name=String(input.name||''),sourceId=String(input.id||'');
      const qty=Number(input.qty),revenue=input.revenue==null?null:Number(input.revenue);
      const occurred=input.occurredAt?new Date(input.occurredAt):new Date();
      if (!sourceId || sourceId.length>100 || !cat.products.some(p=>p.name===name) || !Number.isFinite(qty) || qty<=0 || (revenue!==null&&(!Number.isFinite(revenue)||revenue<0)) || Number.isNaN(occurred.getTime())) return json(res,400,{error:'Неверные данные продажи'});
      if (daily.some(x=>x.sourceId===sourceId)) return json(res,200,{ok:true,duplicate:true});
      const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(occurred).map(x=>[x.type,x.value]));
      const date=`${parts.year}-${parts.month}-${parts.day}`,time=`${parts.hour}:${parts.minute}`;
      const vitrine=dailyAnalyzer.currentStock(daily,date).find(x=>x.location==='Витрина'&&x.name===name);
      if (vitrine && qty>vitrine.qty) return json(res,409,{error:'Недостаточный остаток витрины'});
      daily.push({type:'sale',date,time,name,qty,revenue,sourceId,by:'integration'});
      fs.writeFileSync(DAILY_FILE,JSON.stringify(daily,null,2)); broadcast(date);
      return json(res,201,{ok:true,date,time});
    }
    if (req.method === 'POST' && url.pathname === '/api/login') {
      const input = await body(req);
      const login = String(input.login || '').trim().toLowerCase();
      const key = req.socket.remoteAddress + ':' + login;
      const record = attempts.get(key) || { count: 0, until: 0 };
      if (record.until > Date.now()) return json(res, 429, { error: 'Слишком много попыток. Попробуйте позже.' });
      const user = users.find(u => u.login === login);
      const candidate = crypto.scryptSync(String(input.password || ''), user?.salt || 'unused-salt', 64);
      const valid = user && crypto.timingSafeEqual(candidate, Buffer.from(user.hash, 'hex'));
      if (!valid) {
        record.count++;
        if (record.count >= 5) { record.count = 0; record.until = Date.now() + 60000; }
        attempts.set(key, record);
        return json(res, 401, { error: 'Неверный логин или пароль' });
      }
      attempts.delete(key);
      const token = crypto.randomBytes(32).toString('hex');
      sessions.set(token, { login, expires: Date.now() + 8 * 60 * 60 * 1000 });
      res.setHeader('Set-Cookie', `sid=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800`);
      return json(res, 200, { user: publicUser(user) });
    }
    const user = currentUser(req);
    if (!user) return json(res, 401, { error: 'Требуется вход' });
    if (req.method === 'GET' && url.pathname === '/api/me') return json(res, 200, { user: publicUser(user) });
    if (req.method === 'GET' && url.pathname === '/api/live') {
      res.writeHead(200,{'Content-Type':'text/event-stream; charset=utf-8','Cache-Control':'no-cache','Connection':'keep-alive'});
      res.write(': connected\n\n'); liveClients.add(res);
      req.on('close',()=>liveClients.delete(res)); return;
    }
    if (req.method === 'POST' && url.pathname === '/api/logout') {
      const token = /(?:^|;\s*)sid=([a-f0-9]{64})/.exec(req.headers.cookie || '')?.[1];
      sessions.delete(token);
      res.setHeader('Set-Cookie', 'sid=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');
      return json(res, 200, { ok: true });
    }
    if (req.method === 'GET' && url.pathname === '/api/sheets') {
      return json(res, 200, { sheets: [...DATA.map((s, index) => ({ index, name: s.name, count: s.rows.filter(r => r.number >= 5).length })),{index:DATA.length,name:'17_Витрина_сегодня',count:dailyAnalyzer.catalog(DATA).products.length}] });
    }
    if (req.method === 'GET' && url.pathname === '/api/analysis') return json(res, 200, analysis());
    if (req.method === 'GET' && url.pathname === '/api/daily/catalog') return json(res, 200, dailyAnalyzer.catalog(DATA));
    if (req.method === 'GET' && url.pathname === '/api/demo/state') return json(res,200,demoState());
    if (req.method === 'GET' && url.pathname === '/api/daily/report') {
      const date = url.searchParams.get('date');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return json(res, 400, { error: 'Укажите дату отчёта' });
      return json(res, 200, { report:dailyAnalyzer.analyze(DATA,daily,date,limits), closed:dailyReports[date] || null });
    }
    if (req.method === 'POST' && url.pathname === '/api/daily/entry') {
      const input = await body(req), cat = dailyAnalyzer.catalog(DATA);
      const date = String(input.date || ''), name = String(input.name || '').trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !['sale','stock'].includes(input.type) || !name) return json(res, 400, { error:'Проверьте дату и позицию' });
      const qty = Number(input.qty);
      if (!Number.isFinite(qty) || qty < 0 || (input.type === 'sale' && qty === 0)) return json(res, 400, { error:'Количество должно быть положительным' });
      if (input.type === 'sale') {
        if (!cat.products.some(p => p.name === name)) return json(res, 400, { error:'Товар не найден в каталоге' });
        const now=moscowNow();
        const time = String(input.time || (date===now.date ? now.time : ''));
        if (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return json(res,400,{error:'Неверное время'});
        const vitrine=dailyAnalyzer.currentStock(daily,date).find(x=>x.location==='Витрина'&&x.name===name);
        if (vitrine && qty > vitrine.qty) return json(res,409,{error:`На витрине только ${vitrine.qty} шт. Проверьте остаток.`});
        const revenue = input.revenue === '' || input.revenue == null ? null : Number(input.revenue);
        if (revenue !== null && (!Number.isFinite(revenue) || revenue < 0)) return json(res,400,{error:'Неверная выручка'});
        daily.push({type:'sale',date,name,qty,time:time||null,revenue,by:user.login});
      } else {
        const location = String(input.location || '');
        if (!['Склад','Витрина'].includes(location)) return json(res,400,{error:'Неверное место хранения'});
        const item = location === 'Склад' ? cat.ingredients.find(x => x.name === name) : cat.products.find(x => x.name === name);
        if (!item) return json(res,400,{error:'Позиция не найдена в каталоге'});
        const unit = location === 'Склад' ? item.unit : 'шт';
        const previous = dailyAnalyzer.currentStock(daily,date).find(x=>x.location===location&&x.name===name);
        const min = input.min === '' || input.min == null ? (previous?.min ?? null) : Number(input.min);
        if (min !== null && (!Number.isFinite(min) || min < 0)) return json(res,400,{error:'Неверная минимальная норма'});
        daily.push({type:'stock',date,name,location,qty,min,unit,by:user.login});
      }
      fs.writeFileSync(DAILY_FILE, JSON.stringify(daily,null,2));
      broadcast(date);
      return json(res,201,{ok:true});
    }
    if (req.method === 'POST' && url.pathname === '/api/daily/close') {
      const input = await body(req), date = String(input.date || '');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return json(res,400,{error:'Укажите дату'});
      const report = dailyAnalyzer.analyze(DATA,daily,date,limits);
      dailyReports[date] = {savedAt:new Date().toISOString(),by:user.login,report};
      fs.writeFileSync(REPORTS_FILE,JSON.stringify(dailyReports,null,2));
      broadcast(date);
      return json(res,200,{report,closed:dailyReports[date]});
    }
    if (req.method === 'GET' && url.pathname === '/api/sheet') {
      const index = Number(url.searchParams.get('index'));
      if (!Number.isInteger(index) || index < 0 || index > DATA.length) return json(res, 400, { error: 'Неверный лист' });
      return json(res, 200, { sheet: index===DATA.length?vitrineSheet():DATA[index]===stock?stockSheet():DATA[index].name==='14_Продажи'?salesSheet():DATA[index] });
    }
    if (user.role !== 'admin') return json(res, 403, { error: 'Доступ только администратору' });
    if (req.method === 'POST' && url.pathname === '/api/demo/start') {
      if (!demoTimer) {
        const now=moscowNow(),products=dailyAnalyzer.catalog(DATA).products.slice(0,4);
        demoEvents=products.map(p=>({type:'stock',date:now.date,location:'Витрина',name:p.name,qty:10,min:3,unit:'шт',source:'Только тест'}));
        demoTimer=setInterval(demoSale,5000); demoSale();
      }
      return json(res,200,demoState());
    }
    if (req.method === 'POST' && url.pathname === '/api/demo/stop') {
      if(demoTimer){clearInterval(demoTimer);demoTimer=null;}
      broadcast(moscowNow().date,'demo');return json(res,200,demoState());
    }
    if (req.method === 'GET' && url.pathname === '/api/users') return json(res, 200, { users: users.map(publicUser) });
    if (req.method === 'POST' && url.pathname === '/api/limit') {
      const input = await body(req);
      const row = stock.rows.find(r => r.number === Number(input.row));
      const maximum = Number(input.maximum);
      if (!row || !row.cells.A || !Number.isFinite(maximum) || maximum < Number(row.cells.D) || maximum > 1000000) return json(res, 400, { error: 'Максимум должен быть не меньше минимума' });
      limits[row.cells.A] = maximum;
      fs.writeFileSync(LIMITS_FILE, JSON.stringify(limits, null, 2));
      return json(res, 200, { ok: true });
    }
    if (req.method === 'POST' && url.pathname === '/api/users') {
      const input = await body(req);
      const login = String(input.login || '').trim().toLowerCase();
      const name = String(input.name || '').trim();
      const password = String(input.password || '');
      const role = input.role;
      if (!/^[a-z0-9_]{3,30}$/.test(login) || name.length < 2 || name.length > 80 || password.length < 8 || !['admin', 'staff'].includes(role)) return json(res, 400, { error: 'Проверьте имя, логин и пароль (не менее 8 символов)' });
      if (users.some(u => u.login === login)) return json(res, 409, { error: 'Логин уже занят' });
      users.push({ login, name, role, ...hash(password) });
      saveUsers();
      return json(res, 201, { ok: true });
    }
    if (req.method === 'DELETE' && url.pathname === '/api/users') {
      const input = await body(req);
      const login = String(input.login || '');
      if (login === 'admin' || login === user.login) return json(res, 400, { error: 'Эту запись удалить нельзя' });
      const before = users.length;
      users = users.filter(u => u.login !== login);
      if (before === users.length) return json(res, 404, { error: 'Пользователь не найден' });
      for (const [token, session] of sessions) if (session.login === login) sessions.delete(token);
      saveUsers();
      return json(res, 200, { ok: true });
    }
    return json(res, 404, { error: 'Не найдено' });
  } catch (error) { console.error(error); return json(res, 500, { error: 'Ошибка сервера' }); }
});
server.listen(PORT, SITE_HOST, () => console.log(`Пекарня Хлебник: http://${SITE_HOST}:${PORT}`));
