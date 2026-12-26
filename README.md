# Break-Even Calculator

A small, dependency-free web app that works out how many units you need to sell each month to cover your costs. Enter your monthly fixed costs, your selling price and your variable cost per unit, and it shows your break-even point in units and revenue, your contribution margin, how many units you need for a target profit, and how much room you have at your current sales. A chart plots revenue against total cost with the break-even point marked, and a what-if table shows how a 5% or 10% price change moves the target. It is aimed at small business owners, makers, e-commerce sellers and anyone pricing a product who wants a quick, honest answer to "how many do I need to sell?". Everything runs in the browser; nothing is sent anywhere.

## Screenshot

![Screenshot](docs/screenshot.jpg)

## Features

- Break-even units per month, always rounded up to a whole unit (272.7 units means you need to sell 273)
- Break-even revenue, contribution margin per unit and contribution margin as a percentage of price
- Optional target monthly profit: units and revenue needed to hit it
- Optional current monthly sales: profit or loss today and your margin of safety in units, revenue and percent
- Inline SVG chart of revenue vs total cost, with fixed costs, the loss and profit zones, the break-even point and your current sales marked (no chart library)
- What-if table showing break-even at the price −10%, −5%, current, +5% and +10%
- Clear message when the price is at or below the variable cost, because then you can never break even
- Currency selector (USD, GBP, EUR, PKR, INR, AUD, CAD, AED)
- Copy summary to clipboard, ready to paste into an email or a plan
- Settings saved in your browser (localStorage) and a Reset button
- Responsive down to 375px, keyboard accessible, no frameworks, no build step

## How to use

Open `index.html` directly in a browser. That's it.

If you prefer serving it locally (for example so the clipboard API is available in every browser), run:

```bash
npx serve .
```

and open the URL it prints.

## A worked example

Northwind Studio sells handmade mugs. These are the numbers the app opens with:

| Input | Value |
| --- | --- |
| Monthly fixed costs (studio rent, kiln lease, software, insurance) | $4,500 |
| Selling price per mug | $28 |
| Variable cost per mug (clay, glaze, packaging, payment fees) | $11.50 |
| Target monthly profit | $2,000 |
| Current monthly sales | 400 mugs |

What the app shows:

- **Contribution margin:** $28 − $11.50 = **$16.50 per mug**, or **58.93%** of the price.
- **Break-even:** $4,500 ÷ $16.50 = 272.73, rounded up to **273 mugs a month**, which is **$7,644** of revenue (273 × $28). At 272 mugs the studio would still be $12 short.
- **Target profit:** ($4,500 + $2,000) ÷ $16.50 = 393.94, so **394 mugs** and **$11,032** of revenue.
- **At current sales:** 400 mugs bring in $11,200 and a **$2,100 profit**. The margin of safety is **127 mugs (31.75%)**: sales could fall by 127 mugs ($3,556) before the studio stops covering its costs.

The what-if table:

| Price | Margin / unit | Break-even units | Break-even revenue |
| --- | --- | --- | --- |
| $25.20 (−10%) | $13.70 | 329 | $8,290.80 |
| $26.60 (−5%) | $15.10 | 299 | $7,953.40 |
| **$28 (current)** | **$16.50** | **273** | **$7,644** |
| $29.40 (+5%) | $17.90 | 252 | $7,408.80 |
| $30.80 (+10%) | $19.30 | 234 | $7,207.20 |

A 10% discount means selling 56 more mugs a month just to stand still, because almost all of the discount comes out of the margin.

If the price were $10 with the same $11.50 cost per mug, every sale would lose $1.50. The app says so and shows "Never" instead of a break-even point, since no sales volume can cover the fixed costs.

## Run tests

Requires Node.js 20 or newer. There are no dependencies to install.

```bash
npm test
```

Tests use Node's built-in `node:test` runner and cover the contribution margin and break-even formulas, rounding units up (including exact divisions and floating-point noise), zero fixed costs and zero variable costs, the target-profit case, margin of safety above and below break-even, the what-if table (including price cuts that fall below the variable cost), prices at or below the variable cost, the chart axis helpers, and rejection of invalid input (blank, negative, non-numeric, zero price, fractional unit counts).

## Project structure

```
.
├── index.html                 Page markup
├── styles.css                 Styles
├── app.js                     UI wiring, SVG chart, what-if table, localStorage, clipboard
├── breakeven.js               Pure break-even logic (no DOM)
├── tests/
│   └── breakeven.test.mjs     Unit tests
├── docs/
│   └── screenshot.jpg         Screenshot used in this README
├── package.json
├── LICENSE
└── README.md
```

`breakeven.js` is a plain script that registers `globalThis.BreakEven`. That lets the page load it with a normal `<script>` tag (so it works from `file://`, where ES modules are blocked) while the tests load the same file with `import`.

## License

MIT © 2026 Socialist Fox. See [LICENSE](LICENSE).
