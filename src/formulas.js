import { evaluateExpression } from './arithmetic.js';

export const CURRENCIES = ['USD', 'KES', 'EUR', 'GBP'];

export const FORMULAS = [
  ['standard', 'Standard Calculator'],
  ['simple', 'Simple Interest'],
  ['compound', 'Compound Interest'],
  ['future', 'Future Value'],
  ['present', 'Present Value'],
  ['cagr', 'CAGR'],
  ['elasticity', 'Price Elasticity of Demand'],
  ['breakeven', 'Break-Even Analysis'],
  ['gdpgrowth', 'GDP Growth Rate'],
  ['inflationadjusted', 'Inflation Adjusted Value'],
  ['currency', 'Currency Converter'],
];

export const FIELDS = {
  simple: [['p', 'Principal'], ['r', 'Rate %'], ['t', 'Years']],
  compound: [['p', 'Principal'], ['r', 'Rate %'], ['t', 'Years']],
  future: [['pv', 'Present Value'], ['r', 'Rate %'], ['n', 'Years']],
  present: [['fv', 'Future Value'], ['r', 'Rate %'], ['n', 'Years']],
  cagr: [['beginning', 'Beginning Value'], ['ending', 'Ending Value'], ['years', 'Years']],
  elasticity: [['qtyChange', '% Change in Quantity'], ['priceChange', '% Change in Price']],
  breakeven: [['fixedCosts', 'Fixed Costs'], ['price', 'Price per Unit'], ['variableCost', 'Variable Cost per Unit']],
  gdpgrowth: [['current', 'Current GDP'], ['previous', 'Previous GDP']],
  inflationadjusted: [['nominal', 'Nominal Value'], ['inflation', 'Inflation Rate %'], ['years', 'Years']],
};

const SENTENCES = {
  standard: 'This is the value of the arithmetic expression.',
  simple: 'Simple interest is principal × annual rate × years. The result is the interest only.',
  compound: 'Compound amount is principal × (1 + annual rate) ^ years, compounded once a year. The result includes the principal.',
  future: 'Future value grows a present amount by the annual rate for the given years, compounded once a year.',
  present: 'Present value is the amount today that reaches the future value at the annual rate, compounded once a year.',
  cagr: 'CAGR is the steady annual rate that links the beginning value to the ending value.',
  elasticity: 'Price elasticity is the percent change in quantity divided by the percent change in price.',
  breakeven: 'Break-even is the number of units where price covers fixed costs and variable cost.',
  gdpgrowth: 'GDP growth is the percent change from the previous period to the current period.',
  inflationadjusted: 'This discounts a nominal amount by the annual inflation rate across the years.',
  currency: 'Currency conversion multiplies the amount by the exchange rate.',
};

export function nameFor(id) {
  return FORMULAS.find(([value]) => value === id)?.[1] || id;
}

export function sentenceFor(id) {
  return SENTENCES[id] || '';
}

export function isFormula(id) {
  return FORMULAS.some(([value]) => value === id);
}

function requiredNumber(value, label) {
  if (value === '' || value == null) throw new Error(`Enter ${label}.`);
  const number = Number(value);
  if (!Number.isFinite(number)) throw new Error(`Enter a valid ${label}.`);
  return number;
}

function positive(value, label) {
  const number = requiredNumber(value, label);
  if (number <= 0) throw new Error(`${label} must be greater than zero.`);
  return number;
}

function nonNegative(value, label) {
  const number = requiredNumber(value, label);
  if (number < 0) throw new Error(`${label} cannot be negative.`);
  return number;
}

function annualRate(value, label) {
  const number = requiredNumber(value, label);
  if (number <= -100) throw new Error(`${label} must be greater than -100%.`);
  return number;
}

export function validateCurrency(values) {
  const amount = positive(values.amount, 'Amount');
  if (!CURRENCIES.includes(values.from) || !CURRENCIES.includes(values.to)) throw new Error('Choose both currencies.');
  return { amount, from: values.from, to: values.to };
}

