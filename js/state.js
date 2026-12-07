import { rle, unrle } from './util.js';
import { celulaMetros } from './geo.js';

export const state = {
  meta: { nome: 'Projeto sem título' },
  grade: null,          // {x0,y0,cel,w,h,lat0} em Web Mercator (ver geo.js)
  w: 0, h: 0,
  base: 'osm',          // id do mapa base
  vista: null,          // {centro:[lat,lng], zoom}
  tax: null, lib: null,
  diag: {},             // subId -> Int8Array (0 = sem problema; -1..-5)
  dev: null,            // Uint16Array: 0 = nada; i+1 = dispositivo i da biblioteca
  visiveis: {},         // subId -> false quando oculta no mapa
  pesos: { cat: {}, sub: {} },
};

export const temMapa = () => state.grade !== null;
export const n = () => state.w * state.h;
export const tamanhoCelula = () => state.grade ? celulaMetros(state.grade) : 1;

export function definirGrade(g) {
  state.grade = g; state.w = g.w; state.h = g.h;
  state.diag = {};
  state.dev = new Uint16Array(g.w * g.h);
}

export function camada(subId) {
  if (!state.diag[subId]) state.diag[subId] = new Int8Array(n());
  return state.diag[subId];
}

export function serializar() {
  const diag = {};
  for (const [id, a] of Object.entries(state.diag)) if (a.some(v => v !== 0)) diag[id] = rle(a);
  return JSON.stringify({
    versao: 2, meta: state.meta, grade: state.grade, base: state.base, vista: state.vista,
    tax: state.tax, lib: state.lib, pesos: state.pesos, visiveis: state.visiveis,
    diag, dev: rle(state.dev),
  });
}

export function carregar(texto) {
  const o = JSON.parse(texto);
  if (o.versao !== 2) throw new Error('Arquivo de versão antiga ou inválido (esperado versão 2, com mapa base)');
  definirGrade(o.grade);
  state.meta = o.meta; state.base = o.base || 'osm'; state.vista = o.vista || null;
  state.tax = o.tax; state.lib = o.lib; state.pesos = o.pesos || { cat: {}, sub: {} };
  state.visiveis = o.visiveis || {};
  for (const [id, pairs] of Object.entries(o.diag)) state.diag[id] = unrle(pairs, Int8Array, n());
  state.dev = unrle(o.dev, Uint16Array, n());
}
