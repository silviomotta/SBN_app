// Utilitários puros (testáveis em Node).
export function rle(arr) {
  const out = [];
  if (!arr.length) return out;
  let prev = arr[0], c = 0;
  for (let i = 0; i < arr.length; i++) {
    if (arr[i] === prev) c++;
    else { out.push(prev, c); prev = arr[i]; c = 1; }
  }
  out.push(prev, c);
  return out;
}
export function unrle(pairs, Ctor, n) {
  const a = new Ctor(n);
  let p = 0;
  for (let i = 0; i < pairs.length; i += 2) {
    a.fill(pairs[i], p, p + pairs[i + 1]);
    p += pairs[i + 1];
  }
  return a;
}
export function baixar(nome, conteudo, tipo = 'application/json') {
  const blob = new Blob([conteudo], { type: tipo });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
