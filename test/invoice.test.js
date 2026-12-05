const assert = require('node:assert/strict');
const test = require('node:test');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const mixedItems = [
  { name: 'Rice', price: 200, qty: 2, hsn: '1006', gstRate: 5 },
  { name: 'Ghee', price: 300, qty: 1, hsn: '0405', gstRate: 12 }
];

const cases = [
  {
    name: '#1001 uses decimal GST rates as provided',
    order: {
      items: [
        { ...mixedItems[0], gstRate: 0.05 },
        { ...mixedItems[1], gstRate: 0.12 }
      ]
    },
    checkout: [700, 0, 56, 28, 28, 756],
    invoice: [700, 0, 56, 28, 28, 756],
    rows: [['1006', 5, 400, 20], ['0405', 12, 300, 36]]
  },
  {
    name: '#1002 applies SAVE10 before GST',
    order: { items: mixedItems, coupon: 'SAVE10' },
    checkout: [700, 70, 50.4, 25.2, 25.2, 680.4],
    invoice: [700, 70, 50.4, 25.2, 25.2, 680.4],
    rows: [['1006', 5, 400, 18], ['0405', 12, 300, 32.4]]
  },
  {
    name: '#1004 applies the ₹150 SAVE10 cap before GST',
    order: {
      items: [{ name: 'Rice', price: 560, qty: 4, hsn: '1006', gstRate: 5 }],
      coupon: 'SAVE10'
    },
    checkout: [2240, 150, 104.5, 52.25, 52.25, 2194.5],
    invoice: [2240, 150, 104.5, 52.25, 52.25, 2194.5],
    rows: [['1006', 5, 2240, 104.5]]
  },
  {
    name: '#1008 matches checkout for 18% items without a coupon',
    order: {
      items: [
        { name: 'Tea', price: 100, qty: 2, hsn: '0902', gstRate: 18 },
        { name: 'Coffee', price: 250, qty: 1, hsn: '0901', gstRate: 18 }
      ]
    },
    checkout: [450, 0, 81, 40.5, 40.5, 531],
    invoice: [450, 0, 81, 40.5, 40.5, 531],
    rows: [['0902', 18, 200, 36], ['0901', 18, 250, 45]]
  }
];

function amounts({ subtotal, discount, tax, cgst, sgst, total }) {
  return [subtotal, discount, tax, cgst, sgst, total];
}

for (const scenario of cases) {
  test(scenario.name, () => {
    const { order } = scenario;
    const checkout = pricing.computeTotals(order.items, order.coupon);
    const figures = invoice.computeInvoiceFigures(order);

    assert.deepEqual(amounts(checkout), scenario.checkout);
    assert.deepEqual(amounts(figures), scenario.invoice);
    assert.deepEqual(figures.rows.map(({ hsn, gstPercent, line, lineTax }) =>
      [hsn, gstPercent, line, lineTax]), scenario.rows);
  });
}

test('invoice matches checkout for orders with HSN-only rates', () => {
  for (const scenario of cases) {
    const { coupon } = scenario.order;
    const items = scenario.order.items.map(({ name, price, qty, hsn }) =>
      ({ name, price, qty, hsn }));
    const checkout = pricing.computeTotals(items, coupon);
    const figures = invoice.computeInvoiceFigures({ items, coupon });

    assert.deepEqual(amounts(figures), amounts(checkout), scenario.name);
    assert.deepEqual(
      figures.rows.map(({ gstPercent, lineTax }) => [gstPercent, lineTax]),
      checkout.lines.map(({ gstPercent, tax }) => [gstPercent, tax]),
      scenario.name
    );
  }
});

test('printable invoice shows checkout GST and billed amounts', () => {
  for (const scenario of cases) {
    const { order } = scenario;
    const checkout = pricing.computeTotals(order.items, order.coupon);
    const html = invoice.render({ ...order, total: checkout.total });

    for (const [label, amount] of [
      ['Gross Subtotal', checkout.subtotal],
      ['CGST + SGST (Total GST)', checkout.tax],
      ['Invoice Total', checkout.total]
    ]) {
      assert.ok(html.includes('<td>' + label + '</td><td class="r">₹' +
        amount.toFixed(2) + '</td>'), scenario.name + ' ' + label);
    }

    if (checkout.discount) {
      assert.ok(html.includes('-₹' + checkout.discount.toFixed(2)), scenario.name);
    } else {
      assert.doesNotMatch(html, /Coupon Discount/, scenario.name);
    }

    for (const line of checkout.lines) {
      assert.ok(html.includes('<td>' + line.hsn + '</td>'), scenario.name);
      assert.ok(html.includes('>' + line.gstPercent + '%</td><td class="r">₹' +
        line.tax.toFixed(2) + '</td>'), scenario.name);
    }

    assert.doesNotMatch(html, /Accountant Reconciliation Notice/, scenario.name);
  }
});
