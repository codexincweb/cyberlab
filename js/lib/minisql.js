// A tiny, harmless SQL engine used only by the SQL Injection lab. It runs against fake in-memory
// tables inside the page, so students can see exactly how injected text changes a query.
// Supported: SELECT cols|literals FROM table [WHERE ...] [UNION [ALL] SELECT ...] ; comments (-- # /* */).

export class SqlError extends Error {}

function tokenize(src) {
  const t = [];
  let i = 0;
  const n = src.length;
  while (i < n) {
    const c = src[i];
    if (/\s/.test(c)) { i++; continue; }
    if (c === '#') break;
    if (c === '-' && src[i + 1] === '-') break;
    if (c === '/' && src[i + 1] === '*') {
      const e = src.indexOf('*/', i + 2);
      if (e < 0) throw new SqlError('You have an error in your SQL syntax: unterminated comment');
      i = e + 2; continue;
    }
    if (c === "'") {
      let s = ''; i++;
      for (;;) {
        if (i >= n) throw new SqlError("You have an error in your SQL syntax: unclosed quotation mark near '" + src.slice(Math.max(0, n - 12)) + "'");
        if (src[i] === "'" && src[i + 1] === "'") { s += "'"; i += 2; continue; }
        if (src[i] === "'") { i++; break; }
        s += src[i++];
      }
      t.push({ k: 'str', v: s }); continue;
    }
    if (/[0-9]/.test(c)) { let j = i; while (j < n && /[0-9.]/.test(src[j])) j++; t.push({ k: 'num', v: Number(src.slice(i, j)) }); i = j; continue; }
    if (/[A-Za-z_]/.test(c)) { let j = i; while (j < n && /[A-Za-z0-9_.]/.test(src[j])) j++; t.push({ k: 'id', v: src.slice(i, j) }); i = j; continue; }
    const two = src.slice(i, i + 2);
    if (['<=', '>=', '<>', '!='].includes(two)) { t.push({ k: 'op', v: two }); i += 2; continue; }
    if ('=<>(),*;%'.includes(c)) { t.push({ k: 'op', v: c }); i++; continue; }
    throw new SqlError(`You have an error in your SQL syntax near '${src.slice(i, i + 10)}'`);
  }
  return t;
}

const up = (tok) => (tok && tok.k === 'id' ? tok.v.toUpperCase() : '');
const KEYWORDS = new Set(['SELECT', 'FROM', 'WHERE', 'AND', 'OR', 'NOT', 'LIKE', 'UNION', 'ALL', 'IS', 'NULL', 'ORDER', 'BY', 'LIMIT']);

