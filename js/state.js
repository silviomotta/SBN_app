import { rle, unrle } from './util.js';

export const state = {
  meta: { nome: 'Projeto sem título', escala: 1 }, // escala = metros por pixel da imagem original
  imgW: 0, imgH: 0,
  w: 0, h: 0,
  base: null,          // canvas com o raster na resolução da grade
  tax: null, lib: null,
  diag: {},            // subId -> Int8Array (0 = sem problema; -1..-5)
  dev: null,           // Uint16Array: 0 = nada; i+1 = dispositivo i da biblioteca
  pesos: { cat: {}, sub: {} },
};

export const temMapa = () => state.w > 0;
export const n = () => state.w * state.h;
export const tamanhoCelula = () => state.imgW ? state.meta.escala * (state.imgW / state.w) : state.meta.escala;

export function novaGrade(w, h, imgW, imgH, baseCanvas) {
  state.w = w; state.h = h; state.imgW = imgW; state.imgH = imgH;
  state.base = baseCanvas;
  state.diag = {};
  state.dev = new Uint16Array(w * h);
}

export function camada(subId) {
  if (!state.diag[subId]) state.diag[subId] = new Int8Array(n());
  return state.diag[subId];
}

export function serializar() {
  const diag = {};
  for (const [id, a] of Object.entries(state.diag)) if (a.some(v => v !== 0)) diag[id] = rle(a);
  return JSON.stringify({
    versao: 1, meta: state.meta, w: state.w, h: state.h, imgW: state.imgW, imgH: state.imgH,
    base: state.base.toDataURL('image/png'),
    tax: state.tax, lib: state.lib, pesos: state.pesos,
    diag, dev: rle(state.dev),
  });
}

export async function carregar(texto) {
  const o = JSON.parse(texto);
  if (o.versao !== 1) throw new Error('Versão de arquivo não suportada');
  const img = await new Promise((ok, err) => { const i = new Image(); i.onload = () => ok(i); i.onerror = err; i.src = o.base; });
  const c = document.createElement('canvas');
  c.width = o.w; c.height = o.h;
  c.getContext('2d').drawImage(img, 0, 0);
  novaGrade(o.w, o.h, o.imgW, o.imgH, c);
  state.meta = o.meta; state.tax = o.tax; state.lib = o.lib; state.pesos = o.pesos || { cat: {}, sub: {} };
  for (const [id, pairs] of Object.entries(o.diag)) state.diag[id] = unrle(pairs, Int8Array, n());
  state.dev = unrle(o.dev, Uint16Array, n());
}
