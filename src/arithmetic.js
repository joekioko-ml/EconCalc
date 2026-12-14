// Safe arithmetic for the standard calculator. Supports + - * / parentheses,
// unary minus, and a postfix percent. It does not evaluate arbitrary code.

export function evaluateExpression(input) {
  const source = String(input ?? '').trim();
  if (!source) throw new Error('Enter a valid expression.');
  let index = 0;

  const peek = () => {
    while (index < source.length && /\s/.test(source[index])) index += 1;
    return source[index];
  };
  const eat = (character) => {
    if (peek() !== character) throw new Error('Enter a valid expression.');
    index += 1;
  };

  const parseExpression = () => {
    let value = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const operator = source[index];
      index += 1;
      const right = parseTerm();
      value = operator === '+' ? value + right : value - right;
    }
    return value;
  };

  const parseTerm = () => {
    let value = parseFactor();
    while (peek() === '*' || peek() === '/') {
      const operator = source[index];
      index += 1;
      const right = parseFactor();
      if (operator === '/' && right === 0) throw new Error('Cannot divide by zero.');
      value = operator === '*' ? value * right : value / right;
    }
    return value;
  };

  const parseFactor = () => {
    const value = parseUnary();
    if (peek() === '%') {
      index += 1;
      return value / 100;
    }
    return value;
  };

  const parseUnary = () => {
    if (peek() === '+') {
      index += 1;
      return parseUnary();
    }
    if (peek() === '-') {
      index += 1;
      return -parseUnary();
    }
    return parsePrimary();
  };

  const parsePrimary = () => {
    if (peek() === '(') {
      eat('(');
      const value = parseExpression();
      eat(')');
      return value;
    }
    const start = index;
    while (index < source.length && /[0-9.]/.test(source[index])) index += 1;
    if (index === start) throw new Error('Enter a valid expression.');
    const token = source.slice(start, index);
    if ((token.match(/\./g) || []).length > 1) throw new Error('Enter a valid expression.');
    const value = Number(token);
    if (!Number.isFinite(value)) throw new Error('Enter a valid expression.');
    return value;
  };

  const value = parseExpression();
  if (index !== source.length || !Number.isFinite(value)) throw new Error('Enter a valid expression.');
  return value;
}
