// Hexadecimal digits of pi with the Bailey-Borwein-Plouffe formula.
// Any digit can be found without the ones before it.
function powmod(b, e, m) {
  if (m === 1) return 0;
  let r = 1;
  b %= m;
  while (e > 0) {
    if (e & 1) r = (r * b) % m;
    b = (b * b) % m;
    e = Math.floor(e / 2);
  }
  return r;
}
function series(j, n) {
  let s = 0;
  for (let k = 0; k <= n; k++) {
    const m = 8 * k + j;
    s = (s + powmod(16, n - k, m) / m) % 1;
  }
  for (let k = n + 1, t = 1 / 16; k < n + 14; k++, t /= 16) s += t / (8 * k + j);
  return s % 1;
}
// n = 0 is the first digit after the point (2, in 3.243F...).
export function piDigit(n) {
  let x = 4 * series(1, n) - 2 * series(4, n) - series(5, n) - series(6, n);
  x -= Math.floor(x);
  return Math.floor(x * 16);
}
