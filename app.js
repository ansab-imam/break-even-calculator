// UI wiring: reads the form, calls BreakEven.calculate and BreakEven.whatIf,
// renders the results, the SVG chart and the what-if table, and remembers inputs
// in localStorage.
(function () {
  'use strict';

  const STORAGE_KEY = 'break-even-calculator:v1';
  const DEFAULTS = {
    currency: 'USD', fixedCosts: '4500', price: '28', variableCost: '11.50', targetProfit: '2000', currentSales: '400',
  };
  const FIELDS = Object.keys(DEFAULTS);

  const $ = (id) => document.getElementById(id);
  let lastSummary = '';

  function load() {
    try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') }; } catch { return { ...DEFAULTS }; }
  }

  function save(state) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* storage unavailable */ }
  }

  function readForm() {
    const state = {};
    FIELDS.forEach((k) => { state[k] = $(k).value; });
    return state;
  }

  function writeForm(state) {
    FIELDS.forEach((k) => { $(k).value = state[k]; });
    if (!$('currency').value) $('currency').value = DEFAULTS.currency;
  }

  // Whole amounts without decimals, anything else to the cent.
  function money(n, currency) {
    const digits = Number.isInteger(n) ? 0 : 2;
    return new Intl.NumberFormat(undefined, { style: 'currency', currency, minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);
  }

  function compactMoney(n, currency) {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency, notation: 'compact', maximumFractionDigits: 1 }).format(n);
  }

  const count = (n) => n.toLocaleString();
  const percent = (n) => `${n.toLocaleString(undefined, { maximumFractionDigits: 2 })}%`;
  const plural = (n, word) => `${count(n)} ${word}${Math.abs(n) === 1 ? '' : 's'}`;
  const signed = (change) => (change > 0 ? `+${change}%` : change < 0 ? `−${Math.abs(change)}%` : 'Current');

  function render() {
    const state = readForm();
    save(state);
    const fmt = (n) => money(n, state.currency);
    try {
      const r = BreakEven.calculate(state);
      $('error').hidden = true;
      $('output').hidden = false;
      $('chart-panel').hidden = false;

      $('cm').textContent = fmt(r.contributionMargin);
      $('cm').classList.toggle('negative', r.contributionMargin <= 0);
      $('cm-percent').textContent = percent(r.contributionMarginPercent);
      $('cm-percent').classList.toggle('negative', r.contributionMargin <= 0);
      $('never').hidden = r.canBreakEven;
      $('never').textContent = r.reason || '';

      const lines = [];
      if (r.canBreakEven) {
        $('be-units').textContent = count(r.breakEvenUnits);
        $('be-revenue').textContent = fmt(r.breakEvenRevenue);
        $('target-units').textContent = r.target ? count(r.target.units) : '–';
        lines.push(
          `Break-even: ${plural(r.breakEvenUnits, 'unit')} a month (${fmt(r.breakEvenRevenue)} revenue)`,
          `Contribution margin: ${fmt(r.contributionMargin)} per unit (${percent(r.contributionMarginPercent)})`,
        );
      } else {
        $('be-units').textContent = 'Never';
        $('be-revenue').textContent = '–';
        $('target-units').textContent = '–';
        lines.push(`Break-even: never. ${r.reason}`, `Contribution margin: ${fmt(r.contributionMargin)} per unit`);
      }

      $('target-result').hidden = !r.target;
      if (r.target) {
        $('target-profit').textContent = fmt(r.target.profit);
        $('t-units').textContent = count(r.target.units);
        $('t-revenue').textContent = fmt(r.target.revenue);
        lines.push(`For ${fmt(r.target.profit)} profit: ${plural(r.target.units, 'unit')} (${fmt(r.target.revenue)} revenue)`);
      }

      $('current-result').hidden = !r.current;
      if (r.current) {
        const c = r.current;
        const loss = c.profit < 0;
        $('c-units').textContent = count(c.units);
        $('c-revenue').textContent = fmt(c.revenue);
        $('c-profit-label').textContent = loss ? 'Loss' : 'Profit';
        $('c-profit').textContent = fmt(Math.abs(c.profit));
        $('c-profit').classList.toggle('negative', loss);
        $('c-safety').textContent = `${plural(c.marginOfSafetyUnits, 'unit')} (${percent(c.marginOfSafetyPercent)})`;
        $('c-safety').classList.toggle('negative', c.marginOfSafetyUnits < 0);
        $('c-note').textContent = c.marginOfSafetyUnits >= 0
          ? `Sales could fall by ${plural(c.marginOfSafetyUnits, 'unit')} (${fmt(c.marginOfSafetyRevenue)}) before you stop covering your costs.`
          : `You are ${plural(-c.marginOfSafetyUnits, 'unit')} (${fmt(-c.marginOfSafetyRevenue)}) short of break-even.`;
        lines.push(`At ${plural(c.units, 'unit')}: ${loss ? 'loss' : 'profit'} ${fmt(Math.abs(c.profit))}, margin of safety ${plural(c.marginOfSafetyUnits, 'unit')} (${percent(c.marginOfSafetyPercent)})`);
      }

      renderChart(state, r);
      renderWhatIf(state, lines);
      lastSummary = lines.join('\n');
    } catch (err) {
      $('error').textContent = err.message;
      $('error').hidden = false;
      $('output').hidden = true;
      $('chart-panel').hidden = true;
    }
  }

  function renderWhatIf(state, lines) {
    const fmt = (n) => money(n, state.currency);
    const rows = BreakEven.whatIf(state);
    const body = $('whatif-body');
    body.textContent = '';
    lines.push('', 'Price what-ifs:');
    rows.forEach((row) => {
      const tr = document.createElement('tr');
      if (row.change === 0) tr.className = 'current';
      const priceCell = document.createElement('td');
      priceCell.textContent = fmt(row.price);
      const tag = document.createElement('span');
      tag.className = 'change';
      tag.textContent = signed(row.change);
      priceCell.append(tag);
      const cells = [
        priceCell,
        cell(fmt(row.contributionMargin), 'col-cm'),
        row.canBreakEven ? cell(count(row.units)) : cell('Never', 'never'),
        cell(row.canBreakEven ? fmt(row.revenue) : '–'),
      ];
      tr.append(...cells);
      body.append(tr);
      lines.push(`${signed(row.change)} (${fmt(row.price)}): ${row.canBreakEven ? `${plural(row.units, 'unit')}, ${fmt(row.revenue)}` : 'never breaks even'}`);
    });
  }

  function cell(text, className) {
    const td = document.createElement('td');
    td.textContent = text;
    if (className) td.className = className;
    return td;
  }

  // Inline SVG chart of revenue and total cost against units sold. No chart library.
  function renderChart(state, r) {
    const box = $('chart');
    if (!r.canBreakEven) {
      box.innerHTML = '<p class="chart-empty">No break-even point to chart: the total-cost line stays above revenue at every sales volume.</p>';
      return;
    }
    const fixed = Number(state.fixedCosts);
    const price = Number(state.price);
    const variable = Number(state.variableCost);
    const be = r.breakEvenExactUnits;
    const current = r.current ? r.current.units : 0;
    const target = r.target ? r.target.units : 0;

    const xScale = BreakEven.niceScale(Math.max(be * 2, current * 1.15, target * 1.15, 10));
    const xMax = xScale.max;
    const yScale = BreakEven.niceScale(Math.max(xMax * price, fixed + xMax * variable));
    const yMax = yScale.max;
    // Draw at the container's own width so text keeps the same size on phones and desktops.
    const W = Math.round(Math.min(1100, Math.max(320, box.clientWidth || 720)));
    const H = W < 520 ? 280 : 360;
    const pad = { left: 56, right: 16, top: 20, bottom: 52 };
    const x = (u) => pad.left + (u / xMax) * (W - pad.left - pad.right);
    const y = (v) => H - pad.bottom - (v / yMax) * (H - pad.top - pad.bottom);
    const pt = (u, v) => `${x(u).toFixed(1)},${y(v).toFixed(1)}`;
    const revenue = (u) => u * price;
    const cost = (u) => fixed + u * variable;

    const parts = [];
    for (let i = 0; i <= yScale.ticks; i += 1) {
      const v = yScale.step * i;
      parts.push(`<line class="grid-line" x1="${x(0)}" x2="${x(xMax)}" y1="${y(v)}" y2="${y(v)}"/>`);
      parts.push(`<text class="tick" x="${x(0) - 8}" y="${y(v) + 4}" text-anchor="end">${compactMoney(v, state.currency)}</text>`);
    }
    for (let i = 0; i <= xScale.ticks; i += 1) {
      const u = xScale.step * i;
      parts.push(`<text class="tick" x="${x(u)}" y="${y(0) + 20}" text-anchor="middle">${count(u)}</text>`);
    }
    parts.push(`<polygon class="area-loss" points="${pt(0, 0)} ${pt(0, fixed)} ${pt(be, revenue(be))}"/>`);
    parts.push(`<polygon class="area-profit" points="${pt(be, revenue(be))} ${pt(xMax, revenue(xMax))} ${pt(xMax, cost(xMax))}"/>`);
    parts.push(`<line class="axis" x1="${x(0)}" x2="${x(xMax)}" y1="${y(0)}" y2="${y(0)}"/>`);
    parts.push(`<line class="axis" x1="${x(0)}" x2="${x(0)}" y1="${y(0)}" y2="${y(yMax)}"/>`);
    parts.push(`<text class="axis-title" x="${(x(0) + x(xMax)) / 2}" y="${H - 8}" text-anchor="middle">Units sold per month</text>`);

    if (current > 0) {
      parts.push(`<line class="current-line" x1="${x(current)}" x2="${x(current)}" y1="${y(0)}" y2="${y(yMax)}"/>`);
      parts.push(`<text class="current-label" x="${x(current) - 6}" y="${y(yMax) + 14}" text-anchor="end">Current: ${count(current)}</text>`);
    }

    parts.push(`<polyline class="line-fixed" points="${pt(0, fixed)} ${pt(xMax, fixed)}"/>`);
    parts.push(`<polyline class="line-cost" points="${pt(0, cost(0))} ${pt(xMax, cost(xMax))}"/>`);
    parts.push(`<polyline class="line-revenue" points="${pt(0, 0)} ${pt(xMax, revenue(xMax))}"/>`);

    const bx = x(be), by = y(revenue(be));
    parts.push(`<line class="marker-guide" x1="${bx}" x2="${bx}" y1="${by}" y2="${y(0)}"/>`);
    parts.push(`<circle class="marker" cx="${bx}" cy="${by}" r="6"/>`);
    const markerText = `${count(r.breakEvenUnits)} units · ${money(r.breakEvenRevenue, state.currency)}`;
    const fitsLeft = bx - 12 - markerText.length * 7.5 > 4;
    parts.push(fitsLeft
      ? `<text class="marker-label" x="${bx - 12}" y="${by - 14}" text-anchor="end">${markerText}</text>`
      : `<text class="marker-label" x="${bx + 12}" y="${by + 24}">${markerText}</text>`);

    const label = `Line chart of monthly revenue and total cost from 0 to ${count(xMax)} units. The lines cross at the break-even point, ${count(r.breakEvenUnits)} units and ${money(r.breakEvenRevenue, state.currency)} of revenue.`;
    box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}">${parts.join('')}</svg>`;
  }

  async function copySummary() {
    try {
      await navigator.clipboard.writeText(lastSummary);
      $('copy-status').textContent = 'Copied.';
    } catch {
      $('copy-status').textContent = 'Could not copy. Select the numbers and copy them manually.';
    }
  }

  writeForm(load());
  $('calc-form').addEventListener('input', render);
  $('calc-form').addEventListener('submit', (e) => e.preventDefault());
  $('reset').addEventListener('click', () => { writeForm(DEFAULTS); render(); $('copy-status').textContent = ''; });
  $('copy').addEventListener('click', copySummary);
  let resizeTimer;
  window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(render, 150); });
  render();
})();
