const RAMP = [[255,255,204],[255,237,160],[254,217,118],[254,178,76],[253,141,60],[252,78,42],[227,26,28],[189,0,38],[128,0,38]];
const RAMP_VERDE = [[247,252,240],[224,243,219],[204,235,197],[168,221,181],[123,204,196],[78,179,211],[43,140,190],[8,104,172],[8,64,129]];

export function cor(v, rampa = RAMP) {
  const x = Math.max(0, Math.min(1, v)) * (rampa.length - 1);
  const i = Math.min(rampa.length - 2, Math.floor(x));
  const f = x - i;
  return rampa[i].map((c, k) => Math.round(c + (rampa[i + 1][k] - c) * f));
}

export function dimensionar(canvas, w, h) {
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
}

export function limpar(canvas) {
  canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
}

// valores: Float32Array; ref: valor que corresponde a 1 (topo da escala)
export function pintarMapa(canvas, valores, ref, w, h, alpha = 0.85, verde = false) {
  dimensionar(canvas, w, h);
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(w, h);
  const d = img.data;
  for (let i = 0; i < valores.length; i++) {
    const v = ref > 0 ? Math.min(1, valores[i] / ref) : 0;
    if (v <= 0.0001) continue;
    const [r, g, b] = cor(v, verde ? RAMP_VERDE : RAMP);
    const o = i * 4;
    d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = Math.round(alpha * (0.3 + 0.7 * v) * 255);
  }
  ctx.putImageData(img, 0, 0);
}

function hex(h) {
  const n = parseInt(h.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function pintarDispositivos(canvas, dev, lib, w, h, alfa = 200) {
  dimensionar(canvas, w, h);
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(w, h);
  const cores = lib.dispositivos.map(d => hex(d.cor || '#888888'));
  for (let i = 0; i < dev.length; i++) {
    const k = dev[i];
    if (!k || !cores[k - 1]) continue;
    const o = i * 4;
    const [r, g, b] = cores[k - 1];
    img.data[o] = r; img.data[o + 1] = g; img.data[o + 2] = b; img.data[o + 3] = alfa;
  }
  ctx.putImageData(img, 0, 0);
}

export function pintarReducao(canvas, antes, depois, ref, w, h) {
  const dif = new Float32Array(antes.length);
  for (let i = 0; i < dif.length; i++) dif[i] = Math.max(0, antes[i] - depois[i]);
  pintarMapa(canvas, dif, ref, w, h, 0.9, true);
}

export function legenda(el, rotuloMin, rotuloMax, verde = false) {
  const rampa = verde ? RAMP_VERDE : RAMP;
  const stops = rampa.map((c, i) => `rgb(${c.join(',')}) ${(i / (rampa.length - 1)) * 100}%`).join(',');
  el.innerHTML = `<div class="barra" style="background:linear-gradient(90deg,${stops})"></div><div class="rot"><span>${rotuloMin}</span><span>${rotuloMax}</span></div>`;
}

// Uma camada do diagnóstico: cor da subcategoria, intensidade (alfa) proporcional à gravidade da nota.
export function pintarCamada(canvas, camada, corHex, w, h) {
  dimensionar(canvas, w, h);
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(w, h);
  const [r, g, b] = hex(corHex);
  for (let i = 0; i < camada.length; i++) {
    const v = camada[i];
    if (!v) continue;
    const o = i * 4;
    img.data[o] = r; img.data[o + 1] = g; img.data[o + 2] = b;
    img.data[o + 3] = Math.round(90 + 150 * Math.min(1, -v / 5));
  }
  ctx.putImageData(img, 0, 0);
}

// Empilha canvases (na ordem dada) no canvas de destino.
export function empilhar(destino, canvases, w, h) {
  dimensionar(destino, w, h);
  const ctx = destino.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  for (const c of canvases) ctx.drawImage(c, 0, 0);
}
