'use strict';

const sheet = (book, name) => book.find(x => x.name === name);
const rows = (book, name) => sheet(book, name)?.rows.filter(x => x.number >= 5) || [];
const number = value => typeof value === 'number' && Number.isFinite(value) ? value : null;
const round = value => Math.round(value * 100) / 100;

function catalog(book) {
  return {
    products: rows(book, '01_Товары').filter(r => r.cells.B).map(r => ({ id:r.cells.A, name:r.cells.B, shelfHours:number(r.cells.G), price:number(r.cells.E), category:r.cells.D })),
    margins: rows(book, 'Ассортимент_и_маржа').filter(r => r.cells.B).flatMap(r => {
      const price=number(r.cells.C), cost=number(r.cells.D);
      return price !== null && price > 0 && cost !== null ? [{name:r.cells.B,price,cost,margin:round((price-cost)/price*100)}] : [];
    }),
    ingredients: rows(book, '04_Ингредиенты').filter(r => r.cells.B).map(r => ({ id:r.cells.A, name:r.cells.B, unit:r.cells.C })),
    sourceStock: rows(book, '06_Склад').filter(r => r.cells.A).map(r => ({ name:r.cells.A, unit:r.cells.B, qty:number(r.cells.C), min:number(r.cells.D) }))
  };
}

function currentStock(daily, date) {
  const state = new Map();
  for (const entry of daily.filter(x => x.date === date)) {
    if (entry.type === 'stock') {
      state.set(`${entry.location}|${entry.name}`, { ...entry });
    } else if (entry.type === 'sale') {
      const key = `Витрина|${entry.name}`;
      const item = state.get(key);
      if (item) state.set(key, { ...item, qty:round(item.qty-entry.qty), source:'Автоматически после продаж' });
    }
  }
  return [...state.values()];
}

