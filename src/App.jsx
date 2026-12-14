import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bar } from 'react-chartjs-2';
import { BarElement, CategoryScale, Chart as ChartJS, Legend, LinearScale, Tooltip } from 'chart.js';
import { Download, Moon, Pin, Search, Share2, Star, Sun, Trash2 } from 'lucide-react';
import bg1 from '../images/bg1.jpg';
import bg2 from '../images/bg2.jpg';
import bg3 from '../images/bg3.jpg';
import bg4 from '../images/bg4.jpg';
import {
  CURRENCIES,
  FIELDS,
  FORMULAS,
  csvEscape,
  evaluateFormula,
  formatAnswer,
  formatDelta,
  formatNumber,
  inputSummary,
  nameFor,
  sentenceFor,
  validateCurrency,
} from './formulas.js';
import { describeRate, ensureRates, formatRateMove, formatWhen } from './rates.js';
import {
  KEYS,
  currencyDefault,
  loadFavorites,
  loadHistory,
  loadPins,
  loadRateBook,
  nextBackground,
  rememberBackground,
  writeJson,
} from './storage.js';

ChartJS.register(BarElement, CategoryScale, Legend, LinearScale, Tooltip);

const BACKGROUNDS = [bg1, bg2, bg3, bg4];
const MAX_PINS = 3;
const CALC_KEYS = ['C', '(', ')', '/', '7', '8', '9', '*', '4', '5', '6', '-', '1', '2', '3', '+', '0', '.', '%', '='];

function sameUnits(pin, formula, values) {
  return pin?.formula === formula && (formula !== 'currency'
    || (pin.values.from === values.from && pin.values.to === values.to));
}

function rateTimestamp(quote) {
  if (quote.updatedAt) return `Provider updated ${formatWhen(quote.updatedAt)}`;
  if (quote.fetchedAt) return `Checked ${formatWhen(quote.fetchedAt)}`;
  return '';
}

function currencyNote(quote, stale) {
  if (quote.from === quote.to) return 'No exchange rate is needed for the same currency.';
  return `${stale ? 'Saved rate. ' : ''}${rateTimestamp(quote)}.`;
}

function quoteForPin(pin, book) {
  if (pin.formula !== 'currency') return null;
  const { amount, from, to } = pin.values;
  return describeRate({ ...book, amount, from, to });
}

