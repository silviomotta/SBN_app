import test from 'node:test';
import assert from 'node:assert/strict';
import { calcular, subsAtivas, maximo, resumo, reducao, pesosEfetivos } from '../js/mca.js';
import { rle, unrle } from '../js/util.js';

const tax = { categorias: [
  { id: 'a', nome: 'A', subcategorias: [{ id: 'a1' }, { id: 'a2' }] },
  { id: 'b', nome: 'B', subcategorias: [{ id: 'b1' }] },
] };
const lib = { dispositivos: [{ id: 'd1', contrib: { a1: 3, a2: 10, b1: 0 } }] };

test('índice: nota -5 em única subcategoria ativa = 1', () => {
  const diag = { a1: Int8Array.from([-5, 0, -2]) };
  const r = calcular({ n: 3, tax, diag });
  assert.deepEqual([...r.indice].map(v => +v.toFixed(3)), [1, 0, 0.4]);
});

test('subcategorias sem desenho não entram na normalização', () => {
  const diag = { a1: Int8Array.from([-5]), a2: new Int8Array(1) };
  assert.equal(subsAtivas(tax, diag).length, 1);
  assert.equal(calcular({ n: 1, tax, diag }).indice[0], 1);
});

test('pesos: categoria × subcategoria', () => {
  const w = pesosEfetivos(tax, { cat: { a: 2 }, sub: { a1: 0.5 } });
  assert.equal(w.a1, 1); assert.equal(w.a2, 2); assert.equal(w.b1, 1);
});

test('média ponderada entre duas subcategorias', () => {
  const diag = { a1: Int8Array.from([-5]), b1: Int8Array.from([0, ]) };
  diag.b1[0] = -5;
  const r = calcular({ n: 1, tax, diag, pesos: { sub: { a1: 3 } } });
  assert.equal(r.indice[0], 1);           // ambas -5 → 1 qualquer que seja o peso
  diag.b1[0] = 0; diag.b1 = Int8Array.from([-1]);
  const r2 = calcular({ n: 1, tax, diag, pesos: { sub: { a1: 3 } } });
  assert.ok(Math.abs(r2.indice[0] - (3 * 5 + 1 * 1) / (5 * 4)) < 1e-6);
});

test('dispositivo reduz o problema e nunca passa de zero', () => {
  const diag = { a1: Int8Array.from([-5, -2]), a2: Int8Array.from([-1, -1]) };
  const dev = Uint16Array.from([1, 0]);
  const ativas = subsAtivas(tax, diag);
  const antes = calcular({ n: 2, tax, diag, ativas });
  const depois = calcular({ n: 2, tax, diag, dev, lib, ativas });
  // pixel 0: a1 -5+3=-2 ; a2 -1+10→0  => (2+0)/(5*2)=0.2 ; antes (5+1)/10=0.6
  assert.ok(Math.abs(antes.indice[0] - 0.6) < 1e-6);
  assert.ok(Math.abs(depois.indice[0] - 0.2) < 1e-6);
  assert.equal(depois.indice[1], antes.indice[1]);           // sem dispositivo, igual
  assert.ok(reducao(resumo(antes.indice).soma, resumo(depois.indice).soma) > 0);
});

test('porCat normaliza por categoria', () => {
  const diag = { a1: Int8Array.from([-5]), b1: Int8Array.from([-5]) };
  const r = calcular({ n: 1, tax, diag });
  assert.equal(r.porCat.a[0], 1); assert.equal(r.porCat.b[0], 1);
});

test('máximo e redução', () => {
  assert.equal(maximo(Float32Array.from([0.2, 0.9, 0.1])).toFixed(1), '0.9');
  assert.equal(reducao(0, 0), 0);
  assert.equal(reducao(10, 4), 0.6);
});

test('RLE ida e volta', () => {
  const a = Int8Array.from([0, 0, 0, -3, -3, 0, -5]);
  assert.deepEqual([...unrle(rle(a), Int8Array, a.length)], [...a]);
  const b = new Uint16Array(1000); b[10] = 7; b[999] = 2;
  assert.deepEqual([...unrle(rle(b), Uint16Array, 1000)], [...b]);
});
