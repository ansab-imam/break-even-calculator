// Pure break-even maths, shared by the browser and the tests.
// Written as a plain script that attaches to globalThis (no import/export) so it
// loads via a classic <script> tag on file:// and can still be imported by Node.
(function (root) {
  'use strict';

  // Round at the edges so floating-point noise never reaches the UI.
  const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

  // You can't sell part of a unit, so unit counts always round up.
  // The small tolerance stops 150.00000000000003 (float noise) becoming 151.
  const ceilUnits = (n) => Math.max(0, Math.ceil(n - 1e-9));

  const WHAT_IF_STEPS = [-10, -5, 0, 5, 10];

  function isBlank(value) {
    return value === null || value === undefined || String(value).trim() === '';
  }

  function toNumber(value, label) {
    const n = Number(value);
    if (!Number.isFinite(n)) throw new RangeError(`${label} must be a number`);
    if (n < 0) throw new RangeError(`${label} cannot be negative`);
    return n;
  }

  function required(value, label) {
    if (isBlank(value)) throw new RangeError(`Enter ${label.toLowerCase()}`);
    return toNumber(value, label);
  }

  function optional(value, label) {
    return isBlank(value) ? null : toNumber(value, label);
  }

  // Break-even for one set of numbers. Returns canBreakEven: false (with a reason)
  // when each sale doesn't cover its own variable cost, because then no volume helps.
  function breakEven(fixedCosts, price, variableCost) {
    const margin = price - variableCost;
    if (margin <= 0) {
      return {
        canBreakEven: false,
        contributionMargin: round2(margin),
        reason: margin === 0
          ? 'The selling price only just covers the variable cost, so each sale adds nothing towards fixed costs. You can never break even. Raise the price or cut the cost per unit.'
          : 'The selling price is below the variable cost, so every sale loses money. You can never break even. Raise the price or cut the cost per unit.',
      };
    }
    const units = ceilUnits(fixedCosts / margin);
    return {
      canBreakEven: true,
      contributionMargin: round2(margin),
      units,
      revenue: round2(units * price),
    };
  }

  function calculate(input) {
    const fixedCosts = required(input.fixedCosts, 'Monthly fixed costs');
    const price = required(input.price, 'Selling price per unit');
    const variableCost = required(input.variableCost, 'Variable cost per unit');
    const targetProfit = optional(input.targetProfit, 'Target monthly profit');
    const currentSales = optional(input.currentSales, 'Current monthly sales');
    if (price === 0) throw new RangeError('Selling price per unit must be more than zero');
    if (currentSales !== null && !Number.isInteger(currentSales)) {
      throw new RangeError('Current monthly sales must be a whole number of units');
    }

    const be = breakEven(fixedCosts, price, variableCost);
    const margin = price - variableCost;
    const result = {
      canBreakEven: be.canBreakEven,
      reason: be.reason || null,
      contributionMargin: be.contributionMargin,
      contributionMarginPercent: round2((margin / price) * 100),
      breakEvenUnits: be.canBreakEven ? be.units : null,
      breakEvenRevenue: be.canBreakEven ? be.revenue : null,
      // Where the revenue and total-cost lines actually cross, for the chart.
      breakEvenExactUnits: be.canBreakEven ? fixedCosts / margin : null,
      target: null,
      current: null,
    };
    if (!be.canBreakEven) return result;

    if (targetProfit !== null) {
      const units = ceilUnits((fixedCosts + targetProfit) / margin);
      result.target = { profit: round2(targetProfit), units, revenue: round2(units * price) };
    }

    if (currentSales !== null && currentSales > 0) {
      const safetyUnits = currentSales - be.units;
      result.current = {
        units: currentSales,
        revenue: round2(currentSales * price),
        profit: round2(currentSales * margin - fixedCosts),
        marginOfSafetyUnits: safetyUnits,
        marginOfSafetyRevenue: round2(safetyUnits * price),
        marginOfSafetyPercent: round2((safetyUnits / currentSales) * 100),
      };
    }
    return result;
  }

  // Break-even at the current price and at -10%, -5%, +5% and +10%.
  function whatIf(input) {
    const fixedCosts = required(input.fixedCosts, 'Monthly fixed costs');
    const price = required(input.price, 'Selling price per unit');
    const variableCost = required(input.variableCost, 'Variable cost per unit');
    return WHAT_IF_STEPS.map((change) => {
      const p = round2(price * (1 + change / 100));
      const be = breakEven(fixedCosts, p, variableCost);
      return {
        change,
        price: p,
        contributionMargin: be.contributionMargin,
        canBreakEven: be.canBreakEven,
        units: be.canBreakEven ? be.units : null,
        revenue: be.canBreakEven ? be.revenue : null,
      };
    });
  }

  // A round number at or above n (1, 2, 2.5, 5 or 10 times a power of ten), for chart axes.
  function niceMax(n) {
    if (!(n > 0) || !Number.isFinite(n)) return 1;
    const power = 10 ** Math.floor(Math.log10(n));
    const steps = [1, 2, 2.5, 5, 10];
    for (const s of steps) {
      if (n <= s * power + 1e-9 * power) return s * power;
    }
    return 10 * power;
  }

  // Axis that covers n in about `ticks` evenly spaced, round steps.
  function niceScale(n, ticks = 5) {
    const step = niceMax(n / ticks);
    const max = Math.max(step, Math.ceil(n / step - 1e-9) * step);
    return { max, step, ticks: Math.round(max / step) };
  }

  root.BreakEven = { calculate, whatIf, breakEven, niceMax, niceScale, WHAT_IF_STEPS };
})(typeof globalThis !== 'undefined' ? globalThis : this);
