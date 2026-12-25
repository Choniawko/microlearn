/**
 * Bezpieczny kalkulator wyrażeń (bez eval). Służy do maszynowego sprawdzania obliczeń w kartach,
 * także tych wygenerowanych przez model językowy.
 */
const FUNCS: Record<string, (...a: number[]) => number> = {
  sqrt: Math.sqrt, sin: Math.sin, cos: Math.cos, tan: Math.tan, acos: Math.acos, asin: Math.asin, atan: Math.atan,
  exp: Math.exp, ln: Math.log, log10: Math.log10, abs: Math.abs, min: Math.min, max: Math.max,
};
const CONSTS: Record<string, number> = { pi: Math.PI, e: Math.E };

export function evalExpr(src: string): number {
  const tokens = src.match(/\d+(?:\.\d+)?(?:e[+-]?\d+)?|[a-z_][a-z0-9_]*|[-+*/^(),]|\S/gi) ?? [];
  let pos = 0;
  const peek = () => tokens[pos];
  const next = () => tokens[pos++];
  const expect = (t: string) => {
    if (next() !== t) throw new Error(`Oczekiwano „${t}” w wyrażeniu: ${src}`);
  };

  function sum(): number {
    let v = product();
    while (peek() === '+' || peek() === '-') v = next() === '+' ? v + product() : v - product();
    return v;
  }
  function product(): number {
    let v = unary();
    while (peek() === '*' || peek() === '/') v = next() === '*' ? v * unary() : v / unary();
    return v;
  }
  function unary(): number {
    if (peek() === '-') { next(); return -unary(); }
    if (peek() === '+') { next(); return unary(); }
    return power();
  }
  function power(): number {
    const b = atom();
    if (peek() === '^') { next(); return b ** unary(); }
    return b;
  }
  function atom(): number {
    const t = next();
    if (t === undefined) throw new Error(`Niepełne wyrażenie: ${src}`);
    if (/^\d/.test(t)) return Number(t);
    if (t === '(') { const v = sum(); expect(')'); return v; }
    const name = t.toLowerCase();
    if (Object.hasOwn(FUNCS, name) && peek() === '(') {
      next();
      const args = [sum()];
      while (peek() === ',') { next(); args.push(sum()); }
      expect(')');
      return (FUNCS[name] as (...a: number[]) => number)(...args);
    }
    if (Object.hasOwn(CONSTS, name)) return CONSTS[name] as number;
    throw new Error(`Nieznany symbol „${t}” w wyrażeniu: ${src}`);
  }

  const value = sum();
  if (pos !== tokens.length) throw new Error(`Nadmiarowe znaki w wyrażeniu: ${src}`);
  return value;
}

export function checkHolds(check: { expr: string; equals: number; tol: number }): boolean {
  const v = evalExpr(check.expr);
  if (!Number.isFinite(v)) return false;
  return Math.abs(v - check.equals) <= check.tol * Math.max(Math.abs(check.equals), 1e-12);
}
