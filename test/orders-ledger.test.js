const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

const orderDb = {
  orders: [
    { id: 1, date: '15/03/2022' },
    { id: 2, date: '30/01/2022' },
    { id: 3, date: '28/12/2021' }
  ]
};

function customerDb() {
  return {
    customers: [{
      id: 1, name: 'Meera', openingBalance: 0, totalBilled: 2432.01,
      totalSettled: 1200, balance: 1232.01
    }],
    nextSettlementId: 501,
    settlements: []
  };
}

test('normalizeDateKey returns year-first keys for both date formats', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '2022-03-15');
});

test('normalizeDateKey returns an empty key for missing input', () => {
  assert.equal(dates.normalizeDateKey(), '');
});

test('numeric settlement reduces Meera’s balance', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 500);
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('zero and negative settlements are rejected without mutation', () => {
  for (const amount of [0, -500]) {
    const db = customerDb();
    assert.deepEqual(ledger.recordSettlement(db, 1, amount), {
      ok: false, error: 'Settlement amount must be greater than zero'
    });
    assert.deepEqual(db, customerDb());
  }
});

test('orders sort newest first and include both date-picker bounds', () => {
  const from = '2022-01-30';
  const to = '2022-03-15';
  assert.deepEqual(orders.list(orderDb).map(order => order.id), [1, 2, 3]);
  assert.deepEqual(orders.list(orderDb, { from }).map(order => order.id), [1, 2]);
  assert.deepEqual(orders.list(orderDb, { to }).map(order => order.id), [1, 2, 3]);
  assert.deepEqual(orders.list(orderDb, { from, to }).map(order => order.id), [1, 2]);
});

test('string settlement adds numerically and leaves Meera owing 732.01', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('invalid settlement amounts are rejected without mutation', () => {
  for (const amount of ['invalid', 0, -500, 'Infinity', true, [500], ' ']) {
    const db = customerDb();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, customerDb());
  }
});