export default function App() {
  const [formula, setFormula] = useState('');
  const [values, setValues] = useState({});
  const [expression, setExpression] = useState('');
  const [history, setHistory] = useState(loadHistory);
  const [favorites, setFavorites] = useState(loadFavorites);
  const [pins, setPins] = useState(loadPins);
  const [activePinId, setActivePinId] = useState(null);
  const [query, setQuery] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [dark, setDark] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [background] = useState(() => nextBackground(BACKGROUNDS));
  const [rateBook, setRateBook] = useState(loadRateBook);
  const [rateStatus, setRateStatus] = useState('loading');
  const [rateMessage, setRateMessage] = useState('');
  const [pinDraft, setPinDraft] = useState(null);
  const [ratePinDraft, setRatePinDraft] = useState(null);
  const [shareNote, setShareNote] = useState('');
  const [storageWarning, setStorageWarning] = useState('');
  const runToken = useRef(0);
  const rateRequest = useRef(null);
  const rateBookRef = useRef(rateBook);
  const calculatorHeading = useRef(null);
  rateBookRef.current = rateBook;

  useEffect(() => { if (!writeJson(KEYS.history, history)) setStorageWarning('This browser blocked saving on this device.'); }, [history]);
  useEffect(() => { writeJson(KEYS.favorites, favorites); }, [favorites]);
  useEffect(() => {
    const saved = writeJson(KEYS.pins, pins);
    if (!saved && pins.length) setStorageWarning('This browser blocked saving on this device.');
  }, [pins]);
  useEffect(() => { writeJson(KEYS.rates, rateBook); }, [rateBook]);
  useEffect(() => { rememberBackground(background); }, [background]);

  const loadRates = useCallback((force = false) => {
    if (rateRequest.current) return rateRequest.current;
    if (force) setRateStatus('loading');
    rateRequest.current = ensureRates(rateBookRef.current, { force })
      .then((next) => {
        setRateBook((current) => current.snapshots === next.book.snapshots
          ? current : { ...current, snapshots: next.book.snapshots });
        setRateStatus(next.status);
        setRateMessage(next.message || '');
        return next;
      })
      .catch((loadError) => {
        setRateStatus('error');
        setRateMessage(loadError.message || 'Exchange rate unavailable.');
        throw loadError;
      })
      .finally(() => { rateRequest.current = null; });
    return rateRequest.current;
  }, []);

  useEffect(() => {
    const checkRates = () => {
      if (!document.hidden) loadRates().catch(() => {});
    };
    checkRates();
    const timer = window.setInterval(checkRates, 15 * 60 * 1000);
    document.addEventListener('visibilitychange', checkRates);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', checkRates);
    };
  }, [loadRates]);

  const quote = describeRate(rateBook);
  const activePin = pins.find((pin) => pin.id === activePinId) || null;
  const stats = useMemo(() => {
    const counts = history.reduce((all, item) => ({ ...all, [item.formula]: (all[item.formula] || 0) + 1 }), {});
    const top = Object.entries(counts).sort((left, right) => right[1] - left[1])[0]?.[0] || 'None';
    return { counts, top };
  }, [history]);

  const cancelRun = () => {
    runToken.current += 1;
    setBusy(false);
  };

  const clearResult = () => {
    cancelRun();
    setResult(null);
    setError('');
    setShareNote('');
  };

  const changeValues = (nextValues) => {
    clearResult();
    setValues(nextValues);
  };

  const changeExpression = (nextExpression) => {
    clearResult();
    setExpression(nextExpression);
  };

  const choose = (id) => {
    cancelRun();
    setFormula(id);
    setValues(id === 'currency' ? currencyDefault(rateBookRef.current) : {});
    setExpression('');
    setResult(null);
    setError('');
    setNote('');
    setPinDraft(null);
    setShareNote('');
    setActivePinId(null);
  };

  const openPin = (pin) => {
    cancelRun();
    setActivePinId(pin.id);
    setFormula(pin.formula);
    setValues(pin.formula === 'currency' ? { ...currencyDefault(rateBookRef.current), ...pin.values } : { ...pin.values });
    setExpression(pin.expression || '');
    setError('');
    setNote('');
    setPinDraft(null);
    setShareNote('');
    const quote = quoteForPin(pin, rateBook);
    if (quote?.converted != null) {
      setResult({
        answer: quote.converted,
        formula: 'currency',
        values: pin.values,
        rateNote: currencyNote(quote, rateStatus === 'stale' || !quote.fresh),
      });
    } else if (pin.last) {
      setResult({
        answer: pin.last.answer,
        formula: pin.formula,
        values: pin.values,
        at: pin.last.at,
        saved: true,
        delta: formatDelta(pin.last.answer, pin.previous?.answer, pin.formula, pin.values),
        rateNote: pin.last.rateNote || '',
      });
    } else {
      setResult(null);
    }
    calculatorHeading.current?.focus();
  };

  const applyAnswer = (answer, { formulaId, inputValues, rateNote = '' }) => {
    if (!Number.isFinite(answer)) throw new Error('Result is too large. Try smaller values.');
    const at = new Date().toISOString();
    const previous = sameUnits(activePin, formulaId, inputValues) ? activePin.last : null;
    const delta = formatDelta(answer, previous?.answer, formulaId, inputValues);
    setResult({ answer, formula: formulaId, values: inputValues, expression, at, saved: false, delta, rateNote });
    setError('');
    setHistory((items) => [...items, {
      formula: nameFor(formulaId),
      formulaId,
      answer,
      note: note.trim(),
      date: new Date().toLocaleString(),
      unit: formatAnswer(formulaId, answer, inputValues),
    }]);
    setNote('');
    if (activePinId) {
      setPins((items) => items.map((pin) => (pin.id === activePinId ? {
        ...pin,
        formula: formulaId,
        values: inputValues,
        expression: formulaId === 'standard' ? expression : pin.expression,
        previous,
        last: { answer, at, rateNote },
      } : pin)));
    }
  };

  const run = async () => {
    if (!formula || busy) return;
    const token = runToken.current + 1;
    runToken.current = token;
    try {
      setBusy(true);
      setError('');
      if (formula === 'currency') {
        const fields = validateCurrency(values);
        const sameCurrency = fields.from === fields.to;
        const next = sameCurrency ? null : await loadRates();
        if (runToken.current !== token) return;
        const priced = describeRate({ ...(next?.book || rateBookRef.current), ...fields });
        if (!priced) throw new Error(next?.message || 'Exchange rate unavailable.');
        const rateNote = currencyNote(priced, next?.status === 'stale');
        applyAnswer(fields.amount * priced.rate, { formulaId: 'currency', inputValues: values, rateNote });
        return;
      }
      const answer = evaluateFormula(formula, values, expression);
      applyAnswer(answer, { formulaId: formula, inputValues: values });
    } catch (runError) {
      if (runToken.current !== token) return;
      setResult(null);
      setError(runError.message || 'Calculation failed.');
    } finally {
      if (runToken.current === token) setBusy(false);
    }
  };

  const press = (key) => {
    if (key === 'C') return changeExpression('');
    if (key === '=') return run();
    if (key === '%' && !expression) return;
    changeExpression(`${expression}${key}`.slice(0, 256));
  };

  const addPin = (name, snapshot) => {
    if (pins.length >= MAX_PINS) return null;
    const { formula, values, expression = '', answer, at, rateNote } = snapshot;
    const pin = {
      id: globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      name: name.trim().slice(0, 40),
      formula,
      values,
      expression,
      last: { answer, at, rateNote },
      previous: null,
    };
    setPins((items) => items.length < MAX_PINS ? [...items, pin] : items);
    return pin;
  };

  const confirmPin = () => {
    const name = (pinDraft ?? '').trim();
    if (!name || !formula) return;
    if (activePin) {
      setPins((items) => items.map((pin) => (pin.id === activePin.id ? { ...pin, name: name.slice(0, 40) } : pin)));
      setPinDraft(null);
      return;
    }
    if (!result) return;
    const pin = addPin(name, result);
    if (!pin) return;
    setActivePinId(pin.id);
    setPinDraft(null);
  };

  const confirmRatePin = () => {
    if (!ratePinDraft?.trim() || quote?.converted == null) return;
    const pin = addPin(ratePinDraft, {
      formula: 'currency',
      values: { amount: rateBook.amount, from: quote.from, to: quote.to },
      answer: quote.converted,
      at: new Date().toISOString(),
      rateNote: currencyNote(quote, rateStatus === 'stale' || !quote.fresh),
    });
    if (pin) setRatePinDraft(null);
  };

  const shareResult = async () => {
    if (!result) return;
    const title = activePin?.name || nameFor(result.formula);
    const { origin, pathname } = window.location;
    const text = [
      `${title}: ${formatAnswer(result.formula, result.answer, result.values)}`,
      sentenceFor(result.formula), result.rateNote, `${origin}${pathname}`,
    ].filter(Boolean).join('\n');
    try {
      if (navigator.share) {
        await navigator.share({ title: 'EconCalc', text });
        setShareNote('Shared');
        return;
      }
      await navigator.clipboard.writeText(text);
      setShareNote('Copied');
    } catch (shareError) {
      if (shareError?.name === 'AbortError') return;
      setShareNote(text);
    }
  };

  const exportHistory = () => {
    if (!history.length) return setError('There is no history to export.');
    const lines = ['Formula,Answer,Unit,Note,Date', ...history.map((item) => [item.formula, item.answer, item.unit, item.note, item.date].map(csvEscape).join(','))];
    const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'econcalc-history.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const visibleHistory = history
    .map((item, index) => ({ ...item, index }))
    .filter((item) => `${item.formula} ${item.note || ''}`.toLowerCase().includes(query.toLowerCase()))
    .reverse();

  const chart = {
    labels: Object.keys(stats.counts),
    datasets: [{ label: 'Times used', data: Object.values(stats.counts), backgroundColor: 'rgba(125,211,252,.55)', borderRadius: 7 }],
  };

  return (
    <div className={`app ${dark ? 'dark' : ''}`} style={{ backgroundImage: `url(${background})` }}>
      <div className="overlay">
        <header>
          <div>
            <p className="eyebrow">Financial toolkit</p>
            <h1>EconCalc</h1>
            <p className="tagline">Your number today. Economics made simple.</p>
          </div>
          <button className="icon" aria-label="Toggle theme" onClick={() => setDark(!dark)}>{dark ? <Sun /> : <Moon />}</button>
        </header>
        {storageWarning && <p className="formula-note storage-warning" role="status">{storageWarning}</p>}

        <RateCard
          book={rateBook}
          quote={quote}
          status={rateStatus}
          message={rateMessage}
          onChange={(patch) => {
            setRatePinDraft(null);
            setRateBook((current) => ({ ...current, ...patch }));
          }}
          onRefresh={() => loadRates(true).catch(() => {})}
          canPin={pins.length < MAX_PINS}
          pinDraft={ratePinDraft}
          onPin={() => setRatePinDraft(`${quote.from} to ${quote.to}`)}
          onPinNameChange={setRatePinDraft}
          onPinSave={confirmRatePin}
          onPinCancel={() => setRatePinDraft(null)}
        />

        <PinBoard pins={pins} activeId={activePinId} book={rateBook} rateStatus={rateStatus} onOpen={openPin} onRemove={(id) => {
          setPins((items) => items.filter((pin) => pin.id !== id));
          if (activePinId === id) {
            setActivePinId(null);
            setPinDraft(null);
          }
        }} />

        <div className="work">
          <section
            className="glass calculator"
            onKeyDown={(event) => {
              if (event.key === 'Enter' && event.target.tagName === 'INPUT' && !event.target.form) {
                event.preventDefault();
                run();
              }
            }}
          >
            <div>
              <p className="eyebrow">Calculator</p>
              <h2 ref={calculatorHeading} tabIndex={-1}>{activePin ? activePin.name : 'Run the numbers'}</h2>
            </div>
            <label>
              Choose a formula
              <select value={formula} onChange={(event) => choose(event.target.value)}>
                <option value="">Select formula</option>
                {FORMULAS.map(([id, label]) => <option value={id} key={id}>{label}</option>)}
              </select>
            </label>
            {formula && <p className="formula-note">{sentenceFor(formula)}</p>}
            {formula === 'standard' && (
              <div className="standard">
                <input value={expression} onChange={(event) => changeExpression(event.target.value)} maxLength={256} placeholder="0" aria-label="Expression" />
                <div className="keypad">
                  {CALC_KEYS.map((key) => <button className={key === '=' ? 'primary' : ''} type="button" onClick={() => press(key)} key={key}>{key}</button>)}
                </div>
              </div>
            )}
            {formula === 'currency' && (
              <CurrencyFields values={values} onChange={changeValues} />
            )}
            {FIELDS[formula] && (
              <div className="fields">
                {FIELDS[formula].map(([id, label]) => (
                  <label key={id}>
                    {label}
                    <input type="number" step="any" value={values[id] ?? ''} onChange={(event) => changeValues({ ...values, [id]: event.target.value })} />
                  </label>
                ))}
              </div>
            )}
            <div className="actions">
              <button className="primary" type="button" disabled={!formula || busy} onClick={run}>{busy ? 'Working…' : 'Calculate'}</button>
              <button type="button" disabled={!activePin && (!result || pins.length >= MAX_PINS)} onClick={() => setPinDraft(activePin?.name || nameFor(formula))}>
                <Pin size={16} />{activePin ? 'Rename' : 'Pin scenario'}
              </button>
              <button type="button" disabled={!result} onClick={shareResult}><Share2 size={16} />Share</button>
              <button type="button" disabled={!formula} onClick={() => setFavorites((items) => items.includes(formula) ? items.filter((id) => id !== formula) : [...items, formula])}>
                <Star size={16} fill={favorites.includes(formula) ? 'currentColor' : 'none'} />{favorites.includes(formula) ? 'Favorited' : 'Favorite'}
              </button>
              <button type="button" onClick={exportHistory}><Download size={16} />Export</button>
            </div>
            {pinDraft != null && (
              <PinNameForm
                name={pinDraft}
                onChange={setPinDraft}
                onSave={confirmPin}
                onCancel={() => setPinDraft(null)}
                disabled={!activePin && (!result || pins.length >= MAX_PINS)}
              />
            )}
            {!activePin && pins.length >= MAX_PINS && <p className="formula-note">Three scenarios are pinned. Remove one to pin another.</p>}
            <div className={`result ${error ? 'error' : ''}`} aria-live="polite">
              <span>{error ? 'Unable to calculate' : (result?.saved ? 'Saved result' : 'Result')}</span>
              <strong>{error || (result ? formatAnswer(result.formula, result.answer, result.values) : '—')}</strong>
              {!error && result && <p>{sentenceFor(result.formula)}</p>}
              {!error && result?.delta && <p className="delta">{result.delta}</p>}
              {!error && result?.rateNote && <p>{result.rateNote}</p>}
            </div>
            {shareNote && <p className="formula-note share-note" role="status">{shareNote}</p>}
            <label>
              Notes
              <textarea value={note} onChange={(event) => setNote(event.target.value)} placeholder="Leave a note for this calculation…" />
            </label>
          </section>

          <div className="side">
            <aside className="glass panel">
              <h2>History</h2>
              <label className="search">
                <Search size={16} />
                <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search history" aria-label="Search history" />
              </label>
              <ul>
                {visibleHistory.map((item) => (
                  <li key={`${item.date}-${item.index}`}>
                    <div>
                      <strong>{item.formula}</strong>
                      <span>{item.unit || formatNumber(item.answer)} · {item.date}</span>
                      {item.note && <span>Note: {item.note}</span>}
                    </div>
                    <button type="button" aria-label="Delete history item" onClick={() => setHistory(history.filter((_, index) => index !== item.index))}><Trash2 size={16} /></button>
                  </li>
                ))}
                {!visibleHistory.length && <li className="muted">No calculations yet.</li>}
              </ul>
            </aside>
            <aside className="glass panel">
              <h2>Favorites</h2>
              <ul>
                {favorites.map((id) => (
                  <li key={id}>
                    <button className="favorite" type="button" onClick={() => choose(id)}><Star size={16} fill="currentColor" />{nameFor(id)}</button>
                    <button type="button" aria-label={`Remove ${nameFor(id)} from favorites`} onClick={() => setFavorites(favorites.filter((item) => item !== id))}><Trash2 size={16} /></button>
                  </li>
                ))}
                {!favorites.length && <li className="muted">Save a calculator for quick access.</li>}
              </ul>
            </aside>
          </div>
        </div>

        <section className="dashboard" aria-label="Usage summary">
          {[
            ['Calculations', history.length],
            ['Most-used formula', stats.top],
            ['Pinned scenarios', pins.length],
            ['Rates last checked', quote?.fetchedAt ? formatWhen(quote.fetchedAt) : '—'],
          ].map(([title, value]) => (
            <article className="glass stat" key={title}><span>{title}</span><strong>{value}</strong></article>
          ))}
        </section>
        <section className="glass chart">
          <p className="eyebrow">Activity</p>
          <h2>Calculator usage</h2>
          {history.length ? <Bar data={chart} options={{ plugins: { legend: { labels: { color: '#fff' } } }, scales: { x: { ticks: { color: '#fff' }, grid: { color: 'rgba(255,255,255,.1)' } }, y: { beginAtZero: true, ticks: { color: '#fff', precision: 0 }, grid: { color: 'rgba(255,255,255,.1)' } } } }} /> : <p className="empty">Your usage chart will appear after the first calculation.</p>}
        </section>
      </div>
    </div>
  );
}