function truthy(v) {
  if (v === null || v === undefined) return false;
  if (typeof v === 'number') return v !== 0;
  if (typeof v === 'boolean') return v;
  return (parseFloat(v) || 0) !== 0;
}
function cmpVals(a, b) {
  if (a === null || b === null || a === undefined || b === undefined) return null;
  if (typeof a === 'number' || typeof b === 'number') return Math.sign((Number(a) || 0) - (Number(b) || 0));
  return a === b ? 0 : a < b ? -1 : 1;
}
function like(v, pat) {
  const re = new RegExp('^' + String(pat).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*') + '$', 'i');
  return re.test(String(v));
}

export function runQuery(sql, db) {
  const tk = tokenize(sql);
  let p = 0;
  const peek = () => tk[p];
  const near = () => (tk[p] ? String(tk[p].v) : 'end of input');
  const fail = () => { throw new SqlError(`You have an error in your SQL syntax near '${near()}'`); };
  const isKw = (w) => up(peek()) === w;
  const eatKw = (w) => { if (isKw(w)) { p++; return true; } return false; };
  const needKw = (w) => { if (!eatKw(w)) fail(); };
  const isOp = (o) => peek() && peek().k === 'op' && peek().v === o;

  function operand() {
    const x = peek();
    if (!x) fail();
    if (x.k === 'str' || x.k === 'num') { p++; return () => x.v; }
    if (isOp('(')) { p++; const e = orExpr(); if (!isOp(')')) fail(); p++; return e; }
    if (x.k === 'id') {
      if (up(x) === 'NULL') { p++; return () => null; }
      if (KEYWORDS.has(up(x))) fail();
      p++;
      const name = x.v;
      return (row) => {
        if (!row || !(name in row)) throw new SqlError(`Unknown column '${name}' in 'where clause'`);
        return row[name];
      };
    }
    return fail();
  }
  function cmp() {
    const l = operand();
    const x = peek();
    if (x && x.k === 'op' && ['=', '<>', '!=', '<', '>', '<=', '>='].includes(x.v)) {
      p++;
      const r = operand();
      return (row) => {
        const c = cmpVals(l(row), r(row));
        if (c === null) return null;
        switch (x.v) {
          case '=': return c === 0 ? 1 : 0;
          case '<>': case '!=': return c !== 0 ? 1 : 0;
          case '<': return c < 0 ? 1 : 0;
          case '>': return c > 0 ? 1 : 0;
          case '<=': return c <= 0 ? 1 : 0;
          default: return c >= 0 ? 1 : 0;
        }
      };
    }
    if (isKw('LIKE')) { p++; const r = operand(); return (row) => (like(l(row), r(row)) ? 1 : 0); }
    if (isKw('IS')) {
      p++; const neg = eatKw('NOT'); needKw('NULL');
      return (row) => ((l(row) === null) !== neg ? 1 : 0);
    }
    return l;
  }
  function notExpr() { if (eatKw('NOT')) { const e = notExpr(); return (row) => (truthy(e(row)) ? 0 : 1); } return cmp(); }
  function andExpr() {
    let e = notExpr();
    while (eatKw('AND')) { const a = e; const b = notExpr(); e = (row) => (truthy(a(row)) && truthy(b(row)) ? 1 : 0); }
    return e;
  }
  function orExpr() {
    let e = andExpr();
    while (eatKw('OR')) { const a = e; const b = andExpr(); e = (row) => (truthy(a(row)) || truthy(b(row)) ? 1 : 0); }
    return e;
  }

  function select() {
    needKw('SELECT');
    const items = [];
    for (;;) {
      const x = peek();
      if (!x) fail();
      if (isOp('*')) { p++; items.push({ star: true }); }
      else if (x.k === 'str' || x.k === 'num') { p++; items.push({ lit: x.v }); }
      else if (x.k === 'id' && up(x) === 'NULL') { p++; items.push({ lit: null }); }
      else if (x.k === 'id' && !KEYWORDS.has(up(x))) { p++; items.push({ col: x.v }); }
      else fail();
      if (isOp(',')) { p++; continue; }
      break;
    }
    needKw('FROM');
    const tb = peek();
    if (!tb || tb.k !== 'id' || KEYWORDS.has(up(tb))) fail();
    p++;
    const rows = db[tb.v.toLowerCase()];
    if (!rows) throw new SqlError(`Table '${tb.v}' doesn't exist`);
    let where = null;
    if (eatKw('WHERE')) where = orExpr();
    if (isKw('ORDER') || isKw('LIMIT')) { while (peek() && !isKw('UNION') && !isOp(';')) p++; }
    const sample = rows[0] || {};
    for (const it of items) if (it.col && !(it.col in sample)) throw new SqlError(`Unknown column '${it.col}' in 'field list'`);
    const cols = items.flatMap((it) => (it.star ? Object.keys(sample) : [it.col || String(it.lit)]));
    const out = [];
    for (const row of rows) {
      if (where && !truthy(where(row))) continue;
      out.push(items.flatMap((it) => (it.star ? Object.values(row) : [it.col ? row[it.col] : it.lit])));
    }
    return { cols, rows: out };
  }

  let res = select();
  while (isKw('UNION')) {
    p++; eatKw('ALL');
    const nxt = select();
    if (nxt.cols.length !== res.cols.length) throw new SqlError('The used SELECT statements have a different number of columns');
    res = { cols: res.cols, rows: [...res.rows, ...nxt.rows] };
  }
  if (isOp(';')) { p++; if (peek()) throw new SqlError('Stacked queries are blocked in this lab. Only one statement can run.'); }
  if (peek()) fail();
  return res;
}
