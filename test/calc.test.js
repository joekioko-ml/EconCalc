import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateExpression } from '../src/arithmetic.js';
import { evaluateFormula, formatDelta, validateCurrency } from '../src/formulas.js';
import { describeRate, ensureRates, findRate, formatRateMove, upsertSnapshot } from '../src/rates.js';

test('arithmetic respects precedence and rejects division by zero', () => {
  assert.equal(evaluateExpression('1+2*3'), 7);
  assert.equal(evaluateExpression('(1+2)*3'), 9);
  assert.equal(evaluateExpression('50%'), 0.5);
  assert.equal(evaluateExpression('2*(3+4)'), 14);
  assert.throws(() => evaluateExpression('1/0'), /divide by zero/i);
  assert.throws(() => evaluateExpression('alert(1)'), /valid expression/i);
});

test('formulas validate domains and match the textbook identities', () => {
  assert.equal(evaluateFormula('simple', { p: 1000, r: 10, t: 2 }), 200);
  assert.ok(Math.abs(evaluateFormula('compound', { p: 1000, r: 10, t: 2 }) - 1210) < 1e-9);
  assert.ok(Math.abs(evaluateFormula('cagr', { beginning: 100, ending: 121, years: 2 }) - 10) < 1e-9);
  assert.equal(evaluateFormula('breakeven', { fixedCosts: 100, price: 10, variableCost: 6 }), 25);
  assert.equal(evaluateFormula('elasticity', { qtyChange: 10, priceChange: -5 }), -2);
  assert.throws(() => evaluateFormula('simple', { p: -1, r: 10, t: 2 }), /greater than zero/i);
  assert.throws(() => evaluateFormula('elasticity', { qtyChange: 10, priceChange: 0 }), /cannot be zero/i);
  assert.throws(() => validateCurrency({ amount: 0, from: 'USD', to: 'KES' }), /greater than zero/i);
});

test('rate card compares a pair with an earlier saved day', () => {
  const snapshots = [
    { date: '2026-12-12', base: 'USD', fetchedAt: '2026-12-12T09:00:00.000Z', rates: { USD: 1, KES: 128, EUR: 0.9, GBP: 0.8 } },
    { date: '2026-12-13', base: 'USD', fetchedAt: '2026-12-13T09:00:00.000Z', rates: { USD: 1, KES: 130, EUR: 0.92, GBP: 0.79 } },
  ];
  const book = { version: 1, from: 'USD', to: 'KES', amount: '400', snapshots };
  const quote = describeRate(book, new Date('2026-12-13T10:00:00.000Z'));
  assert.equal(quote.rate, 130);
  assert.equal(quote.previousRate, 128);
  assert.equal(quote.converted, 52000);
  assert.equal(quote.fresh, true);
  assert.match(formatRateMove(quote.rate, quote.previousRate, quote.to, quote.previousDate, quote.date), /since yesterday/);

  const inverse = findRate(snapshots, 'KES', 'USD');
  assert.ok(Math.abs(inverse.rate - (1 / 130)) < 1e-12);
});

test('a failed refresh keeps the saved rate and labels it stale', async () => {
  const book = {
    version: 1,
    from: 'USD',
    to: 'KES',
    amount: '',
    snapshots: [{ date: '2026-12-12', base: 'USD', fetchedAt: '2026-12-12T09:00:00.000Z', rates: { USD: 1, KES: 128, EUR: 0.9, GBP: 0.8 } }],
  };
  const next = await ensureRates(book, {
    force: true,
    now: new Date('2026-12-13T10:00:00.000Z'),
    fetchImpl: async () => { throw new Error('offline'); },
  });
  assert.equal(next.status, 'stale');
  assert.equal(next.book.snapshots.length, 1);
  assert.equal(describeRate(next.book, new Date('2026-12-13T10:00:00.000Z')).rate, 128);
});

test('a fresh snapshot is not fetched again', async () => {
  let calls = 0;
  const book = {
    version: 1,
    from: 'USD',
    to: 'EUR',
    amount: '',
    snapshots: [{ date: '2026-12-13', base: 'USD', fetchedAt: '2026-12-13T09:00:00.000Z', rates: { USD: 1, KES: 130, EUR: 0.92, GBP: 0.79 } }],
  };
  const next = await ensureRates(book, {
    now: new Date('2026-12-13T10:00:00.000Z'),
    fetchImpl: async () => { calls += 1; throw new Error('should not fetch'); },
  });
  assert.equal(calls, 0);
  assert.equal(next.status, 'ready');
});

test('upsert replaces the same day and delta text is stable', () => {
  const updated = upsertSnapshot(
    [{ date: '2026-12-13', base: 'USD', fetchedAt: '2026-12-13T08:00:00.000Z', rates: { USD: 1, KES: 129, EUR: 0.9, GBP: 0.8 } }],
    { date: '2026-12-13', base: 'USD', fetchedAt: '2026-12-13T12:00:00.000Z', rates: { USD: 1, KES: 131, EUR: 0.9, GBP: 0.8 } },
  );
  assert.equal(updated.length, 1);
  assert.equal(updated[0].rates.KES, 131);
  assert.equal(formatDelta(1210, 1100, 'compound'), '110 more than the last run');
  assert.equal(formatDelta(10, 10, 'cagr'), 'Same as the last run');
});
