// Editor de desenho sobre o mapa: pincel e polígono, desenhar/apagar, desfazer.
// O canvas do editor cobre o mapa (coordenadas de tela); a gravação é feita na grade (coordenadas de célula).
export function criarEditor(canvas, { geo, alvo, aoMudar }) {
  let ferramenta = 'pincel', apagar = false, raio = 8, espaco = false;
  let pts = [], arrastando = false, ultimo = null, cursor = null; // pts e cursor em coordenadas de célula
  const pilha = [];
  const ctx = canvas.getContext('2d');

  const posCelula = e => {
    const r = canvas.getBoundingClientRect();
    return geo.telaParaCelula(e.clientX - r.left, e.clientY - r.top);
  };
  const atualizarPonteiro = () => { canvas.style.pointerEvents = (ferramenta === 'mover' || espaco) ? 'none' : 'auto'; };

  function guardar(t) {
    pilha.push({ arr: t.arr, copia: t.arr.slice() });
    if (pilha.length > 30) pilha.shift();
  }
  function carimbar(t, cx, cy) {
    const { w, h } = geo.dim();
    const v = apagar ? 0 : t.valor;
    const x0 = Math.max(0, Math.floor(cx - raio)), x1 = Math.min(w - 1, Math.ceil(cx + raio));
    const y0 = Math.max(0, Math.floor(cy - raio)), y1 = Math.min(h - 1, Math.ceil(cy + raio));
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++)
        if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= raio * raio) t.arr[y * w + x] = v;
  }
  function trecho(t, a, b) {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const passos = Math.max(1, Math.ceil(d / Math.max(0.5, raio / 2)));
    for (let i = 0; i <= passos; i++) carimbar(t, a[0] + (b[0] - a[0]) * i / passos, a[1] + (b[1] - a[1]) * i / passos);
  }
  function preencherPoligono(t) {
    const { w, h } = geo.dim();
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
    const dpr = window.devicePixelRatio || 1;
    const cw = canvas.clientWidth, ch = canvas.clientHeight;
    if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) {
      canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cw, ch);
    if (!geo.dim().w) return;
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = apagar ? '#d62728' : '#111';
    ctx.fillStyle = '#fff';
    if (ferramenta === 'pincel' && cursor) {
      const [sx, sy] = geo.celulaParaTela(cursor[0], cursor[1]);
      ctx.beginPath(); ctx.arc(sx, sy, Math.max(2, raio * geo.pxPorCelula()), 0, 7); ctx.stroke();
    }
    if (ferramenta === 'poligono' && pts.length) {
      const ps = pts.map(p => geo.celulaParaTela(p[0], p[1]));
      ctx.beginPath(); ctx.moveTo(ps[0][0], ps[0][1]);
      for (const p of ps.slice(1)) ctx.lineTo(p[0], p[1]);
      if (cursor) { const c = geo.celulaParaTela(cursor[0], cursor[1]); ctx.lineTo(c[0], c[1]); }
      ctx.stroke();
      for (const p of ps) { ctx.beginPath(); ctx.arc(p[0], p[1], 3.5, 0, 7); ctx.fill(); ctx.stroke(); }
    }
  }

  canvas.style.touchAction = 'none';
  canvas.addEventListener('pointerdown', e => {
    const t = alvo(); if (!t || e.button !== 0) return;
    const p = posCelula(e);
    if (ferramenta === 'pincel') {
      guardar(t); arrastando = true; ultimo = p;
      canvas.setPointerCapture(e.pointerId);
      carimbar(t, p[0], p[1]); aoMudar();
    } else if (ferramenta === 'poligono') {
      pts.push(p); cursor = p; redesenhar();
    }
  });
  canvas.addEventListener('pointermove', e => {
    cursor = posCelula(e);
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

  const ativo = () => canvas.offsetParent !== null || espaco;
  const editando = e => ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName) && e.target.type !== 'checkbox' && e.target.type !== 'radio' && e.target.type !== 'range';
  window.addEventListener('keydown', e => {
    if (!geo.dim().w || editando(e)) return;
    if (e.code === 'Space' && !e.repeat && alvo()) { espaco = true; atualizarPonteiro(); e.preventDefault(); }
    if (e.key === 'Escape') { pts = []; redesenhar(); }
    if (e.key === 'Enter' && ferramenta === 'poligono') { const t = alvo(); if (t) preencherPoligono(t); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && ativo()) { e.preventDefault(); api.desfazer(); }
  });
  window.addEventListener('keyup', e => { if (e.code === 'Space' && espaco) { espaco = false; atualizarPonteiro(); } });
  window.addEventListener('blur', () => { espaco = false; atualizarPonteiro(); });

  const api = {
    set ferramenta(v) { ferramenta = v; pts = []; atualizarPonteiro(); redesenhar(); },
    set apagar(v) { apagar = v; redesenhar(); },
    set raio(v) { raio = v; redesenhar(); },          // em células
    fecharPoligono() { const t = alvo(); if (t) preencherPoligono(t); },
    desfazer() { const u = pilha.pop(); if (!u) return; u.arr.set(u.copia); aoMudar(); },
    limparRascunho() { pts = []; redesenhar(); },
    redesenhar,
    atualizarPonteiro,
  };
  return api;
}
