// Núcleo de cálculo: análise multicritério por pixel (soma ponderada).
// Convenção: diagnóstico = notas NEGATIVAS (-1 a -5) por subcategoria e pixel;
// dispositivos = contribuição POSITIVA (0 a 5) por subcategoria.
export const NOTA_MAX = 5;

export function listarSubs(tax) {
  const out = [];
  for (const c of tax.categorias) for (const s of c.subcategorias) out.push({ id: s.id, cat: c.id });
  return out;
}

export function pesosEfetivos(tax, pesos = {}) {
  const w = {};
  for (const c of tax.categorias) {
    const pc = pesos.cat?.[c.id] ?? 1;
    for (const s of c.subcategorias) w[s.id] = pc * (pesos.sub?.[s.id] ?? 1);
  }
  return w;
}

export function subsAtivas(tax, diag) {
  return listarSubs(tax).filter(s => diag[s.id] && diag[s.id].some(v => v !== 0));
}

// Devolve índice de problemas por pixel (0 = sem problema), geral e por categoria.
// Índice = Σ w·|nota| / (NOTA_MAX · Σ w), somando só as subcategorias ativas.
export function calcular({ n, tax, diag, pesos = {}, dev = null, lib = null, ativas = null }) {
  const w = pesosEfetivos(tax, pesos);
  const subs = ativas ?? subsAtivas(tax, diag);
  const contrib = [];
  if (dev && lib) lib.dispositivos.forEach((d, i) => { contrib[i + 1] = d.contrib || {}; });
  const indice = new Float32Array(n);
  const porCat = {};
  const somaCat = {};
  let soma = 0;
  for (const s of subs) {
    if (!porCat[s.cat]) { porCat[s.cat] = new Float32Array(n); somaCat[s.cat] = 0; }
    soma += w[s.id];
    somaCat[s.cat] += w[s.id];
  }
  for (const s of subs) {
    const arr = diag[s.id];
    const ws = w[s.id];
    const pc = porCat[s.cat];
    if (!ws) continue;
    for (let i = 0; i < n; i++) {
      let d = arr[i];
      if (dev !== null && dev[i]) {
        const c = contrib[dev[i]]?.[s.id] || 0;
        d = Math.min(0, d + c);
      }
      if (d !== 0) {
        const m = -d * ws;
        indice[i] += m;
        pc[i] += m;
      }
    }
  }
  if (soma > 0) for (let i = 0; i < n; i++) indice[i] /= NOTA_MAX * soma;
  for (const c of Object.keys(porCat)) {
    const sc = somaCat[c];
    if (sc > 0) for (let i = 0; i < n; i++) porCat[c][i] /= NOTA_MAX * sc;
  }
  return { indice, porCat, subs };
}

export function maximo(a) {
  let m = 0;
  for (let i = 0; i < a.length; i++) if (a[i] > m) m = a[i];
  return m;
}

export function resumo(a) {
  let soma = 0, com = 0, max = 0;
  for (let i = 0; i < a.length; i++) {
    const v = a[i];
    soma += v;
    if (v > 0) com++;
    if (v > max) max = v;
  }
  return { soma, media: a.length ? soma / a.length : 0, max, celulasComProblema: com };
}

export function reducao(antes, depois) {
  return antes > 0 ? (antes - depois) / antes : 0;
}
