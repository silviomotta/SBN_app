import test from 'node:test';
import assert from 'node:assert/strict';
import { projetar, desprojetar, criarGrade, celulaMetros, latlngParaCelula, celulaParaLatlng, limites, worldFile } from '../js/geo.js';

test('projeção ida e volta', () => {
  const [x, y] = projetar(-23.56, -46.73);
  const [lat, lng] = desprojetar(x, y);
  assert.ok(Math.abs(lat + 23.56) < 1e-9 && Math.abs(lng + 46.73) < 1e-9);
});

test('grade: maior lado tem maxLado células e células são quadradas', () => {
  const g = criarGrade(-23.55, -23.57, -46.72, -46.75, 400);
  assert.equal(Math.max(g.w, g.h), 400);
  assert.ok(g.w > g.h);
});

test('tamanho real da célula = tamanho Mercator × cos(lat)', () => {
  const g = criarGrade(-23.55, -23.57, -46.72, -46.75, 400);
  const largReal = 0.03 * 111319.49 * Math.cos(23.56 * Math.PI / 180); // graus de lng → metros
  assert.ok(Math.abs(celulaMetros(g) * g.w - largReal) / largReal < 0.01);
});

test('célula ↔ latlng e limites', () => {
  const g = criarGrade(-23.55, -23.57, -46.72, -46.75, 300);
  const [lat, lng] = celulaParaLatlng(g, 120.5, 40.25);
  const [cx, cy] = latlngParaCelula(g, lat, lng);
  assert.ok(Math.abs(cx - 120.5) < 1e-6 && Math.abs(cy - 40.25) < 1e-6);
  const l = limites(g);
  assert.ok(Math.abs(l.norte + 23.55) < 1e-9 && Math.abs(l.oeste + 46.75) < 1e-9);
  assert.ok(l.sul <= -23.57 + 0.002);
});

test('world file tem 6 linhas', () => {
  const g = criarGrade(-23.55, -23.57, -46.72, -46.75, 300);
  assert.equal(worldFile(g).trim().split('\n').length, 6);
});