function RateCard({ book, quote, status, message, onChange, onRefresh, canPin, pinDraft, onPin, onPinNameChange, onPinSave, onPinCancel }) {
  const sameCurrency = book.from === book.to;
  const canConvert = quote?.converted != null;
  const stale = status === 'stale' || !quote?.fresh;
  const move = quote && !sameCurrency
    ? formatRateMove(quote.rate, quote.previousRate, quote.to, quote.previousDate, quote.date)
    : '';
  const statusLine = sameCurrency
    ? 'No exchange rate is needed for the same currency.'
    : [quote && stale && 'Saved rate', quote && rateTimestamp(quote),
      quote?.updatedAt && `Checked ${formatWhen(quote.fetchedAt)}`,
      status === 'loading' ? 'Checking for updates…' : message].filter(Boolean).join(' · ');

  return (
    <section className="glass today" aria-label="Today's rate">
      <div className="today-layout">
        <div>
          <p className="eyebrow">Today’s rate</p>
          <p className="today-rate">{quote ? `1 ${quote.from} = ${formatNumber(quote.rate)} ${quote.to}` : status === 'loading' ? 'Checking rate…' : 'Rate unavailable'}</p>
          {move && <p className="today-move">{move}</p>}
          <div className="pair">
            <label>
              From
              <select value={book.from} onChange={(event) => onChange({ from: event.target.value })}>
                {CURRENCIES.map((code) => <option key={code}>{code}</option>)}
              </select>
            </label>
            <button className="swap" type="button" onClick={() => onChange({ from: book.to, to: book.from })}>Swap</button>
            <label>
              To
              <select value={book.to} onChange={(event) => onChange({ to: event.target.value })}>
                {CURRENCIES.map((code) => <option key={code}>{code}</option>)}
              </select>
            </label>
            <button className="swap" type="button" onClick={onRefresh} disabled={status === 'loading' || sameCurrency}>Refresh</button>
          </div>
        </div>
        <div className="today-amount">
          <label>
            Amount to convert
            <input
              type="number"
              min="0"
              step="any"
              inputMode="decimal"
              value={book.amount}
              placeholder="Optional"
              onChange={(event) => onChange({ amount: event.target.value })}
            />
          </label>
          {canConvert && <p className="today-total" aria-live="polite">{`${formatNumber(quote.amount)} ${quote.from} = ${formatNumber(quote.converted)} ${quote.to}`}</p>}
          {book.amount && !canConvert && <p className="today-total">{quote ? 'Enter a positive amount within range.' : 'A rate is needed to convert this amount.'}</p>}
          {canConvert && pinDraft == null && (
            <button className="swap rate-pin" type="button" onClick={onPin} disabled={!canPin}><Pin size={16} />Pin amount</button>
          )}
          {pinDraft != null && <PinNameForm name={pinDraft} onChange={onPinNameChange} onSave={onPinSave} onCancel={onPinCancel} disabled={!canPin || !canConvert} />}
        </div>
      </div>
      <p className="today-status" aria-live="polite">{statusLine}{quote?.fetchedAt && <> · <a href="https://www.exchangerate-api.com/">Rates by Exchange Rate API</a></>}</p>
    </section>
  );
}

