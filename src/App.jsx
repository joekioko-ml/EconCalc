import { useEffect, useMemo, useState } from 'react';
import { Bar } from 'react-chartjs-2';
import { BarElement, CategoryScale, Chart as ChartJS, Legend, LinearScale, Tooltip } from 'chart.js';
import { Download, Moon, Search, Star, Sun, Trash2 } from 'lucide-react';
import bg1 from '../images/bg1.jpg';
import bg2 from '../images/bg2.jpg';
import bg3 from '../images/bg3.jpg';
import bg4 from '../images/bg4.jpg';

ChartJS.register(BarElement, CategoryScale, Legend, LinearScale, Tooltip);

const formulas = [['standard', 'Standard Calculator'], ['simple', 'Simple Interest'], ['compound', 'Compound Interest'], ['future', 'Future Value'], ['present', 'Present Value'], ['cagr', 'CAGR'], ['elasticity', 'Price Elasticity of Demand'], ['breakeven', 'Break-Even Analysis'], ['gdpgrowth', 'GDP Growth Rate'], ['inflationadjusted', 'Inflation Adjusted Value'], ['currency', 'Currency Converter']];
const fields = { simple: [['p', 'Principal'], ['r', 'Rate %'], ['t', 'Years']], compound: [['p', 'Principal'], ['r', 'Rate %'], ['t', 'Years']], future: [['pv', 'Present Value'], ['r', 'Rate %'], ['n', 'Years']], present: [['fv', 'Future Value'], ['r', 'Rate %'], ['n', 'Years']], cagr: [['beginning', 'Beginning Value'], ['ending', 'Ending Value'], ['years', 'Years']], elasticity: [['qtyChange', '% Change in Quantity'], ['priceChange', '% Change in Price']], breakeven: [['fixedCosts', 'Fixed Costs'], ['price', 'Price per Unit'], ['variableCost', 'Variable Cost per Unit']], gdpgrowth: [['current', 'Current GDP'], ['previous', 'Previous GDP']], inflationadjusted: [['nominal', 'Nominal Value'], ['inflation', 'Inflation Rate %'], ['years', 'Years']] };
const backgrounds = [bg1, bg2, bg3, bg4];
const load = (key) => { try { return JSON.parse(localStorage.getItem(key)) || []; } catch { return []; } };
const nameFor = (id) => formulas.find(([value]) => value === id)?.[1] || id;
const nextBackground = () => {
  const previous = localStorage.getItem('econcalc-background');
  const choices = backgrounds.filter((background) => background !== previous);
  return choices[Math.floor(Math.random() * choices.length)];
};

function math(id, input) {
  const v = Object.fromEntries(Object.entries(input).map(([key, value]) => [key, Number(value)]));
  if (id === 'simple') return v.p * v.r * v.t / 100;
  if (id === 'compound') return v.p * (1 + v.r / 100) ** v.t;
  if (id === 'future') return v.pv * (1 + v.r / 100) ** v.n;
  if (id === 'present') return v.fv / (1 + v.r / 100) ** v.n;
  if (id === 'cagr') return ((v.ending / v.beginning) ** (1 / v.years) - 1) * 100;
  if (id === 'elasticity') { if (!v.priceChange) throw Error('Price change cannot be zero.'); return v.qtyChange / v.priceChange; }
  if (id === 'breakeven') { if (v.price <= v.variableCost) throw Error('Price must exceed variable cost.'); return v.fixedCosts / (v.price - v.variableCost); }
  if (id === 'gdpgrowth') { if (v.previous <= 0) throw Error('Previous GDP must be positive.'); return ((v.current - v.previous) / v.previous) * 100; }
  if (id === 'inflationadjusted') return v.nominal / (1 + v.inflation / 100) ** v.years;
}

