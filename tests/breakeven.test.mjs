import test from 'node:test';
import assert from 'node:assert/strict';

// breakeven.js is a classic script that registers itself on globalThis.
await import('../breakeven.js');
const { calculate, whatIf, breakEven, niceMax, niceScale } = globalThis.BreakEven;

// Northwind Studio: handmade mugs, the example used in the README.
const mugs = { fixedCosts: 4500, price: 28, variableCost: 11.5 };

test('contribution margin per unit and as a percentage of price', () => {
  const r = calculate(mugs);
  assert.equal(r.contributionMargin, 16.5);
  assert.equal(r.contributionMarginPercent, 58.93);
});

test('break-even units are fixed costs divided by margin, rounded up to a whole unit', () => {
  const r = calculate(mugs);
  // 4500 / 16.5 = 272.73, and 272 mugs would still leave a loss.
  assert.equal(r.breakEvenUnits, 273);
  assert.equal(r.breakEvenRevenue, 7644);
  assert.ok(Math.abs(r.breakEvenExactUnits - 272.7272) < 0.001);
  assert.ok(272 * 16.5 < 4500 && 273 * 16.5 >= 4500);
});

test('an exact division is not rounded up an extra unit', () => {
  const r = calculate({ fixedCosts: 4500, price: 50, variableCost: 20 });
  assert.equal(r.breakEvenUnits, 150);
  assert.equal(r.breakEvenRevenue, 7500);
});

test('floating-point noise does not add a unit', () => {
  // 0.3 / 0.1 is 2.9999999999999996 in floating point; 0.7 - 0.4 is 0.29999999999999993.
  assert.equal(breakEven(0.3, 0.1, 0).units, 3);
  assert.equal(breakEven(0.9, 0.7, 0.4).units, 3); // 0.9 / 0.29999999999999993 would give 3.0000000000000004
  assert.equal(breakEven(3, 0.7, 0.4).units, 10);
});

test('any fraction of a unit rounds up', () => {
  assert.equal(breakEven(1000, 10, 0).units, 100);
  assert.equal(breakEven(1001, 10, 0).units, 101);
  assert.equal(breakEven(1000.01, 10, 0).units, 101);
});

test('no fixed costs means you break even at zero units', () => {
  const r = calculate({ ...mugs, fixedCosts: 0 });
  assert.equal(r.breakEvenUnits, 0);
  assert.equal(r.breakEvenRevenue, 0);
});

test('zero variable cost gives a 100% margin', () => {
  const r = calculate({ fixedCosts: 900, price: 30, variableCost: 0 });
  assert.equal(r.contributionMarginPercent, 100);
  assert.equal(r.breakEvenUnits, 30);
});

test('decimal prices and costs', () => {
  const r = calculate({ fixedCosts: 1234.56, price: 9.99, variableCost: 3.49 });
  assert.equal(r.contributionMargin, 6.5);
  assert.equal(r.breakEvenUnits, 190); // 1234.56 / 6.5 = 189.93
  assert.equal(r.breakEvenRevenue, 1898.1);
});

test('target profit: units needed to cover fixed costs plus the profit', () => {
  const r = calculate({ ...mugs, targetProfit: 2000 });
  // (4500 + 2000) / 16.5 = 393.94
  assert.deepEqual(r.target, { profit: 2000, units: 394, revenue: 11032 });
});

test('a target profit of zero is the same as break-even', () => {
  const r = calculate({ ...mugs, targetProfit: 0 });
  assert.equal(r.target.units, r.breakEvenUnits);
});

test('no target profit entered means no target result', () => {
  assert.equal(calculate(mugs).target, null);
  assert.equal(calculate({ ...mugs, targetProfit: '' }).target, null);
  assert.equal(calculate({ ...mugs, targetProfit: '  ' }).target, null);
});

test('margin of safety when current sales are above break-even', () => {
  const r = calculate({ ...mugs, currentSales: 400 });
  assert.deepEqual(r.current, {
    units: 400,
    revenue: 11200,
    profit: 2100,
    marginOfSafetyUnits: 127,
    marginOfSafetyRevenue: 3556,
    marginOfSafetyPercent: 31.75,
  });
});

test('margin of safety is negative when sales are below break-even', () => {
  const r = calculate({ ...mugs, currentSales: 200 });
  assert.equal(r.current.marginOfSafetyUnits, -73);
  assert.equal(r.current.marginOfSafetyPercent, -36.5);
  assert.equal(r.current.profit, -1200);
});

test('current sales left blank or zero are ignored', () => {
  assert.equal(calculate(mugs).current, null);
  assert.equal(calculate({ ...mugs, currentSales: '' }).current, null);
  assert.equal(calculate({ ...mugs, currentSales: 0 }).current, null);
});

