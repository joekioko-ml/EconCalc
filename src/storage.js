import { CURRENCIES, isFormula } from './formulas.js';
import { normalizeRateBook } from './rates.js';

export const KEYS = {
  history: 'econcalc.history.v1',
  favorites: 'econcalc.favorites.v1',
  pins: 'econcalc.pins.v1',
  rates: 'econcalc.rates.v1',
  background: 'econcalc-background',
};

export function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw == null) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function cleanHistoryItem(item) {
  if (!item || typeof item !== 'object') return null;
  if (item.answer == null || item.answer === '') return null;
  const answer = Number(item.answer);
  if (typeof item.formula !== 'string' || !Number.isFinite(answer)) return null;
  return {
    formula: item.formula,
    formulaId: typeof item.formulaId === 'string' ? item.formulaId : '',
    answer,
    note: typeof item.note === 'string' ? item.note : '',
    date: typeof item.date === 'string' ? item.date : '',
    unit: typeof item.unit === 'string' ? item.unit : '',
  };
}

export function loadHistory() {
  const modern = readJson(KEYS.history, null);
  const source = Array.isArray(modern) ? modern : readJson('history', []);
  if (!Array.isArray(source)) return [];
  return source.map(cleanHistoryItem).filter(Boolean);
}

export function loadFavorites() {
  const modern = readJson(KEYS.favorites, null);
  const source = Array.isArray(modern) ? modern : readJson('favorites', []);
  if (!Array.isArray(source)) return [];
  return source.filter((id) => isFormula(id));
}

function cleanPin(pin) {
  if (!pin || typeof pin !== 'object' || typeof pin.id !== 'string' || typeof pin.name !== 'string') return null;
  if (!isFormula(pin.formula)) return null;
  const values = pin.values && typeof pin.values === 'object' ? pin.values : {};
  const last = cleanPoint(pin.last);
  const previous = cleanPoint(pin.previous);
  return {
    id: pin.id,
    name: pin.name.slice(0, 40),
    formula: pin.formula,
    values,
    expression: typeof pin.expression === 'string' ? pin.expression : '',
    last,
    previous,
  };
}

function cleanPoint(point) {
  if (!point || typeof point !== 'object') return null;
  if (point.answer == null || point.answer === '') return null;
  const answer = Number(point.answer);
  if (!Number.isFinite(answer)) return null;
  return {
    answer,
    at: typeof point.at === 'string' ? point.at : '',
    rateNote: typeof point.rateNote === 'string' ? point.rateNote : '',
  };
}

export function loadPins() {
  const source = readJson(KEYS.pins, []);
  if (!Array.isArray(source)) return [];
  return source.map(cleanPin).filter(Boolean).slice(0, 3);
}

export function loadRateBook() {
  return normalizeRateBook(readJson(KEYS.rates, null));
}

export function loadBackground() {
  try {
    return localStorage.getItem(KEYS.background);
  } catch {
    return null;
  }
}

export function rememberBackground(value) {
  try {
    localStorage.setItem(KEYS.background, value);
  } catch {
    // The calculator still works if the browser blocks storage.
  }
}

export function nextBackground(backgrounds) {
  const previous = loadBackground();
  const choices = backgrounds.filter((background) => background !== previous);
  const pool = choices.length ? choices : backgrounds;
  return pool[Math.floor(Math.random() * pool.length)];
}

export function currencyDefault(book) {
  return {
    amount: book.amount || '',
    from: CURRENCIES.includes(book.from) ? book.from : 'USD',
    to: CURRENCIES.includes(book.to) ? book.to : 'KES',
  };
}