function App() {
  const [formula, setFormula] = useState(''); const [values, setValues] = useState({}); const [expression, setExpression] = useState('');
  const [history, setHistory] = useState(() => load('history')); const [favorites, setFavorites] = useState(() => load('favorites')); const [query, setQuery] = useState('');
  const [result, setResult] = useState(null); const [error, setError] = useState(''); const [dark, setDark] = useState(false); const [busy, setBusy] = useState(false); const [note, setNote] = useState(''); const [background] = useState(nextBackground);
  useEffect(() => localStorage.setItem('history', JSON.stringify(history)), [history]); useEffect(() => localStorage.setItem('favorites', JSON.stringify(favorites)), [favorites]); useEffect(() => localStorage.setItem('econcalc-background', background), [background]);
  const stats = useMemo(() => { const answers = history.map((x) => Number(x.answer)); const counts = history.reduce((all, x) => ({ ...all, [x.formula]: (all[x.formula] || 0) + 1 }), {}); return { counts, top: Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'None', largest: answers.length ? Math.max(...answers) : 0, average: answers.length ? answers.reduce((a, b) => a + b, 0) / answers.length : 0 }; }, [history]);
  const choose = (id) => { setFormula(id); setValues(id === 'currency' ? { amount: '', from: 'USD', to: 'KES' } : {}); setExpression(''); setResult(null); setError(''); setNote(''); };
  const save = (answer, label = nameFor(formula)) => { setResult(Number(answer)); setError(''); setHistory((items) => [...items, { formula: label, answer: Number(answer), note: note.trim(), date: new Date().toLocaleString() }]); setNote(''); };
  const run = async () => { try { setBusy(true); if (formula === 'standard') { if (!expression || !/^[\d+\-*/.()%\s]+$/.test(expression)) throw Error('Enter a valid expression.'); return save(Function(`"use strict"; return (${expression})`)()); } if (formula === 'currency') { const { amount, from, to } = values; if (!amount || !from || !to) throw Error('Complete the currency fields.'); const response = await fetch(`https://open.er-api.com/v6/latest/${from}`); const data = await response.json(); if (!response.ok || !data.rates?.[to]) throw Error('Exchange rate unavailable.'); return save(Number(amount) * data.rates[to], `${from} → ${to}`); } if (!formula || Object.values(values).some((v) => v === '')) throw Error('Complete every field first.'); const answer = math(formula, values); if (!Number.isFinite(answer)) throw Error('Enter valid values.'); save(answer); } catch (err) { setResult(null); setError(err.message || 'Calculation failed.'); } finally { setBusy(false); } };
  const exportHistory = () => { if (!history.length) return setError('There is no history to export.'); const csv = ['Formula,Answer,Date', ...history.map((x) => `"${x.formula}","${x.answer}","${x.date}"`)].join('\n'); const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); const link = document.createElement('a'); link.href = url; link.download = 'econcalc-history.csv'; link.click(); URL.revokeObjectURL(url); };
  const calcKeys = ['C', '(', ')', '/', '7', '8', '9', '*', '4', '5', '6', '-', '1', '2', '3', '+', '0', '.', '%', '='];
  const press = (key) => { if (key === 'C') return setExpression(''); if (key === '=') return run(); if (key === '%') return setExpression((text) => text ? `${text}/100` : text); setExpression((text) => text + key); };
  const chart = { labels: Object.keys(stats.counts), datasets: [{ label: 'Times used', data: Object.values(stats.counts), backgroundColor: 'rgba(125,211,252,.55)', borderRadius: 7 }] };
  return <div className={`app ${dark ? 'dark' : ''}`} style={{ backgroundImage: `url(${background})` }}><div className="overlay"><header><div><p className="eyebrow">FINANCIAL TOOLKIT</p><h1>EconCalc</h1></div><button className="icon" aria-label="Toggle theme" onClick={() => setDark(!dark)}>{dark ? <Sun /> : <Moon />}</button></header>
    <section className="hero glass"><p className="eyebrow">MAKE CONFIDENT DECISIONS</p><h2>Economics made simple.</h2><p>Practical financial calculations, currency conversion, and personal usage insights in one place.</p></section>
    <section className="dashboard">{[['Total calculations', history.length], ['Favorite formula', stats.top], ['Largest result', stats.largest.toLocaleString()], ['Average result', stats.average.toFixed(2)]].map(([title, value]) => <article className="glass stat" key={title}><span>{title}</span><strong>{value}</strong></article>)}</section>
    <section className="glass chart"><p className="eyebrow">ACTIVITY</p><h2>Calculator usage</h2>{history.length ? <Bar data={chart} options={{ plugins: { legend: { labels: { color: '#fff' } } }, scales: { x: { ticks: { color: '#fff' }, grid: { color: 'rgba(255,255,255,.1)' } }, y: { beginAtZero: true, ticks: { color: '#fff', precision: 0 }, grid: { color: 'rgba(255,255,255,.1)' } } } }} /> : <p className="empty">Your usage chart will appear after the first calculation.</p>}</section>
    <main><aside className="glass panel"><h2>History</h2><label className="search"><Search size={16} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search history" /></label><ul>{history.map((x, i) => ({ ...x, i })).filter((x) => `${x.formula} ${x.note || ''}`.toLowerCase().includes(query.toLowerCase())).reverse().map((x) => <li key={`${x.date}-${x.i}`}><div><strong>{x.formula}</strong><span>{Number(x.answer).toLocaleString()} · {x.date}</span>{x.note && <span>Note: {x.note}</span>}</div><button aria-label="Delete history item" onClick={() => setHistory(history.filter((_, i) => i !== x.i))}><Trash2 size={16} /></button></li>)}{!history.length && <li className="muted">No calculations yet.</li>}</ul></aside>
    <aside className="glass panel"><h2>Favorites</h2><ul>{favorites.map((x) => <li key={x}><button className="favorite" onClick={() => choose(x)}><Star size={16} fill="currentColor" />{nameFor(x)}</button></li>)}{!favorites.length && <li className="muted">Save a calculator for quick access.</li>}</ul></aside>
    <section className="glass calculator"><div><p className="eyebrow">CALCULATOR</p><h2>Run the numbers</h2></div><label>Choose a formula<select value={formula} onChange={(e) => choose(e.target.value)}><option value="">Select formula</option>{formulas.map(([id, name]) => <option value={id} key={id}>{name}</option>)}</select></label>
    {formula === 'standard' && <div className="standard"><input readOnly value={expression} placeholder="0" /><div className="keypad">{calcKeys.map((key) => <button className={key === '=' ? 'primary' : ''} onClick={() => press(key)} key={key}>{key}</button>)}</div></div>}
    {formula === 'currency' && <div className="fields"><label>Amount<input type="number" min="0" value={values.amount || ''} onChange={(e) => setValues({ ...values, amount: e.target.value })} /></label><label>From<select value={values.from} onChange={(e) => setValues({ ...values, from: e.target.value })}>{['USD', 'KES', 'EUR', 'GBP'].map((x) => <option key={x}>{x}</option>)}</select></label><button className="swap" onClick={() => setValues({ ...values, from: values.to, to: values.from })}>Swap currencies</button><label>To<select value={values.to} onChange={(e) => setValues({ ...values, to: e.target.value })}>{['KES', 'USD', 'EUR', 'GBP'].map((x) => <option key={x}>{x}</option>)}</select></label></div>}
    {fields[formula] && <div className="fields">{fields[formula].map(([id, label]) => <label key={id}>{label}<input type="number" value={values[id] || ''} onChange={(e) => setValues({ ...values, [id]: e.target.value })} /></label>)}</div>}
    <div className="actions"><button className="primary" disabled={!formula || busy} onClick={run}>{busy ? 'Converting…' : 'Calculate'}</button><button disabled={!formula} onClick={() => setFavorites(favorites.includes(formula) ? favorites : [...favorites, formula])}><Star size={16} />Favorite</button><button onClick={exportHistory}><Download size={16} />Export</button></div><div className={`result ${error ? 'error' : ''}`} aria-live="polite"><span>{error ? 'Unable to calculate' : 'Result'}</span><strong>{error || (result === null ? '—' : result.toLocaleString())}</strong></div><label>Notes<textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Leave a note for this calculation…" /></label></section></main></div></div>;
}
export default App;
