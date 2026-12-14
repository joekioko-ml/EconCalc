import { CURRENCIES, formatNumber } from './formulas.js';

export const RATE_FRESH_MS = 6 * 60 * 60 * 1000;
const UPDATE_RETRY_MS = 15 * 60 * 1000;
const BASE_CURRENCY = 'USD';
const RATE_URL = 'https://open.er-api.com/v6/latest/';

export function isoDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatWhen(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export function emptyRateBook() {
  return { version: 1, from: 'USD', to: 'KES', amount: '', snapshots: [] };
}

export function normalizeRateBook(value) {
  const empty = emptyRateBook();
  if (!value || typeof value !== 'object') return empty;
  const from = CURRENCIES.includes(value.from) ? value.from : empty.from;
  const to = CURRENCIES.includes(value.to) ? value.to : empty.to;
  const amount = typeof value.amount === 'string' || typeof value.amount === 'number' ? String(value.amount) : '';
  const snapshots = Array.isArray(value.snapshots) ? value.snapshots.filter(validSnapshot).slice(0, 20) : [];
  return { version: 1, from, to, amount, snapshots };
}

function validSnapshot(snapshot) {
  if (!snapshot || typeof snapshot !== 'object') return false;
  if (!CURRENCIES.includes(snapshot.base)) return false;
  if (typeof snapshot.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(snapshot.date)) return false;
  if (typeof snapshot.fetchedAt !== 'string' || !Number.isFinite(Date.parse(snapshot.fetchedAt))) return false;
  if (!snapshot.rates || typeof snapshot.rates !== 'object') return false;
  return CURRENCIES.every((code) => Number.isFinite(Number(snapshot.rates[code])) && Number(snapshot.rates[code]) > 0);
}

function byNewest(left, right) {
  return right.date.localeCompare(left.date) || String(right.fetchedAt).localeCompare(String(left.fetchedAt));
}

export function findRate(snapshots, from, to) {
  if (!CURRENCIES.includes(from) || !CURRENCIES.includes(to)) return null;
  if (from === to) {
    return { rate: 1, snapshot: null, previousRate: null, previousDate: '' };
  }
  const [current, ...earlier] = snapshots.filter(validSnapshot).sort(byNewest);
  if (!current) return null;
  const rate = Number(current.rates[to]) / Number(current.rates[from]);
  const prior = earlier.find((snapshot) => snapshot.date < current.date);
  const previousRate = prior ? Number(prior.rates[to]) / Number(prior.rates[from]) : null;
  return { rate, snapshot: current, previousRate, previousDate: prior?.date || '' };
}

export function describeRate(book, now = new Date()) {
  const found = findRate(book.snapshots || [], book.from, book.to);
  if (!found || !Number.isFinite(found.rate)) return null;
  const fetchedAt = found.snapshot?.fetchedAt || '';
  const updatedAt = found.snapshot?.updatedAt || '';
  const nextUpdate = Date.parse(found.snapshot?.nextUpdateAt);
  const age = fetchedAt ? now.getTime() - new Date(fetchedAt).getTime() : Number.POSITIVE_INFINITY;
  const providerDue = Number.isFinite(nextUpdate) && now.getTime() >= nextUpdate;
  const currentDay = found.snapshot?.date === (updatedAt ? now.toISOString().slice(0, 10) : isoDate(now));
  const fresh = Boolean(found.snapshot) && age >= 0 && age < RATE_FRESH_MS
    && (Number.isFinite(nextUpdate) ? !providerDue : currentDay);
  const amount = book.amount === '' || book.amount == null ? null : Number(book.amount);
  const converted = Number.isFinite(amount) && amount > 0 ? amount * found.rate : NaN;
  return {
    from: book.from,
    to: book.to,
    rate: found.rate,
    previousRate: found.previousRate,
    previousDate: found.previousDate,
    fetchedAt,
    updatedAt,
    date: found.snapshot?.date || '',
    fresh,
    providerDue,
    converted: Number.isFinite(converted) ? converted : null,
    amount: Number.isFinite(amount) ? amount : null,
  };
}

export function formatRateMove(current, previous, quote, previousDate, currentDate) {
  if (!Number.isFinite(current) || !Number.isFinite(previous)) return 'The daily move appears after an earlier rate is saved on this device.';
  const difference = current - previous;
  const when = previousDate && currentDate && dayGap(currentDate, previousDate) === 1
    ? 'yesterday'
    : (previousDate ? formatDay(previousDate) : 'the earlier saved day');
  if (Math.abs(difference) < 1e-8) return `No change since ${when}`;
  const sign = difference > 0 ? '+' : '−';
  return `${sign}${formatNumber(Math.abs(difference))} ${quote} since ${when}`;
}

function dayGap(later, earlier) {
  return (Date.parse(later) - Date.parse(earlier)) / 86400000;
}

function formatDay(iso) {
  const date = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

export function upsertSnapshot(snapshots, snapshot) {
  const rest = (snapshots || []).filter((item) => item.date !== snapshot.date);
  return [snapshot, ...rest].sort(byNewest).slice(0, 20);
}

function fromUnixSeconds(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '';
  const date = new Date(seconds * 1000);
  return Number.isFinite(date.getTime()) ? date.toISOString() : '';
}

export async function fetchSnapshot(base, fetchImpl, now, timeoutMs = 8000) {
  if (!CURRENCIES.includes(base)) throw new Error('Choose a currency.');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(`${RATE_URL}${encodeURIComponent(base)}`, { signal: controller.signal });
    if (!response.ok) throw new Error('Exchange rate unavailable.');
    const data = await response.json();
    if (!data || data.result === 'error' || !data.rates) throw new Error('Exchange rate unavailable.');
    const rates = {};
    for (const code of CURRENCIES) {
      const value = Number(data.rates[code]);
      if (!Number.isFinite(value) || value <= 0) throw new Error('Exchange rate unavailable.');
      rates[code] = value;
    }
    const updatedAt = fromUnixSeconds(data.time_last_update_unix);
    const nextUpdateAt = fromUnixSeconds(data.time_next_update_unix);
    return {
      date: updatedAt ? updatedAt.slice(0, 10) : isoDate(now),
      base,
      rates,
      fetchedAt: now.toISOString(),
      updatedAt,
      nextUpdateAt,
    };
  } catch (error) {
    if (error?.name === 'AbortError') throw new Error('Exchange rate timed out.');
    throw new Error(error?.message || 'Exchange rate unavailable.');
  } finally {
    clearTimeout(timer);
  }
}

export async function ensureRates(book, { force = false, now = new Date(), fetchImpl = globalThis.fetch } = {}) {
  const market = { ...book, from: BASE_CURRENCY, to: 'KES' };
  const current = describeRate(market, now);
  const age = now.getTime() - Date.parse(current?.fetchedAt);
  if (!force && current?.fresh) return { book, status: 'ready', message: '' };
  if (!force && current?.providerDue && age >= 0 && age < UPDATE_RETRY_MS) {
    return { book, status: 'stale', message: 'Waiting for the provider’s next update.' };
  }
  try {
    const snapshot = await fetchSnapshot(BASE_CURRENCY, fetchImpl, now);
    const snapshots = upsertSnapshot(book.snapshots, snapshot);
    const latest = describeRate({ ...market, snapshots }, now);
    return {
      book: { ...book, snapshots },
      status: latest.fresh ? 'ready' : 'stale',
      message: latest.fresh ? '' : 'Waiting for the provider’s next update.',
    };
  } catch (error) {
    if (current) return { book, status: 'stale', message: 'Live rate unavailable. Showing the saved rate.' };
    throw new Error(error?.message || 'Exchange rate unavailable.');
  }
}