function analyze(book, daily, date, limits) {
  const cat = catalog(book);
  const records = daily.filter(x => x.date === date);
  const sales = records.filter(x => x.type === 'sale');
  const stock = currentStock(daily,date);
  const stockByKey = new Map(stock.map(x => [`${x.location}|${x.name}`, x]));
  const sourceDate = '2026-11-30';
  const sourceStock = date === sourceDate
    ? cat.sourceStock.map(x => ({ ...x, location:'Склад', source:'Excel: снимок на 30.11.2026' })) : [];
  const allStock = [...sourceStock.filter(x => !stockByKey.has(`${x.location}|${x.name}`)), ...stockByKey.values()];
  const missing = [];
  if (!allStock.length) missing.push('Нет остатков склада и витрины на выбранную дату. Годовой снимок Excel нельзя считать остатком другого дня.');
  if (!allStock.some(x => x.location === 'Витрина')) missing.push('Остатки витрины за день не указаны.');
  if (!sales.length) missing.push('Дневных продаж нет: лист «14_Продажи» содержит недельные сводки, а не продажи конкретного дня.');
  if (!sales.some(x => x.time)) missing.push('Время отдельных продаж не указано — часы пикового спроса определить нельзя.');
  else if (sales.some(x => !x.time)) missing.push('Время указано не для всех продаж; пик по часам рассчитан только по записям со временем.');
  if (sales.some(x => number(x.revenue) === null)) missing.push('Выручка указана не для всех дневных продаж; рейтинг по выручке неполный, используется количество.');
  const low = allStock.filter(x => number(x.qty) !== null && number(x.min) !== null && x.qty < x.min)
    .map(x => ({ location:x.location, name:x.name, qty:x.qty, min:x.min, gap:round(x.min-x.qty), unit:x.unit, source:x.source || 'Дневная запись' }));
  const missingMin = allStock.filter(x => number(x.min) === null).map(x => `${x.location}: ${x.name}`);
  if (missingMin.length) missing.push(`Минимальная норма не указана: ${missingMin.join(', ')}.`);
  const sold = new Map();
  for (const x of sales) {
    const item = sold.get(x.name) || { name:x.name, qty:0, revenue:0, revenueKnown:true };
    item.qty += x.qty;
    if (number(x.revenue) === null) item.revenueKnown = false; else item.revenue += x.revenue;
    sold.set(x.name,item);
  }
  const top = [...sold.values()].map(x => ({...x, qty:round(x.qty), revenue:round(x.revenue)})).sort((a,b) => b.qty-a.qty).slice(0,5);
  const marginLeaders = cat.margins.filter(x => !sales.length || sold.has(x.name)).sort((a,b)=>b.margin-a.margin).slice(0,5);
  const byHour = new Map();
  for (const x of sales.filter(x => x.time)) {
    const hour = x.time.slice(0,2)+':00–'+String(Number(x.time.slice(0,2))+1).padStart(2,'0')+':00';
    const h = byHour.get(hour) || { interval:hour, qty:0, products:new Map() };
    h.qty += x.qty; h.products.set(x.name, (h.products.get(x.name)||0)+x.qty); byHour.set(hour,h);
  }
  const peaks = [...byHour.values()].sort((a,b) => b.qty-a.qty).slice(0,3).map(h => ({ interval:h.interval, qty:round(h.qty), products:[...h.products.entries()].sort((a,b)=>b[1]-a[1]).slice(0,3).map(([name,qty])=>({name,qty:round(qty)})) }));
  const shortShelf = allStock.filter(x => x.location === 'Витрина' && x.qty > 0).flatMap(x => {
    const p = cat.products.find(p => p.name === x.name);
    return p && p.shelfHours !== null && p.shelfHours <= 24 ? [{name:x.name, qty:x.qty, unit:x.unit, shelfHours:p.shelfHours, note:'Остаток есть; дата изготовления не указана, риск списания не подтверждён'}] : [];
  });
  if (!allStock.some(x=>x.location==='Витрина')) missing.push('Срок годности изделий есть в каталоге, но без остатка и даты изготовления нельзя оценить риск списания.');
  const recipes = rows(book, '05_Состав_рецептов');
  const productByName = new Map(cat.products.map(p => [p.name,p]));
  const ingredientById = new Map(cat.ingredients.map(i => [i.id,i]));
  const demand = new Map();
  for (const sale of sales) {
    const product = productByName.get(sale.name); if (!product) continue;
    for (const r of recipes.filter(r => r.cells.A === product.id)) {
      const ingredient = ingredientById.get(r.cells.B), perUnit = number(r.cells.E);
      if (!ingredient || perUnit === null) continue;
      demand.set(ingredient.name, round((demand.get(ingredient.name)||0) + perUnit * sale.qty));
    }
  }
  const procurement = low.filter(x => x.location === 'Склад').map(x => {
    const dailyNeed = demand.get(x.name) ?? null;
    const suggested = dailyNeed === null ? x.gap : round(x.gap + dailyNeed);
    return {name:x.name, unit:x.unit, qty:x.qty, min:x.min, minGap:x.gap, dailyRecipeNeed:dailyNeed, suggested, priority:'Срочно в ближайшую поставку', basis:dailyNeed === null ? 'До минимума; дневная рецептурная нагрузка неизвестна' : 'До минимума + нагрузка одного дня при повторении сегодняшних продаж'};
  });
  if (!sales.length) missing.push('План увеличения закупки из-за роста спроса недоступен: нет дневного темпа и сравнения нескольких дней.');
  if (!marginLeaders.length) missing.push('Для расчёта маржинальности не хватает цены или себестоимости в листе ассортимента.');
  return {date, sourceDate, stock:allStock, low, shortShelf, top, marginLeaders, peaks, procurement, missing, salesCount:sales.length, sourceNote:'Годовой складской снимок относится только к 30.11.2026. Лист продаж содержит недельные суммы без времени.', conclusion: procurement.length ? 'Проверить дефицитные позиции и согласовать ближайшую поставку. Дневные продажи и остаток витрины нужны для точного плана следующей смены.' : 'Проверить полноту дневных записей перед решением о закупке и выпуске на следующую смену.'};
}
module.exports = { catalog, analyze, currentStock };
