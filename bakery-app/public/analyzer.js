'use strict';
(() => {
  const el = id => document.getElementById(id);
  const fmt = n => new Intl.NumberFormat('ru-RU', {maximumFractionDigits:2}).format(n);
  const rub = n => fmt(n) + ' ₽';
  let catalog = null;
  const today = new Date();
  el('dailyDate').value = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`;
  const item = (text, list) => { const li=document.createElement('li'); li.textContent=text; list.append(li); };
  function section(title, lines) {
    const wrap=document.createElement('section'); wrap.className='report-section';
    const h=document.createElement('h3'); h.textContent=title; wrap.append(h);
    const list=document.createElement('ul'); (lines.length?lines:['Данных для расчёта нет.']).forEach(x=>item(x,list)); wrap.append(list); return wrap;
  }
  function fillItems() {
    if (!catalog) return;
    const stock=el('dailyStockItem'); stock.replaceChildren();
    const source=el('dailyLocation').value==='Склад' ? catalog.ingredients : catalog.products;
    for (const p of source) { const opt=document.createElement('option'); opt.value=p.name; opt.textContent=p.name; stock.append(opt); }
    fillMin();
  }
  function fillMin() {
    const input=el('dailyStockForm').elements.min;
    const source=catalog?.sourceStock.find(x=>x.name===el('dailyStockItem').value);
    input.value=el('dailyLocation').value==='Склад' && source?.min != null ? String(source.min) : '';
  }
  function render(report,closed,rootId='dailyReport') {
    const root=el(rootId); root.replaceChildren();
    const h=document.createElement('h3'); h.textContent=`Отчёт за ${report.date}`; root.append(h);
    const meta=document.createElement('p'); meta.className='muted'; meta.textContent=closed ? `День закрыт; отчёт сохранён ${new Date(closed.savedAt).toLocaleString('ru-RU')}. Новые записи требуют повторного закрытия.` : 'Предварительный отчёт; завершите день для сохранения.'; root.append(meta);
    const source=document.createElement('p'); source.className='notice'; source.textContent=report.sourceNote; root.append(source);
    root.append(section('1. Остаток на конец дня',[
      ...report.low.map(x=>`${x.location}: ${x.name} — остаток ${fmt(x.qty)} ${x.unit}, минимум ${fmt(x.min)} ${x.unit}, нехватка ${fmt(x.gap)} ${x.unit}.`),
      ...(report.low.length?[]:[report.stock.length ? 'Позиции ниже минимума не выявлены среди доступных остатков; полноту снимка нужно проверить.' : 'Остатки за выбранный день не внесены. Сравнение с нормой невозможно.']),
      ...report.shortShelf.map(x=>`Короткий срок годности: ${x.name} — ${fmt(x.qty)} ${x.unit} на витрине, срок ${fmt(x.shelfHours)} ч. ${x.note}.`)
    ]));
    root.append(section('2. Что лучше всего продавалось',[
      ...report.top.map((x,i)=>`${i+1}. ${x.name}: ${fmt(x.qty)} шт${x.revenueKnown ? `, выручка ${rub(x.revenue)}` : '; выручка не указана'}.`),
      ...(report.top.length?[]:['Дневных продаж нет; недельные сводки Excel не подменяют продажи этого дня.']),
      ...report.marginLeaders.map(x=>`Маржинальность по каталогу: ${x.name} — ${fmt(x.margin)}% (цена ${rub(x.price)}, себестоимость ${rub(x.cost)}).${report.top.length?' Среди проданных за день.':' Продаж за день нет.'}`),
      'Быстрое вымывание с витрины нельзя оценить без начального и конечного остатка витрины.'
    ]));
    root.append(section('3. В какой промежуток продавалось больше всего', report.peaks.length
      ? report.peaks.map(x=>`${x.interval}: ${fmt(x.qty)} шт. Пик сформировали ${x.products.map(p=>`${p.name} (${fmt(p.qty)} шт)`).join(', ')}.`)
      : ['Время продаж не указано. Определить часы и товары пикового спроса нельзя.','Будни и выходные нельзя сравнить по данным одного дня.']));
    root.append(section('4. Что стоит закупать больше', report.procurement.length
      ? report.procurement.map(x=>`${x.priority}: ${x.name} — не менее ${fmt(x.minGap)} ${x.unit} до нормы${x.dailyRecipeNeed === null ? '' : `; ориентир ${fmt(x.suggested)} ${x.unit} с учётом ${fmt(x.dailyRecipeNeed)} ${x.unit} рецептурной нагрузки`}. Основание: ${x.basis}.`)
      : ['Недостаточно данных для списка дозакупки либо дефицита на складе нет.']));
    root.append(section('Чего не хватает в данных',report.missing));
    const end=document.createElement('p'); end.className='notice'; end.textContent=`План на следующую смену: ${report.conclusion}`; root.append(end);
  }
  async function report(close=false) {
    try { el('dailyMessage').textContent=''; const date=el('dailyDate').value;
      const url=close?'/api/daily/close':`/api/daily/report?date=${encodeURIComponent(date)}`;
      const data=await api(url,close?{method:'POST',body:JSON.stringify({date})}:{}); render(data.report,data.closed);
    } catch(e) { el('dailyMessage').textContent=e.message; }
  }
  async function demo() {
    try {const state=await api('/api/demo/state');el('demoStatus').textContent=state.running?'Тестовый поток работает: событие каждые 5 секунд.':'Тестовый поток остановлен.';
      const metric=(label,value)=>{const box=document.createElement('div');box.className='insight';const strong=document.createElement('strong');strong.textContent=value;const span=document.createElement('span');span.textContent=label;box.append(strong,span);return box;};
      el('demoMetrics').replaceChildren(
        metric('Тестовая выручка',rub(state.totals.revenue)),
        metric('Продано в тесте',`${fmt(state.totals.units)} шт`),
        metric('Тестовых операций',fmt(state.totals.transactions)),
        metric('Осталось на тестовой витрине',state.stock.length?`${fmt(state.totals.remaining)} шт`:'—'),
        metric('Ниже тестового минимума',`${fmt(state.totals.belowMin)} поз.`)
      );
      const stock=el('demoStock');stock.replaceChildren();for(const x of state.stock){const row=document.createElement('tr');for(const value of [x.name,`${fmt(x.sold)} шт`,`${fmt(x.qty)} шт`,x.min==null?'—':`${fmt(x.min)} шт`,x.qty===0?'Закончилось':x.min!=null&&x.qty<x.min?'Ниже минимума':'В норме']){const cell=document.createElement('td');cell.textContent=value;row.append(cell);}stock.append(row);}
      const list=el('demoEvents');list.replaceChildren();for(const x of state.events){const p=document.createElement('p');p.textContent=`Тест: ${x.time} · ${x.name} · ${fmt(x.qty)} шт · ${rub(x.revenue)}`;list.append(p);}
      if(state.events.length) render(state.report,null,'demoReport');else el('demoReport').replaceChildren();
    }catch(error){el('demoStatus').textContent=error.message;}
  }
  document.addEventListener('bakery:ready',async e=>{ try {catalog=await api('/api/daily/catalog');fillItems();await report();await demo();const admin=e.detail.role==='admin';el('demoStart').hidden=!admin;el('demoStop').hidden=!admin;}catch(error){el('dailyMessage').textContent=error.message;} });
  document.addEventListener('bakery:changed',e=>{ if(e.detail.mode==='demo') demo();else if(e.detail.date===el('dailyDate').value) report(); });
  el('dailyLocation').addEventListener('change',fillItems);
  el('dailyStockItem').addEventListener('change',fillMin);
  el('dailyDate').addEventListener('change',()=>report());
  el('makeDailyReport').addEventListener('click',()=>report());
  el('closeDailyReport').addEventListener('click',()=>report(true));
  el('demoStart').addEventListener('click',async()=>{try{await api('/api/demo/start',{method:'POST'});await demo();}catch(error){el('demoStatus').textContent=error.message;}});
  el('demoStop').addEventListener('click',async()=>{try{await api('/api/demo/stop',{method:'POST'});await demo();}catch(error){el('demoStatus').textContent=error.message;}});
  for (const [formId,type] of [['dailyStockForm','stock']]) {
    el(formId).addEventListener('submit',async e=>{e.preventDefault();try {
      const values=Object.fromEntries(new FormData(e.target));
      await api('/api/daily/entry',{method:'POST',body:JSON.stringify({...values,type,date:el('dailyDate').value})});
      el('dailyMessage').textContent='Запись сохранена.';
      e.target.elements.qty.value='';
      await report();
    }catch(error){el('dailyMessage').textContent=error.message;} });
  }
})();