function PinNameForm({ name, onChange, onSave, onCancel, disabled }) {
  return (
    <form className="pin-draft" onSubmit={(event) => { event.preventDefault(); onSave(); }}>
      <label>
        Scenario name
        <input value={name} maxLength={40} autoFocus onChange={(event) => onChange(event.target.value)} />
      </label>
      <button className="primary swap" type="submit" disabled={disabled || !name.trim()}>Save pin</button>
      <button className="swap" type="button" onClick={onCancel}>Cancel</button>
    </form>
  );
}

function PinBoard({ pins, activeId, book, rateStatus, onOpen, onRemove }) {
  if (!pins.length) {
    return (
      <section className="glass pins-empty">
        <p className="eyebrow">Pinned scenarios</p>
        <h2>Save up to three scenarios</h2>
        <p>Pin an amount above or save a calculation to see it here next time.</p>
      </section>
    );
  }
  return (
    <section className="pins" aria-label="Pinned scenarios">
      {pins.map((pin) => {
        const quote = quoteForPin(pin, book);
        const hasQuote = quote?.converted != null;
        const saved = pin.last ? formatAnswer(pin.formula, pin.last.answer, pin.values) : 'Not run yet';
        const dailyMove = hasQuote && quote.previousRate != null
          ? formatRateMove(quote.converted, quote.amount * quote.previousRate, quote.to, quote.previousDate, quote.date)
          : '';
        return (
          <article className={`glass pin ${pin.id === activeId ? 'active' : ''}`} key={pin.id}>
            <button className="pin-open" type="button" onClick={() => onOpen(pin)}>
              <span className="eyebrow">{nameFor(pin.formula)}</span>
              <strong>{pin.name}</strong>
              <span className="pin-result">{hasQuote ? formatAnswer(pin.formula, quote.converted, pin.values) : saved}</span>
              <span className="pin-meta">{inputSummary(pin.formula, pin.values, pin.expression)}</span>
              {hasQuote && <span className="pin-live">{currencyNote(quote, rateStatus === 'stale' || !quote.fresh)}</span>}
              {!hasQuote && pin.formula === 'currency' && pin.last && <span className="pin-live">Last calculation · {formatWhen(pin.last.at)}</span>}
              {dailyMove && <span className="delta">{dailyMove}</span>}
              {!hasQuote && pin.last && pin.previous && <span className="delta">{formatDelta(pin.last.answer, pin.previous.answer, pin.formula, pin.values)}</span>}
            </button>
            <button className="pin-remove" type="button" aria-label={`Remove ${pin.name}`} onClick={() => onRemove(pin.id)}><Trash2 size={16} /></button>
          </article>
        );
      })}
    </section>
  );
}

function CurrencyFields({ values, onChange }) {
  return (
    <div className="fields">
      <label>
        Amount
        <input type="number" min="0" step="any" value={values.amount || ''} onChange={(event) => onChange({ ...values, amount: event.target.value })} />
      </label>
      <label>
        From
        <select value={values.from || 'USD'} onChange={(event) => onChange({ ...values, from: event.target.value })}>
          {CURRENCIES.map((code) => <option key={code}>{code}</option>)}
        </select>
      </label>
      <button className="swap" type="button" onClick={() => onChange({ ...values, from: values.to, to: values.from })}>Swap currencies</button>
      <label>
        To
        <select value={values.to || 'KES'} onChange={(event) => onChange({ ...values, to: event.target.value })}>
          {CURRENCIES.map((code) => <option key={code}>{code}</option>)}
        </select>
      </label>
    </div>
  );
}