test('numbers given as strings, as they come from form fields', () => {
  const r = calculate({ fixedCosts: '4500', price: '28', variableCost: '11.50', targetProfit: '2000', currentSales: '400' });
  assert.equal(r.breakEvenUnits, 273);
  assert.equal(r.target.units, 394);
  assert.equal(r.current.marginOfSafetyUnits, 127);
});

test('price below variable cost: can never break even', () => {
  const r = calculate({ fixedCosts: 4500, price: 10, variableCost: 12, targetProfit: 1000, currentSales: 300 });
  assert.equal(r.canBreakEven, false);
  assert.equal(r.contributionMargin, -2);
  assert.equal(r.contributionMarginPercent, -20);
  assert.equal(r.breakEvenUnits, null);
  assert.equal(r.breakEvenRevenue, null);
  assert.equal(r.target, null);
  assert.equal(r.current, null);
  assert.match(r.reason, /never break even/);
  assert.match(r.reason, /below the variable cost/);
});

test('price equal to variable cost: can never break even', () => {
  const r = calculate({ fixedCosts: 4500, price: 12, variableCost: 12 });
  assert.equal(r.canBreakEven, false);
  assert.equal(r.contributionMargin, 0);
  assert.match(r.reason, /never break even/);
  assert.match(r.reason, /only just covers/);
});

test('what-if table: break-even at -10%, -5%, current, +5% and +10% price', () => {
  const rows = whatIf(mugs);
  assert.deepEqual(rows.map((r) => r.change), [-10, -5, 0, 5, 10]);
  assert.deepEqual(rows.map((r) => r.price), [25.2, 26.6, 28, 29.4, 30.8]);
  assert.deepEqual(rows.map((r) => r.contributionMargin), [13.7, 15.1, 16.5, 17.9, 19.3]);
  assert.deepEqual(rows.map((r) => r.units), [329, 299, 273, 252, 234]);
  assert.deepEqual(rows.map((r) => r.revenue), [8290.8, 7953.4, 7644, 7408.8, 7207.2]);
});

test('what-if table marks price cuts that drop below the variable cost', () => {
  const rows = whatIf({ fixedCosts: 1000, price: 21, variableCost: 20 });
  assert.equal(rows[0].canBreakEven, false); // 18.90 < 20
  assert.equal(rows[0].units, null);
  assert.equal(rows[1].canBreakEven, false); // 19.95 < 20
  assert.equal(rows[2].units, 1000);
  assert.equal(rows[4].units, 323); // 23.10 → 1000 / 3.1 = 322.58
});

test('invalid input is rejected with a clear message', () => {
  assert.throws(() => calculate({ ...mugs, fixedCosts: '' }), /Enter monthly fixed costs/);
  assert.throws(() => calculate({ ...mugs, price: undefined }), /Enter selling price per unit/);
  assert.throws(() => calculate({ ...mugs, variableCost: null }), /Enter variable cost per unit/);
  assert.throws(() => calculate({ ...mugs, fixedCosts: -1 }), /Monthly fixed costs cannot be negative/);
  assert.throws(() => calculate({ ...mugs, price: 'abc' }), /Selling price per unit must be a number/);
  assert.throws(() => calculate({ ...mugs, price: 0 }), /Selling price per unit must be more than zero/);
  assert.throws(() => calculate({ ...mugs, variableCost: -3 }), /Variable cost per unit cannot be negative/);
  assert.throws(() => calculate({ ...mugs, targetProfit: -500 }), /Target monthly profit cannot be negative/);
  assert.throws(() => calculate({ ...mugs, currentSales: 12.5 }), /whole number of units/);
  assert.throws(() => calculate({ ...mugs, currentSales: Infinity }), /must be a number/);
  assert.throws(() => whatIf({ ...mugs, price: '' }), /Enter selling price per unit/);
});

test('niceMax rounds chart axes up to a tidy number', () => {
  assert.equal(niceMax(546), 1000);
  assert.equal(niceMax(450), 500);
  assert.equal(niceMax(220), 250);
  assert.equal(niceMax(13000), 20000);
  assert.equal(niceMax(100), 100);
  assert.equal(niceMax(7.3), 10);
  assert.equal(niceMax(0), 1);
  assert.equal(niceMax(-5), 1);
});

test('niceScale picks a round step and an axis that just covers the data', () => {
  assert.deepEqual(niceScale(545.45), { max: 600, step: 200, ticks: 3 });
  assert.deepEqual(niceScale(16800), { max: 20000, step: 5000, ticks: 4 });
  assert.deepEqual(niceScale(1000), { max: 1000, step: 200, ticks: 5 });
  assert.deepEqual(niceScale(10), { max: 10, step: 2, ticks: 5 });
  assert.deepEqual(niceScale(0), { max: 1, step: 1, ticks: 1 });
});
