    const STORAGE_KEY = 'hlebnik_bakery1_unified_v3';
    const USERS_KEY = 'hlebnik_bakery1_users_v1';
    const SESSION_KEY = 'hlebnik_bakery1_session_v1';

    const DEFAULT_DATA = {
      inventory: [
        { name: 'Мука пшеничная в/с', qty: 120, min: 50, max: 150, unit: 'кг', sold: 38, unitPrice: 110 },
        { name: 'Масло сливочное 82.5%', qty: 4, min: 15, max: 30, unit: 'кг', sold: 11, unitPrice: 950 },
        { name: 'Сыр сулугуни рассольный', qty: 18, min: 10, max: 25, unit: 'кг', sold: 9, unitPrice: 820 },
        { name: 'Дрожжи прессованные', qty: 3, min: 5, max: 12, unit: 'кг', sold: 4, unitPrice: 240 },
        { name: 'Кофе зерновой 100% арабика', qty: 4, min: 8, max: 16, unit: 'кг', sold: 6, unitPrice: 2400 },
        { name: 'Молоко цельное 3.2%', qty: 16, min: 20, max: 40, unit: 'л', sold: 24, unitPrice: 140 },
        { name: 'Корица молотая Цейлон', qty: 4, min: 2, max: 5, unit: 'кг', sold: 1.5, unitPrice: 1200 },
        { name: 'Яйцо куриное С0', qty: 180, min: 120, max: 240, unit: 'шт', sold: 95, unitPrice: 25 }
      ],
      periods: {
        day: {
          label: 'День',
          headerNote: 'День • Смена',
          subtitle: 'Контроль запасов Пекарни №1, движение товара и финансовые операции за день.',
          money: { revenue: 64200, expense: 23800 },
          goods: { incoming: 310, outgoing: 284, unit: 'ед.' },
          logs: [
            {
              title: 'Выручка за смену • Пекарня №1',
              time: 'Сегодня, 20:30',
              desc: 'Закрытие смены: выручка +64 200 ₽, расход на продукты/смену 23 800 ₽.'
            },
            {
              title: 'Приёмка продукции и сырья',
              time: 'Сегодня, 08:15',
              desc: 'Принято 310 ед. товара, списано и реализовано 284 ед.'
            }
          ]
        },
        week: {
          label: 'Неделя',
          headerNote: 'Неделя • 7 дней',
          subtitle: 'Недельная сводка Пекарни №1: выручка, закупки, движение товара и состояние склада.',
          money: { revenue: 448500, expense: 167200 },
          goods: { incoming: 2180, outgoing: 2045, unit: 'ед.' },
          logs: [
            {
              title: 'Итог недели • Пекарня №1',
              time: 'Текущая неделя',
              desc: 'Выручка 448 500 ₽, расходы на закупки и смену 167 200 ₽.'
            },
            {
              title: 'Недельный оборот товара',
              time: 'Текущая неделя',
              desc: 'Приход 2 180 ед., реализовано и списано 2 045 ед.'
            }
          ]
        },
        month: {
          label: 'Месяц',
          headerNote: 'Месяц • Накопительно',
          subtitle: 'Сводка за месяц по Пекарне №1: деньги, приход/расход товара и остатки.',
          money: { revenue: 1895000, expense: 712000 },
          goods: { incoming: 9250, outgoing: 8790, unit: 'ед.' },
          logs: [
            {
              title: 'Итог месяца • Пекарня №1',
              time: 'Текущий месяц',
              desc: 'Суммарная выручка 1 895 000 ₽, расходы 712 000 ₽.'
            },
            {
              title: 'Товарный оборот за месяц',
              time: 'Текущий месяц',
              desc: 'Приход 9 250 ед., списано/реализовано 8 790 ед.'
            }
          ]
        },
        quarter: {
          label: 'Квартальный отчёт',
          headerNote: 'Квартал • 3 месяца',
          subtitle: 'Квартальный отчёт Пекарни №1: итоговая выручка, расходы, маржа и оборот товара за 3 месяца.',
          money: { revenue: 5640000, expense: 2115000 },
          goods: { incoming: 27800, outgoing: 26490, unit: 'ед.' },
          logs: [
            {
              title: 'Квартальный отчёт • Пекарня №1',
              time: 'Текущий квартал',
              desc: 'Выручка 5 640 000 ₽ при расходах 2 115 000 ₽ (чистый итог 3 525 000 ₽).'
            },
            {
              title: 'Квартальное движение товара',
              time: 'Текущий квартал',
              desc: 'Приход 27 800 ед., расход/реализация 26 490 ед.'
            }
          ]
        }
      }
    };

    const state = {
      data: null,
      users: [],
      currentUser: null,
      period: 'day',
      search: '',
      showLowOnly: false,
      deferredInstallPrompt: null
    };

    function renderAuthState() {
      const overlay = document.getElementById('authOverlay');
      const chip = document.getElementById('currentUserChip');
      const staffPanel = document.getElementById('staffAccessPanel');
      const resetBtn = document.getElementById('resetDataBtn');

      if (!state.currentUser) {
        overlay.classList.remove('hidden');
        chip.textContent = '👤 Не выполнен вход';
        if (staffPanel) staffPanel.style.display = 'none';
        if (resetBtn) resetBtn.style.display = 'none';
        return;
      }

      overlay.classList.add('hidden');
      const roleLabel = state.currentUser.role === 'admin' ? 'Управляющий' : 'Сотрудник';
      chip.textContent = `👤 ${state.currentUser.name} (${roleLabel})`;

      if (staffPanel) {
        staffPanel.style.display = state.currentUser.role === 'admin' ? 'block' : 'none';
      }
      if (resetBtn) {
        resetBtn.style.display = state.currentUser.role === 'admin' ? 'inline-block' : 'none';
      }
      renderStaffList();
    }

    function renderStaffList() {
      const listEl = document.getElementById('staffList');
      if (!listEl) return;

      listEl.innerHTML = state.users.map((u, idx) => {
        const roleText = u.role === 'admin' ? 'Управляющий' : 'Сотрудник смены';
        const canDelete = u.login !== 'admin' && (!state.currentUser || u.login !== state.currentUser.login);
        return `
          <div class="staff-row">
            <div>
              <strong>${escapeHtml(u.name)} (${escapeHtml(u.login)})</strong>
              <span>${roleText}</span>
            </div>
            ${canDelete ? `<button type="button" class="staff-del-btn" data-staff-idx="${idx}">Удалить</button>` : '<span style="color:var(--green-ok);font-weight:700;">Активен</span>'}
          </div>
        `;
      }).join('');
    }

    function cloneDefaultData() {
      return JSON.parse(JSON.stringify(DEFAULT_DATA));
    }

    function loadSavedData() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return cloneDefaultData();
        const parsed = JSON.parse(raw);
        if (!parsed || !parsed.inventory || !parsed.periods || !parsed.periods.week || !parsed.periods.quarter) {
          return cloneDefaultData();
        }
        parsed.inventory.forEach((item, index) => {
          if (!Number.isFinite(item.max) || item.max < item.min) item.max = Math.max(item.min, DEFAULT_DATA.inventory[index]?.max ?? item.min * 2);
        });
        return parsed;
      } catch {
        return cloneDefaultData();
      }
    }

    function saveData() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state.data));
      } catch (e) {
        console.warn('Не удалось сохранить данные в localStorage:', e);
      }
    }

    function debounce(fn, delayMs = 150) {
      let timerId = null;
      return (...args) => {
        clearTimeout(timerId);
        timerId = setTimeout(() => fn(...args), delayMs);
      };
    }

    function escapeHtml(value) {
      return String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
    }

    function formatRub(val) {
      return `${Math.round(val).toLocaleString('ru-RU')} ₽`;
    }

    function formatQty(val) {
      return Number.isInteger(val) ? String(val) : Number(val.toFixed(2)).toString();
    }

    function getPeriodSummary() {
      const periodObj = state.data.periods[state.period] || state.data.periods.day;
      const m = periodObj.money || { revenue: 0, expense: 0 };
      const g = periodObj.goods || { incoming: 0, outgoing: 0, unit: 'ед.' };

      const stockAll = state.data.inventory || [];
      const okCount = stockAll.filter(item => item.qty >= item.min).length;
      const deficits = stockAll
        .filter(item => item.qty < item.min)
        .sort((a, b) => (b.min - b.qty) / b.min - (a.min - a.qty) / a.min);

      return {
        label: periodObj.label,
        headerNote: periodObj.headerNote,
        subtitle: periodObj.subtitle,
        revenue: m.revenue,
        expense: m.expense,
        net: m.revenue - m.expense,
        incoming: g.incoming,
        outgoing: g.outgoing,
        goodsUnit: g.unit || 'ед.',
        stockTotal: stockAll.length,
        okCount,
        deficits,
        logs: periodObj.logs || []
      };
    }

    function renderStatsAndKPIs(summary) {
      document.getElementById('headerPeriodLabel').textContent = summary.headerNote;
      document.getElementById('syncPeriodBadge').textContent = `Отчёт: ${summary.label}`;
      document.getElementById('entryPeriodHint').textContent = summary.label;
      document.getElementById('mainSubtitle').textContent = summary.subtitle;

      document.getElementById('statMoney').textContent = formatRub(summary.revenue);
      document.getElementById('statMoneySub').textContent = `расход: ${formatRub(summary.expense)}`;
      document.getElementById('statGoods').textContent =
        `${(summary.incoming + summary.outgoing).toLocaleString('ru-RU')} ${summary.goodsUnit}`;
      document.getElementById('statGoodsSub').textContent =
        `приход ${summary.incoming.toLocaleString('ru-RU')} / расход ${summary.outgoing.toLocaleString('ru-RU')}`;
      document.getElementById('statStockOk').textContent = `${summary.okCount} / ${summary.stockTotal}`;
      document.getElementById('statLow').textContent = `${summary.deficits.length} поз.`;

      document.getElementById('kpiRevenue').textContent = formatRub(summary.revenue);
      document.getElementById('kpiRevenueNote').textContent = `Пекарня №1 • ${summary.label}`;
      document.getElementById('kpiExpense').textContent = formatRub(summary.expense);
      document.getElementById('kpiExpenseNote').textContent = `Закупки и расходы (${summary.label})`;
      document.getElementById('kpiGoodsFlow').textContent =
        `+${summary.incoming.toLocaleString('ru-RU')} / -${summary.outgoing.toLocaleString('ru-RU')}`;
      document.getElementById('kpiNet').textContent = formatRub(summary.net);
      document.getElementById('kpiNetNote').textContent =
        summary.net >= 0 ? 'Положительный баланс периода' : 'Превышение расходов над выручкой';
    }

    function renderProactiveAI(summary) {
      document.getElementById('aiScopeLabel').textContent = `Обновляется автоматически • ${summary.label}`;
      document.getElementById('aiMissingCountBadge').textContent = `${summary.deficits.length} поз.`;

      const missingCard = document.getElementById('aiMissingCard');
      const missingContent = document.getElementById('aiMissingContent');

      if (summary.deficits.length === 0) {
        missingCard.classList.remove('alert-card');
        missingContent.innerHTML =
          '<div class="ai-ok-note">✅ Все позиции склада выше минимальной нормы. Дефицита нет.</div>';
      } else {
        missingCard.classList.add('alert-card');
        missingContent.innerHTML = `
          <div class="ai-missing-pills">
            ${summary.deficits.map(d => {
              const need = formatQty(d.min - d.qty);
              return `<span class="ai-missing-pill">${escapeHtml(d.name)}: не хватает ${need} ${d.unit}</span>`;
            }).join('')}
          </div>
        `;
      }

      const marginPct = summary.revenue > 0 ? Math.max(0, Math.round((summary.net / summary.revenue) * 100)) : 0;
      const expensePct = summary.revenue > 0 ? Math.min(100, Math.round((summary.expense / summary.revenue) * 100)) : 0;
      const ringPct = Math.min(100, marginPct);

      document.getElementById('aiFinanceCard').innerHTML = `
        <div class="ai-card-title">
          <span>💎 Финансы и маржа</span>
          <span class="ai-pill-tag">${summary.label}</span>
        </div>

        <div class="ai-finance-hero">
          <div>
            <div class="ai-big-metric">${formatRub(summary.net)}</div>
            <div class="ai-metric-caption">Чистая прибыль • расходы ${expensePct}%</div>
          </div>
          <div class="margin-ring" style="--pct: ${ringPct};" title="Маржинальность ${marginPct}%">
            <div class="margin-ring-inner">
              <strong>${marginPct}%</strong>
              <span>маржа</span>
            </div>
          </div>
        </div>

        <div class="ai-split-bar" title="Доля прибыли и расходов в выручке">
          <div class="ai-split-margin" style="width:${ringPct}%"></div>
          <div class="ai-split-expense" style="width:${expensePct}%"></div>
        </div>

        <div class="ai-mini-stats">
          <div class="ai-mini-box">
            <span>Выручка</span>
            <strong>${formatRub(summary.revenue)}</strong>
          </div>
          <div class="ai-mini-box">
            <span>Расходы</span>
            <strong>${formatRub(summary.expense)}</strong>
          </div>
        </div>
      `;

      const maxGoods = Math.max(1, summary.incoming, summary.outgoing);
      const inPct = Math.min(100, Math.round((summary.incoming / maxGoods) * 100));
      const outPct = Math.min(100, Math.round((summary.outgoing / maxGoods) * 100));
      const goodsDiff = summary.incoming - summary.outgoing;
      const turnoverPct = summary.incoming > 0 ? Math.round((summary.outgoing / summary.incoming) * 100) : 0;
      const deltaLabel = goodsDiff >= 0
        ? `+${goodsDiff.toLocaleString('ru-RU')} ${summary.goodsUnit} в запас`
        : `${goodsDiff.toLocaleString('ru-RU')} ${summary.goodsUnit} со склада`;

      document.getElementById('aiGoodsCard').innerHTML = `
        <div class="ai-card-title">
          <span>📦 Оборот товара</span>
          <span class="ai-pill-tag">Реализация ${turnoverPct}%</span>
        </div>

        <div class="goods-flow-visual">
          <div class="goods-flow-row">
            <div class="goods-flow-label">
              <span>Приход на точку</span>
              <strong>+${summary.incoming.toLocaleString('ru-RU')} ${summary.goodsUnit}</strong>
            </div>
            <div class="goods-flow-track">
              <div class="goods-flow-in" style="width:${inPct}%"></div>
            </div>
          </div>

          <div class="goods-flow-row">
            <div class="goods-flow-label">
              <span>Расход / продано</span>
              <strong>−${summary.outgoing.toLocaleString('ru-RU')} ${summary.goodsUnit}</strong>
            </div>
            <div class="goods-flow-track">
              <div class="goods-flow-out" style="width:${outPct}%"></div>
            </div>
          </div>
        </div>

        <div class="goods-delta-badge">
          <span style="color:#cbbeb5;">Баланс движения:</span>
          <strong style="color:${goodsDiff >= 0 ? '#7ee294' : '#ff9f7f'};">${deltaLabel}</strong>
        </div>
      `;
    }

    function renderInventoryAndLogs(summary) {
      const search = state.search.trim().toLowerCase();
      const tbody = document.getElementById('inventoryBody');
      const deficitList = document.getElementById('deficitList');
      const logList = document.getElementById('supplyLogList');

      if (summary.deficits.length === 0) {
        deficitList.innerHTML =
          '<div class="deficit-item"><strong>Все остатки в норме</strong><div class="deficit-meta">Закупка для Пекарни №1 не требуется</div></div>';
      } else {
        deficitList.innerHTML = summary.deficits.map(item => {
          const need = formatQty(item.min - item.qty);
          return `
            <div class="deficit-item">
              <div class="deficit-item-top">
                <strong>${escapeHtml(item.name)}</strong>
                <span class="deficit-need">+${need} ${item.unit}</span>
              </div>
              <div class="deficit-meta">Остаток: ${formatQty(item.qty)} из ${item.min} ${item.unit}</div>
            </div>
          `;
        }).join('');
      }

      const indexedStock = (state.data.inventory || []).map((item, idx) => ({ item, idx }));
      const filteredStock = indexedStock.filter(({ item }) => {
        const matchSearch = !search || item.name.toLowerCase().includes(search);
        const matchLow = !state.showLowOnly || item.qty < item.min;
        return matchSearch && matchLow;
      });

      if (filteredStock.length === 0) {
        tbody.innerHTML =
          '<tr><td colspan="6" style="text-align:center; color: var(--text-muted); padding: 24px;">Позиций не найдено</td></tr>';
      } else {
        tbody.innerHTML = filteredStock.map(({ item, idx }) => {
          const isLow = item.qty < item.min;
          const isHigh = item.qty > item.max;
          const need = isLow ? formatQty(item.min - item.qty) : 0;
          const percent = item.max > 0 ? Math.min(100, Math.round((item.qty / item.max) * 100)) : 100;

          return `
            <tr>
              <td><strong>${escapeHtml(item.name)}</strong></td>
              <td>
                <div class="qty-controls">
                  <button type="button" class="qty-btn" data-idx="${idx}" data-delta="-1" title="Уменьшить остаток">−</button>
                  <strong>${formatQty(item.qty)} ${item.unit}</strong>
                  <button type="button" class="qty-btn" data-idx="${idx}" data-delta="1" title="Увеличить остаток">+</button>
                </div>
                <div class="progress-wrap">
                  <div class="progress-fill ${isLow ? 'low-bar' : isHigh ? 'high-bar' : 'ok-bar'}" style="width: ${percent}%"></div>
                </div>
              </td>
              <td style="color: var(--text-muted);">${item.min} ${item.unit}</td>
              <td><input class="limit-input" type="number" min="${item.min}" step="any" value="${item.max}" data-max-idx="${idx}" aria-label="Максимальный остаток для ${escapeHtml(item.name)}"> ${item.unit}</td>
              <td>
                <span class="status-pill ${isLow ? 'low' : isHigh ? 'high' : 'ok'}">
                  ${isLow ? '● Не хватает' : isHigh ? '● Сверх нормы' : '● В норме'}
                </span>
              </td>
              <td>
                ${isLow
                  ? `<strong style="color: var(--terracotta);">+${need} ${item.unit}</strong>`
                  : isHigh ? `<strong style="color:var(--honey-hover);">+${formatQty(item.qty - item.max)} ${item.unit} сверх нормы</strong>` : '<span style="color: var(--text-muted);">—</span>'}
              </td>
            </tr>
          `;
        }).join('');
      }

      const filteredLogs = summary.logs.filter(entry => {
        if (!search) return true;
        return (
          entry.title.toLowerCase().includes(search) ||
          entry.desc.toLowerCase().includes(search)
        );
      });

      logList.innerHTML = filteredLogs.map(entry => `
        <div class="log-entry">
          <div class="log-entry-head">
            <span>${escapeHtml(entry.title)}</span>
            <span class="log-entry-time">${escapeHtml(entry.time)}</span>
          </div>
          <div class="log-entry-desc">${escapeHtml(entry.desc)}</div>
        </div>
      `).join('');
    }

    function applyItemSaleOrExpense(itemIdx, soldQty, customRevenue = null) {
      const item = state.data.inventory[itemIdx];
      if (!item || !Number.isFinite(soldQty) || soldQty <= 0 || item.qty <= 0) return;

      if (soldQty > item.qty) { alert(`Недостаточно остатка: ${formatQty(item.qty)} ${item.unit}`); return; }
      const actualSold = soldQty;
      item.qty = Number(Math.max(0, item.qty - actualSold).toFixed(2));
      item.sold = Number(((item.sold || 0) + actualSold).toFixed(2));

      const periodObj = state.data.periods[state.period];
      periodObj.goods.outgoing = Number(((periodObj.goods.outgoing || 0) + actualSold).toFixed(2));

      const addedRev = (customRevenue !== null && Number.isFinite(customRevenue) && customRevenue > 0)
        ? customRevenue
        : 0;
      if (addedRev > 0) {
        periodObj.money.revenue += addedRev;
      }

      const now = new Date();
      const who = state.currentUser ? ` • ${state.currentUser.name}` : '';
      const timeStr = `Сегодня, ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}${who}`;
      const revText = addedRev > 0 ? `, выручка +${formatRub(addedRev)}` : '';
      periodObj.logs.unshift({
        title: `Продано/списано: ${item.name} (−${formatQty(actualSold)} ${item.unit})${revText}`,
        time: timeStr,
        desc: `Остаток на складе: ${formatQty(item.qty)} ${item.unit} (всего продано/списано: ${formatQty(item.sold)} ${item.unit}).`
      });

      saveData();
      renderAll();
    }

    function buildPlainReportText(summary) {
      const lines = [
        `ОТЧЁТ • Пекарня №1 (${summary.label})`,
        `Выручка: ${formatRub(summary.revenue)} | Расход: ${formatRub(summary.expense)} | Чистый итог: ${formatRub(summary.net)}`,
        `Товарный оборот: приход +${summary.incoming} ${summary.goodsUnit}, расход/продано −${summary.outgoing} ${summary.goodsUnit}`,
        '',
        'ЧТО ПРОДАЛИ / СПИСАЛИ И ЧТО ОСТАЛОСЬ:',
        ...(state.data.inventory || []).map(it => {
          const sold = it.sold || 0;
          const rev = Math.round(sold * (it.unitPrice || 0));
          return `• ${it.name}: продано/списано ${formatQty(sold)} ${it.unit} (${formatRub(rev)}) | остаток: ${formatQty(it.qty)} ${it.unit} (мин. ${it.min} ${it.unit})`;
        })
      ];
      return lines.join('\n');
    }

    function renderSalesAndRemainsReport(summary) {
      const search = state.search.trim().toLowerCase();
      document.getElementById('salesReportHeading').textContent =
        `Отчёт: списано за всё время и текущий остаток • ${summary.label}`;

      const selectEl = document.getElementById('saleItemSelect');
      const targetSelectEl = document.getElementById('entryTargetItem');
      const optionsHtml = (state.data.inventory || []).map((it, i) =>
        `<option value="${i}">${escapeHtml(it.name)} (остаток: ${formatQty(it.qty)} ${it.unit})</option>`
      ).join('');
      if (selectEl) {
        const prevVal = selectEl.value;
        selectEl.innerHTML = optionsHtml;
        if (prevVal) selectEl.value = prevVal;
      }
      if (targetSelectEl) {
        const prevTarget = targetSelectEl.value;
        targetSelectEl.innerHTML = optionsHtml;
        if (prevTarget) targetSelectEl.value = prevTarget;
      }

      const items = (state.data.inventory || [])
        .map((item, idx) => ({ item, idx }))
        .filter(({ item }) => !search || item.name.toLowerCase().includes(search));

      const totalSoldPositions = items.filter(({ item }) => (item.sold || 0) > 0).length;
      const estimatedItemRevenue = items.reduce(
        (acc, { item }) => acc + (item.sold || 0) * (item.unitPrice || 0),
        0
      );
      const topSold = [...(state.data.inventory || [])]
        .sort((a, b) => ((b.sold || 0) * (b.unitPrice || 0)) - ((a.sold || 0) * (a.unitPrice || 0)))[0];

      document.getElementById('reportTotalsBox').innerHTML = `
        <div style="font-size:13px;font-weight:800;color:var(--espresso);">📊 Сводка отчёта (${summary.label})</div>
        <div class="sales-mini-row">
          <span>Позиций в движении / продаже:</span>
          <strong>${totalSoldPositions} из ${items.length}</strong>
        </div>
        <div class="sales-mini-row">
          <span>Потенциальная стоимость списанного:</span>
          <strong style="color:var(--green-ok);">${formatRub(estimatedItemRevenue)}</strong>
        </div>
        <div class="sales-mini-row">
          <span>Лидер продаж / списаний:</span>
          <strong>${topSold ? `${escapeHtml(topSold.name)} (${formatQty(topSold.sold || 0)} ${topSold.unit})` : '—'}</strong>
        </div>
      `;

      const bodyEl = document.getElementById('salesReportBody');
      if (!bodyEl) return;

      if (items.length === 0) {
        bodyEl.innerHTML =
          '<tr><td colspan="6" style="text-align:center;color:var(--text-muted);padding:20px;">Нет позиций по фильтру</td></tr>';
        return;
      }

      bodyEl.innerHTML = items.map(({ item, idx }) => {
        const sold = item.sold || 0;
        const rev = Math.round(sold * (item.unitPrice || 0));
        const isLow = item.qty < item.min;
        const stepVal = item.unit === 'кг' || item.unit === 'л' ? 0.5 : 1;

        return `
          <tr>
            <td><strong>${escapeHtml(item.name)}</strong></td>
            <td><span class="sold-pill">−${formatQty(sold)} ${item.unit}</span></td>
            <td>
              <strong style="color:${isLow ? 'var(--terracotta)' : 'var(--green-ok)'};">
                ${formatQty(item.qty)} ${item.unit}
              </strong>
            </td>
            <td style="color:var(--text-muted);">${item.min} ${item.unit}</td>
            <td><strong>${formatRub(rev)}</strong></td>
            <td>
              <button type="button" class="sell-btn" data-sell-idx="${idx}" data-sell-qty="${stepVal}" title="Продать/списать ${stepVal} ${item.unit}">
                −${stepVal} ${item.unit}
              </button>
            </td>
          </tr>
        `;
      }).join('');
    }

    function renderAnalytics(summary) {
      document.getElementById('analyticsHeading').textContent = `Финансы, маржа и оборот товара • ${summary.label}`;

      const maxMoney = Math.max(1, summary.revenue, summary.expense);
      const revPct = Math.min(100, Math.round((summary.revenue / maxMoney) * 100));
      const expPct = Math.min(100, Math.round((summary.expense / maxMoney) * 100));
      const netPct = Math.max(0, Math.min(100, Math.round((summary.net / maxMoney) * 100)));
      const marginPct = summary.revenue > 0 ? Math.round((summary.net / summary.revenue) * 100) : 0;
      const expenseRatio = summary.revenue > 0 ? Math.round((summary.expense / summary.revenue) * 100) : 0;

      document.getElementById('financeShowcaseCard').innerHTML = `
        <div class="showcase-card-head">
          <span class="showcase-card-title">💰 Финансы и маржинальность</span>
          <span class="showcase-pill">Маржа ${marginPct}%</span>
        </div>

        <div class="analytics-bars">
          <div class="analytics-bar-row">
            <div class="analytics-bar-head">
              <span>Выручка (${summary.label})</span>
              <span style="color:var(--green-ok);">${formatRub(summary.revenue)}</span>
            </div>
            <div class="analytics-track">
              <div class="analytics-fill-rev" style="width:${revPct}%"></div>
            </div>
          </div>

          <div class="analytics-bar-row">
            <div class="analytics-bar-head">
              <span>Расходы (${expenseRatio}% от выручки)</span>
              <span style="color:var(--terracotta);">${formatRub(summary.expense)}</span>
            </div>
            <div class="analytics-track">
              <div class="analytics-fill-exp" style="width:${expPct}%"></div>
            </div>
          </div>

          <div class="analytics-bar-row">
            <div class="analytics-bar-head">
              <span>Чистая прибыль</span>
              <span style="color:var(--accent-blue);">${formatRub(summary.net)}</span>
            </div>
            <div class="analytics-track">
              <div class="analytics-fill-net" style="width:${netPct}%"></div>
            </div>
          </div>
        </div>

        <div class="showcase-footer-note">
          <span>На каждый 1 ₽ расхода:</span>
          <strong>${summary.expense > 0 ? (summary.revenue / summary.expense).toFixed(2) : '0.00'} ₽ выручки</strong>
        </div>
      `;

      const maxGoods = Math.max(1, summary.incoming, summary.outgoing);
      const inPct = Math.min(100, Math.round((summary.incoming / maxGoods) * 100));
      const outPct = Math.min(100, Math.round((summary.outgoing / maxGoods) * 100));
      const goodsDiff = summary.incoming - summary.outgoing;
      const sellThrough = summary.incoming > 0 ? Math.round((summary.outgoing / summary.incoming) * 100) : 0;

      document.getElementById('goodsShowcaseCard').innerHTML = `
        <div class="showcase-card-head">
          <span class="showcase-card-title">📦 Оборот товара</span>
          <span class="showcase-pill blue">Реализация ${sellThrough}%</span>
        </div>

        <div class="analytics-bars">
          <div class="analytics-bar-row">
            <div class="analytics-bar-head">
              <span>Приход товара (${summary.label})</span>
              <span style="color:var(--green-ok);">+${summary.incoming.toLocaleString('ru-RU')} ${summary.goodsUnit}</span>
            </div>
            <div class="analytics-track">
              <div class="analytics-fill-in" style="width:${inPct}%"></div>
            </div>
          </div>

          <div class="analytics-bar-row">
            <div class="analytics-bar-head">
              <span>Расход / продано</span>
              <span style="color:var(--honey-hover);">−${summary.outgoing.toLocaleString('ru-RU')} ${summary.goodsUnit}</span>
            </div>
            <div class="analytics-track">
              <div class="analytics-fill-out" style="width:${outPct}%"></div>
            </div>
          </div>

          <div class="analytics-bar-row">
            <div class="analytics-bar-head">
              <span>Суммарный товарооборот</span>
              <span>${(summary.incoming + summary.outgoing).toLocaleString('ru-RU')} ${summary.goodsUnit}</span>
            </div>
            <div class="analytics-track">
              <div class="analytics-fill-net" style="width:${Math.min(100, sellThrough)}%"></div>
            </div>
          </div>
        </div>

        <div class="showcase-footer-note">
          <span>Дельта товарного остатка:</span>
          <strong style="color:${goodsDiff >= 0 ? 'var(--green-ok)' : 'var(--terracotta)'};">
            ${goodsDiff >= 0 ? '+' : ''}${goodsDiff.toLocaleString('ru-RU')} ${summary.goodsUnit}
          </strong>
        </div>
      `;

      const periodKeys = ['day', 'week', 'month', 'quarter'];
      document.getElementById('analyticsTableBody').innerHTML = periodKeys.map(k => {
        const p = state.data.periods[k];
        const m = p.money || { revenue: 0, expense: 0 };
        const g = p.goods || { incoming: 0, outgoing: 0, unit: 'ед.' };
        const net = m.revenue - m.expense;
        const pMargin = m.revenue > 0 ? Math.round((net / m.revenue) * 100) : 0;
        const isCurrent = k === state.period;

        return `
          <tr style="${isCurrent ? 'background:#fcf6ea;' : ''}">
            <td><strong>${p.label}</strong>${isCurrent ? ' •' : ''}</td>
            <td>${formatRub(m.revenue)}</td>
            <td>${formatRub(m.expense)}</td>
            <td><strong style="color: var(--green-ok);">${formatRub(net)}</strong></td>
            <td><span class="margin-badge-table">${pMargin}%</span></td>
            <td>
              <span class="goods-delta-table">
                +${g.incoming.toLocaleString('ru-RU')} / −${g.outgoing.toLocaleString('ru-RU')} ${g.unit}
              </span>
            </td>
          </tr>
        `;
      }).join('');
    }

    function renderAll() {
      const summary = getPeriodSummary();
      renderStatsAndKPIs(summary);
      renderProactiveAI(summary);
      renderInventoryAndLogs(summary);
      renderSalesAndRemainsReport(summary);
      renderAnalytics(summary);
    }

    function registerPWA() {
      const manifest = {
        name: 'Хлебник • Пекарня №1 — Единый учёт и отчётов',
        short_name: 'Пекарня №1',
        start_url: '.',
        display: 'standalone',
        background_color: '#fbf8f3',
        theme_color: '#2d231e',
        icons: [
          {
            src: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 128 128'%3E%3Crect width='128' height='128' rx='28' fill='%232d231e'/%3E%3Ctext x='64' y='84' font-size='64' text-anchor='middle'%3E%F0%9F%A5%90%3C/text%3E%3C/svg%3E",
            sizes: '128x128',
            type: 'image/svg+xml'
          }
        ]
      };
      const manifestBlob = new Blob([JSON.stringify(manifest)], { type: 'application/manifest+json' });
      const link = document.createElement('link');
      link.rel = 'manifest';
      link.href = URL.createObjectURL(manifestBlob);
      document.head.appendChild(link);

      window.addEventListener('beforeinstallprompt', e => {
        e.preventDefault();
        state.deferredInstallPrompt = e;
        const btn = document.getElementById('installAppBtn');
        if (btn) btn.style.display = 'inline-block';
      });
    }

    function bindEvents() {
      document.querySelectorAll('.period-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          state.period = btn.dataset.period;
          document.querySelectorAll('.period-btn').forEach(b => b.classList.toggle('active', b === btn));
          renderAll();
        });
      });

      document.getElementById('globalSearch')?.addEventListener('input', debounce(e => {
        state.search = e.target.value;
        renderAll();
      }, 150));

      document.getElementById('lowOnlyBtn')?.addEventListener('click', e => {
        state.showLowOnly = !state.showLowOnly;
        e.currentTarget.classList.toggle('active', state.showLowOnly);
        renderAll();
      });

      document.getElementById('inventoryBody')?.addEventListener('change', e => {
        const input = e.target.closest('[data-max-idx]'); if (!input) return;
        const item = state.data.inventory[Number(input.dataset.maxIdx)]; const value = Number(input.value);
        if (!item || !Number.isFinite(value) || value < item.min) { alert('Максимум должен быть не меньше минимума'); renderAll(); return; }
        item.max = Number(value.toFixed(2)); saveData(); renderAll();
      });
      document.getElementById('inventoryBody')?.addEventListener('click', e => {
        const btn = e.target.closest('.qty-btn');
        if (!btn) return;
        const idx = Number(btn.dataset.idx);
        const delta = Number(btn.dataset.delta);
        const item = state.data.inventory[idx];
        if (!item) return;
        item.qty = Number(Math.max(0, item.qty + delta).toFixed(2));
        saveData();
        renderAll();
      });

      document.getElementById('entryType')?.addEventListener('change', e => {
        const targetSelect = document.getElementById('entryTargetItem');
        if (!targetSelect) return;
        targetSelect.style.display = e.target.value === 'outgoing' ? 'block' : 'none';
      });

      document.getElementById('quickItemSaleForm')?.addEventListener('submit', e => {
        e.preventDefault();
        const idx = Number(document.getElementById('saleItemSelect').value);
        const soldQty = Number(document.getElementById('saleItemQty').value);
        const rawSum = document.getElementById('saleItemSum').value;
        const customSum = rawSum === '' ? null : Number(rawSum);
        if (!Number.isInteger(idx) || !Number.isFinite(soldQty) || soldQty <= 0 || !Number.isFinite(customSum ?? 0) || customSum < 0) return;

        applyItemSaleOrExpense(idx, soldQty, customSum);
        e.target.reset();
      });

      document.getElementById('salesReportBody')?.addEventListener('click', e => {
        const btn = e.target.closest('.sell-btn');
        if (!btn) return;
        const idx = Number(btn.dataset.sellIdx);
        const qty = Number(btn.dataset.sellQty);
        applyItemSaleOrExpense(idx, qty, null);
      });

      document.getElementById('copyReportBtn')?.addEventListener('click', async e => {
        const summary = getPeriodSummary();
        const text = buildPlainReportText(summary);
        try {
          await navigator.clipboard.writeText(text);
          const btn = e.currentTarget;
          const prev = btn.textContent;
          btn.textContent = '✅ Скопировано';
          setTimeout(() => { btn.textContent = prev; }, 1600);
        } catch {
          alert(text);
        }
      });

      document.getElementById('downloadReportCsvBtn')?.addEventListener('click', () => {
        const rows = [
          ['Позиция', 'Продано/списано', 'Остаток', 'Мин. норма', 'Ед. изм.', 'Выручка (руб.)'],
          ...(state.data.inventory || []).map(it => {
            const sold = it.sold || 0;
            const rev = Math.round(sold * (it.unitPrice || 0));
            return [it.name, formatQty(sold), formatQty(it.qty), it.min, it.unit, rev];
          })
        ];
        const csvContent = '\uFEFF' + rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `otchet-prodazhi-ostatki-${state.period}.csv`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      });

      document.getElementById('quickEntryForm')?.addEventListener('submit', e => {
        e.preventDefault();
        const type = document.getElementById('entryType').value;
        const val = Number(document.getElementById('entryValue').value);
        const note = document.getElementById('entryNote').value.trim();
        if (!Number.isFinite(val) || val <= 0) return;

        const periodObj = state.data.periods[state.period];
        let title = '';
        let desc = '';

        if (type === 'revenue') {
          periodObj.money.revenue += val;
          title = `Выручка +${formatRub(val)} • Пекарня №1`;
          desc = note || `Внесена выручка за период (${periodObj.label}).`;
        } else if (type === 'expense') {
          periodObj.money.expense += val;
          title = `Расход -${formatRub(val)} • Пекарня №1`;
          desc = note || `Внесён расход за период (${periodObj.label}).`;
        } else if (type === 'incoming') {
          periodObj.goods.incoming += val;
          title = `Приход товара +${val} ед. • Пекарня №1`;
          desc = note || `Оприходован товар за период (${periodObj.label}).`;
        } else if (type === 'outgoing') {
          const itemIdx = Number(document.getElementById('entryTargetItem')?.value);
          const item = state.data.inventory[itemIdx];
          if (item) {
            if (item.qty <= 0 || val > item.qty) { alert(`Недостаточно остатка: ${formatQty(item.qty)} ${item.unit}`); return; }
            const actual = val;
            item.qty = Number(Math.max(0, item.qty - actual).toFixed(2));
            item.sold = Number(((item.sold || 0) + actual).toFixed(2));
            periodObj.goods.outgoing = Number(((periodObj.goods.outgoing || 0) + actual).toFixed(2));
            title = `Расход/продажа: ${item.name} (−${formatQty(actual)} ${item.unit}) • Пекарня №1`;
            desc = note || `Остаток: ${formatQty(item.qty)} ${item.unit}, продано/списано: ${formatQty(item.sold)} ${item.unit}.`;
          } else {
            periodObj.goods.outgoing += val;
            title = `Расход товара -${val} ед. • Пекарня №1`;
            desc = note || `Списан/реализован товар за период (${periodObj.label}).`;
          }
        }

        const now = new Date();
        const who = state.currentUser ? ` • ${state.currentUser.name}` : '';
        const timeStr = `Сегодня, ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}${who}`;
        periodObj.logs.unshift({ title, time: timeStr, desc });

        saveData();
        e.target.reset();
        const targetSelect = document.getElementById('entryTargetItem');
        if (targetSelect) targetSelect.style.display = 'none';
        renderAll();
      });

      document.getElementById('exportJsonBtn')?.addEventListener('click', () => {
        const blob = new Blob([JSON.stringify(state.data, null, 2)], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `hlebnik-pekarnya1-${state.period}.json`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      });

      document.getElementById('resetDataBtn')?.addEventListener('click', () => {
        if (!confirm('Сбросить все данные учёта к демонстрационным значениям?')) return;
        state.data = cloneDefaultData();
        saveData();
        renderAll();
      });

      document.getElementById('installAppBtn')?.addEventListener('click', async () => {
        if (!state.deferredInstallPrompt) return;
        state.deferredInstallPrompt.prompt();
        await state.deferredInstallPrompt.userChoice;
        state.deferredInstallPrompt = null;
      });
    }

    function bindAuthEvents() {
      document.getElementById('loginForm')?.addEventListener('submit', async e => {
        e.preventDefault();
        const err = document.getElementById('authError');
        try {
          const response = await fetch('/api/login', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({login:document.getElementById('loginInput').value.trim(),password:document.getElementById('passwordInput').value}) });
          if (!response.ok) {const result=await response.json().catch(()=>({}));throw Error(result.error||'Не удалось выполнить вход');}
          state.currentUser = (await response.json()).user;
          err.style.display = 'none'; e.target.reset(); renderAuthState(); startLiveDashboard();
        } catch (error) {err.textContent=error instanceof TypeError?'Нет связи с сервером. Запустите «ОТКРЫТЬ_САЙТ.cmd» и откройте http://127.0.0.1:3001/':error.message;err.style.display='block';}
      });
      document.getElementById('logoutBtn')?.addEventListener('click', async () => {
        await fetch('/api/logout', { method:'POST' }); state.currentUser = null; if (window.dashboardLiveStream) window.dashboardLiveStream.close(); renderAuthState();
      });
    }

    async function updateLiveDashboard() {
      const box = document.getElementById('liveDashboardContent');
      if (!state.currentUser) { box.textContent = 'Войдите, чтобы видеть фактические показатели.'; return; }
      const now = new Date(), date = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
      try {
        const response = await fetch(`/api/daily/report?date=${date}`);
        if (!response.ok) throw Error();
        const {report} = await response.json();
        const known = report.stock.filter(x=>x.location==='Витрина');
        box.textContent = `Продаж сегодня: ${report.salesCount}. Текущий остаток витрины известен для ${known.length} позиций. Ниже минимума: ${report.low.length} позиций. Отчёт обновляется после операций.`;
      } catch { box.textContent = 'Не удалось получить живые данные. Проверьте подключение к серверу.'; }
    }

    function startLiveDashboard() {
      updateLiveDashboard();
      if (window.dashboardLiveStream) window.dashboardLiveStream.close();
      window.dashboardLiveStream = new EventSource('/api/live');
      window.dashboardLiveStream.onmessage = () => updateLiveDashboard();
    }

    document.addEventListener('DOMContentLoaded', async () => {
      state.data = loadSavedData();
      state.users = [];
      try { const response = await fetch('/api/me'); if (response.ok) state.currentUser = (await response.json()).user; } catch {}
      registerPWA();
      bindEvents();
      bindAuthEvents();
      renderAuthState();
      renderAll();
      if (state.currentUser) startLiveDashboard();
    });