export function evaluateFormula(id, values, expression) {
  if (id === 'standard') return evaluateExpression(expression);
  if (id === 'currency') throw new Error('Currency conversion needs a rate.');
  if (!FIELDS[id]) throw new Error('Choose a formula.');
  for (const [key, label] of FIELDS[id]) {
    if (values[key] === '' || values[key] == null) throw new Error(`Enter ${label}.`);
  }

  if (id === 'simple') {
    const principal = positive(values.p, 'Principal');
    const rate = annualRate(values.r, 'Rate');
    const years = nonNegative(values.t, 'Years');
    return principal * rate * years / 100;
  }
  if (id === 'compound') {
    const principal = positive(values.p, 'Principal');
    const rate = annualRate(values.r, 'Rate');
    const years = nonNegative(values.t, 'Years');
    return principal * (1 + rate / 100) ** years;
  }
  if (id === 'future') {
    const present = positive(values.pv, 'Present value');
    const rate = annualRate(values.r, 'Rate');
    const years = nonNegative(values.n, 'Years');
    return present * (1 + rate / 100) ** years;
  }
  if (id === 'present') {
    const future = positive(values.fv, 'Future value');
    const rate = annualRate(values.r, 'Rate');
    const years = nonNegative(values.n, 'Years');
    return future / (1 + rate / 100) ** years;
  }
  if (id === 'cagr') {
    const beginning = positive(values.beginning, 'Beginning value');
    const ending = positive(values.ending, 'Ending value');
    const years = positive(values.years, 'Years');
    return ((ending / beginning) ** (1 / years) - 1) * 100;
  }
  if (id === 'elasticity') {
    const quantityChange = requiredNumber(values.qtyChange, '% change in quantity');
    const priceChange = requiredNumber(values.priceChange, '% change in price');
    if (priceChange === 0) throw new Error('Price change cannot be zero.');
    return quantityChange / priceChange;
  }
  if (id === 'breakeven') {
    const fixedCosts = nonNegative(values.fixedCosts, 'Fixed costs');
    const price = requiredNumber(values.price, 'Price per unit');
    const variableCost = nonNegative(values.variableCost, 'Variable cost per unit');
    if (price <= variableCost) throw new Error('Price must exceed variable cost.');
    return fixedCosts / (price - variableCost);
  }
  if (id === 'gdpgrowth') {
    const current = requiredNumber(values.current, 'Current GDP');
    const previous = positive(values.previous, 'Previous GDP');
    return ((current - previous) / previous) * 100;
  }
  if (id === 'inflationadjusted') {
    const nominal = requiredNumber(values.nominal, 'Nominal value');
    const inflation = annualRate(values.inflation, 'Inflation rate');
    const years = nonNegative(values.years, 'Years');
    return nominal / (1 + inflation / 100) ** years;
  }
  throw new Error('Choose a formula.');
}

export function formatNumber(value) {
  if (!Number.isFinite(value)) return '—';
  const absolute = Math.abs(value);
  const digits = absolute >= 1000 ? 2 : absolute >= 1 ? 4 : 6;
  return value.toLocaleString(undefined, { maximumFractionDigits: digits });
}

export function formatAnswer(formula, answer, values = {}) {
  if (!Number.isFinite(answer)) return '—';
  if (formula === 'currency') return `${formatNumber(answer)} ${values.to || ''}`.trim();
  if (formula === 'cagr' || formula === 'gdpgrowth') return `${formatNumber(answer)}%`;
  if (formula === 'breakeven') return `${formatNumber(answer)} units`;
  return formatNumber(answer);
}

export function formatDelta(current, previous, formula, values = {}) {
  if (!Number.isFinite(current) || !Number.isFinite(previous)) return '';
  const difference = current - previous;
  if (Math.abs(difference) < 1e-8) return 'Same as the last run';
  const direction = difference > 0 ? 'more' : 'less';
  const magnitude = formatNumber(Math.abs(difference));
  if (formula === 'cagr' || formula === 'gdpgrowth') return `${magnitude} percentage points ${direction} than the last run`;
  if (formula === 'currency') return `${magnitude} ${values.to || ''} ${direction} than the last run`.replace('  ', ' ');
  if (formula === 'breakeven') return `${magnitude} units ${direction} than the last run`;
  return `${magnitude} ${direction} than the last run`;
}

export function inputSummary(formula, values = {}, expression = '') {
  if (formula === 'standard') return expression || 'No expression yet';
  if (formula === 'currency') return `${values.amount || '—'} ${values.from || ''} → ${values.to || ''}`.trim();
  const fields = FIELDS[formula] || [];
  return fields.map(([key, label]) => `${label} ${values[key] ?? '—'}`).join(' · ');
}

export function csvEscape(value) {
  const text = String(value ?? '');
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}
