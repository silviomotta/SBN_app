// Editor de desenho sobre uma grade: pincel e polígono, desenhar/apagar, desfazer.
export function criarEditor(canvas, { dim, alvo, aoMudar }) {
  let ferramenta = 'pincel', apagar = false, raio = 8;
  let pts = [], arrastando = false, ultimo = null, cursor = null;
  const pilha = [];
  const ctx = canvas.getContext('2d');

  const pos = e => {
    const r = canvas.getBoundingClientRect();
    const { w, h } = dim();
    return [(e.clientX - r.left) / r.width * w, (e.clientY - r.top) / r.height * h];
  };
  function guardar(t) {
    pilha.push({ arr: t.arr, copia: t.arr.slice() });
    if (pilha.length > 30) pilha.shift();
  }
  function carimbar(t, cx, cy) {
    const { w, h } = dim();
    const v = apagar ? 0 : t.valor;
    const x0 = Math.max(0, Math.floor(cx - raio)), x1 = Math.min(w - 1, Math.ceil(cx + raio));
    const y0 = Math.max(0, Math.floor(cy - raio)), y1 = Math.min(h - 1, Math.ceil(cy + raio));
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++)
        if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= raio * raio) t.arr[y * w + x] = v;
  }
  function trecho(t, a, b) {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const passos = Math.max(1, Math.ceil(d / Math.max(1, raio / 2)));
    for (let i = 0; i <= passos; i++) carimbar(t, a[0] + (b[0] - a[0]) * i / passos, a[1] + (b[1] - a[1]) * i / passos);
  }
  function preencherPoligono(t) {
    const { w, h } = dim();
    if (pts.length < 3) return;
    guardar(t);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
    for (const p of pts.slice(1)) g.lineTo(p[0], p[1]);
    g.closePath(); g.fill();
    const d = g.getImageData(0, 0, w, h).data;
    const v = apagar ? 0 : t.valor;
    for (let i = 0; i < t.arr.length; i++) if (d[i * 4 + 3] > 127) t.arr[i] = v;
    pts = [];
    aoMudar();
    redesenhar();
  }
  function redesenhar() {
    const { w, h } = dim();
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    ctx.clearRect(0, 0, w, h);
    ctx.lineWidth = Math.max(1, w / 400);
    ctx.strokeStyle = apagar ? '#d62728' : '#111';
    ctx.fillStyle = '#fff';
    if (ferramenta === 'pincel' && cursor) {
      ctx.beginPath(); ctx.arc(cursor[0], cursor[1], raio, 0, 7); ctx.stroke();
    }
    if (ferramenta === 'poligono' && pts.length) {
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      for (const p of pts.slice(1)) ctx.lineTo(p[0], p[1]);
      if (cursor) ctx.lineTo(cursor[0], cursor[1]);
      ctx.stroke();
      for (const p of pts) { ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(1.5, w / 250), 0, 7); ctx.fill(); ctx.stroke(); }
    }
  }

  canvas.style.touchAction = 'none';
  canvas.addEventListener('pointerdown', e => {
    const t = alvo(); if (!t) return;
    const p = pos(e);
    if (ferramenta === 'pincel') {
      guardar(t); arrastando = true; ultimo = p;
      canvas.setPointerCapture(e.pointerId);
      carimbar(t, p[0], p[1]); aoMudar();
    } else {
      pts.push(p); cursor = p; redesenhar();
    }
  });
  canvas.addEventListener('pointermove', e => {
    cursor = pos(e);
    const t = alvo();
    if (arrastando && t) { trecho(t, ultimo, cursor); ultimo = cursor; aoMudar(); }
    redesenhar();
  });
  const fim = () => { arrastando = false; ultimo = null; };
  canvas.addEventListener('pointerup', fim);
  canvas.addEventListener('pointercancel', fim);
  canvas.addEventListener('pointerleave', () => { cursor = null; redesenhar(); });
  canvas.addEventListener('dblclick', () => {
    if (ferramenta !== 'poligono') return;
    const t = alvo(); if (!t) return;
    if (pts.length > 3) pts.pop();      // o 2º clique do duplo-clique repete o último vértice
    preencherPoligono(t);
  });
  window.addEventListener('keydown', e => {
    if (!canvas.offsetParent) return;
    if (e.key === 'Escape') { pts = []; redesenhar(); }
    if (e.key === 'Enter' && ferramenta === 'poligono') { const t = alvo(); if (t) preencherPoligono(t); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); api.desfazer(); }
  });

  const api = {
    set ferramenta(v) { ferramenta = v; pts = []; redesenhar(); },
    set apagar(v) { apagar = v; redesenhar(); },
    set raio(v) { raio = v; redesenhar(); },
    fecharPoligono() { const t = alvo(); if (t) preencherPoligono(t); },
    desfazer() {
      const u = pilha.pop(); if (!u) return;
      u.arr.set(u.copia); aoMudar();
    },
    limparRascunho() { pts = []; redesenhar(); },
    redesenhar,
  };
  return api;
}
