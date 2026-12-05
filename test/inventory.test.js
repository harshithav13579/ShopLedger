const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

const product = { id: 1, sku: 'RICE-1', name: 'Rice', hsn: '1006', price: 50, stock: 1, reserved: 0 };
const outOfStock = { ok: false, msg: 'Rice is out of stock (1 sellable available)' };

test('check accepts qty 1 when sellable is 1', () => {
  assert.deepEqual(inventory.check([product], [{ id: 1, qty: 1 }]), { ok: true });
});

test('check rejects qty 2 when sellable is 1', () => {
  assert.deepEqual(inventory.check([product], [{ id: 1, qty: 2 }]), outOfStock);
});

test('CURRENT BEHAVIOUR: check accepts qty 0 when sellable is 1', () => {
  assert.deepEqual(inventory.check([product], [{ id: 1, qty: 0 }]), { ok: true });
});

test('check accepts qty 1 and rejects qty 2 with stock 4 and reserved 3', () => {
  const held = { ...product, stock: 4, reserved: 3 };
  assert.equal(inventory.getSellableStock(held), 1);
  assert.deepEqual(inventory.check([held], [{ id: 1, qty: 1 }]), { ok: true });
  assert.deepEqual(inventory.check([held], [{ id: 1, qty: 2 }]), outOfStock);
});

function pendingOrder() {
  const stocked = { ...product, stock: 5, reserved: 3 };
  const { id, sku, name, hsn, price } = stocked;
  const order = { id: 1001, status: 'pending', paymentMode: 'cash', items: [{ id, sku, name, hsn, price, qty: 1 }] };
  return { stocked, order, db: { products: [stocked], orders: [order] } };
}

function levels({ stock, reserved }) {
  return { stock, reserved };
}

test('cancelling a pending order restores pre-order stock', () => {
  const { stocked, order, db } = pendingOrder();
  assert.deepEqual(levels(stocked), { stock: 5, reserved: 3 });
  inventory.reserve(db.products, order.items);
  assert.deepEqual(levels(stocked), { stock: 4, reserved: 3 });
  assert.equal(orders.cancel(db, order.id).ok, true);
  assert.equal(order.status, 'cancelled');
  assert.deepEqual(levels(stocked), { stock: 5, reserved: 3 });
});

test('check allows the exact sellable quantity and rejects more across repeated lines', () => {
  const held = { ...product, stock: 5, reserved: 3 };
  const line = { id: held.id, qty: 1 };
  assert.deepEqual(inventory.check([held], [line, line]), { ok: true });
  assert.deepEqual(inventory.check([held], [line, line, { ...line, id: String(held.id) }]), {
    ok: false,
    msg: 'Rice is out of stock (2 sellable available)'
  });
  assert.deepEqual(inventory.check([held], [{ ...line, qty: 2 }]), { ok: true });
});

test('cancelling a pending order returns its items to stock exactly once', () => {
  const { stocked, order, db } = pendingOrder();
  inventory.reserve(db.products, order.items);
  assert.equal(orders.cancel(db, order.id).ok, true);
  assert.deepEqual(levels(stocked), { stock: 5, reserved: 3 });
  assert.deepEqual(orders.cancel(db, order.id), { ok: false, error: 'Order #1001 is already cancelled' });
  assert.deepEqual(levels(stocked), { stock: 5, reserved: 3 });
});
