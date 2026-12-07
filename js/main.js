import { $, $$, baixar } from './util.js';
import { state, temMapa, n, novaGrade, camada, serializar, carregar, tamanhoCelula } from './state.js';
import { calcular, subsAtivas, maximo, resumo, reducao } from './mca.js';
import { criarEditor } from './draw.js';
import { desenharBase, limpar, pintarMapa, pintarNotas, pintarDispositivos, pintarReducao, legenda } from './render.js';

const fmt = (v, d = 1) => v.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const clone = o => JSON.parse(JSON.stringify(o));
let etapa = 1, subSel = null, nota = 3, dispSel = 0, defTax = null, defLib = null;
const cBase = $('#c-base'), cDados = $('#c-dados'), cRasc = $('#c-rasc');

// ---------- editor de desenho (compartilhado entre Diagnóstico e Proposição) ----------
const editor = criarEditor(cRasc, {
  dim: () => ({ w: state.w, h: state.h }),
  alvo: () => {
    if (!temMapa()) return null;
    if (etapa === 2 && subSel) return { arr: camada(subSel), valor: -nota };
    if (etapa === 5 && state.lib.dispositivos.length) return { arr: state.dev, valor: dispSel + 1 };
    return null;
  },
  aoMudar: () => { renderMapa(); atualizarListas(); },
});
function ligarFerramentas(painel, nomeRadio) {
  $$(`input[name=${nomeRadio}]`, painel).forEach(r => r.addEventListener('change', () => { editor.ferramenta = r.value; }));
  $('.apagar', painel).addEventListener('change', e => { editor.apagar = e.target.checked; });
  $('.raio', painel).addEventListener('input', e => { editor.raio = +e.target.value; });
  $('.desfazer', painel).addEventListener('click', () => editor.desfazer());
  $('.fechar', painel).addEventListener('click', () => editor.fecharPoligono());
}
function aplicarFerramentas(painel, nomeRadio) {
  editor.ferramenta = $(`input[name=${nomeRadio}]:checked`, painel).value;
  editor.apagar = $('.apagar', painel).checked;
  editor.raio = +$('.raio', painel).value;
}
const painel = e => $(`.painel[data-etapa="${e}"]`);
ligarFerramentas(painel(2), 'ferr-diag');
ligarFerramentas(painel(5), 'ferr-prop');

// ---------- análise ----------
function analise() {
  const ativas = subsAtivas(state.tax, state.diag);
  if (!ativas.length) return null;
  const nn = n();
  const antes = calcular({ n: nn, tax: state.tax, diag: state.diag, pesos: state.pesos, ativas });
  const depois = calcular({ n: nn, tax: state.tax, diag: state.diag, pesos: state.pesos, dev: state.dev, lib: state.lib, ativas });
  const ref = { geral: maximo(antes.indice) };
  for (const c of Object.keys(antes.porCat)) ref[c] = maximo(antes.porCat[c]);
  return { ativas, antes, depois, ref };
}
const serie = (r, chave) => chave === 'geral' ? r.indice : r.porCat[chave];

// ---------- renderização ----------
function ajustarAspecto() {
  const ar = state.w / state.h;
  document.documentElement.style.setProperty('--ar', ar);
}
function renderMapa() {
  if (!temMapa() || ![1, 2, 3, 5].includes(etapa)) return;
  desenharBase(cBase, state.base, state.w, state.h);
  limpar(cDados);
  $('#legenda').innerHTML = '';
  if (etapa === 2 && $('#chk-todas').checked) {
    const a = analise();
    if (a) { pintarMapa(cDados, a.antes.indice, a.ref.geral, state.w, state.h, 0.8); legenda($('#legenda'), '0 · sem problema', '1 · pior pixel (todas as camadas)'); }
  } else if (etapa === 2 && subSel) {
    const cat = state.tax.categorias.find(c => c.subcategorias.some(s => s.id === subSel));
    pintarNotas(cDados, camada(subSel), cat.cor, state.w, state.h);
    legenda($('#legenda'), 'nota −1 (leve)', 'nota −5 (grave)');
  } else if (etapa === 3) {
    const a = analise();
    if (a) {
      const k = $('#sel-mapa').value || 'geral';
      pintarMapa(cDados, serie(a.antes, k), a.ref[k], state.w, state.h, +$('#opac').value / 100);
      legenda($('#legenda'), '0 · sem problema', '1 · pior pixel');
    }
  } else if (etapa === 5) {
    if ($('#chk-sintese-prop').checked) {
      const a = analise();
      if (a) pintarMapa(cDados, a.antes.indice, a.ref.geral, state.w, state.h, 0.55);
    } else limpar(cDados);
    // dispositivos num canvas auxiliar sobre a síntese
    const aux = document.createElement('canvas');
    pintarDispositivos(aux, state.dev, state.lib, state.w, state.h);
    cDados.getContext('2d').drawImage(aux, 0, 0);
  }
  editor.redesenhar();
}
function renderSimulacao() {
  const a = analise();
  const w = state.w, h = state.h;
  $$('.s-base').forEach(c => desenharBase(c, state.base, w, h));
  if (!a) { $('#resumo-sim').innerHTML = '<p class="aviso">Faça o diagnóstico (etapa 2) para simular.</p>'; ['#s-antes', '#s-depois', '#s-reducao'].forEach(s => limpar($(s))); return; }
  const ref = a.ref.geral;
  pintarMapa($('#s-antes'), a.antes.indice, ref, w, h, 0.85);
  pintarMapa($('#s-depois'), a.depois.indice, ref, w, h, 0.85);
  pintarReducao($('#s-reducao'), a.antes.indice, a.depois.indice, ref, w, h);
  legenda($('#leg-sim'), '0 · sem problema', '1 · pior pixel (antes)');
  legenda($('#leg-red'), 'sem redução', 'maior redução', true);
  const linhas = [['Geral', a.antes.indice, a.depois.indice]];
  for (const c of state.tax.categorias) if (a.antes.porCat[c.id]) linhas.push([c.nome, a.antes.porCat[c.id], a.depois.porCat[c.id]]);
  const cel = tamanhoCelula() ** 2 / 10000; // ha por célula
  let html = '<table class="res"><tr><th>Escopo</th><th>Antes</th><th>Depois</th><th>Redução</th></tr>';
  const tabela = [];
  for (const [nome, ar, dr] of linhas) {
    const sa = resumo(ar).soma, sd = resumo(dr).soma, red = reducao(sa, sd);
    tabela.push({ nome, antes: sa, depois: sd, reducao: red });
    html += `<tr><td>${nome}</td><td>${fmt(sa * cel, 2)}</td><td>${fmt(sd * cel, 2)}</td><td>${fmt(red * 100)}%</td></tr>`;
  }
  html += '</table><p class="pequeno ajuda">Carga de problemas = soma do índice × área da célula (ha·índice). A redução percentual não depende da escala.</p>';
  const ra = resumo(a.antes.indice), rd = resumo(a.depois.indice);
  html += `<p>Células com problema: ${fmt(ra.celulasComProblema * cel, 2)} ha antes · ${fmt(rd.celulasComProblema * cel, 2)} ha depois.</p>`;
  $('#resumo-sim').innerHTML = html;
  state._tabelaSim = tabela;
}
function renderAnalisePainel() {
  const a = analise();
  const el = $('#resumo-analise');
  if (!a) { el.innerHTML = '<p class="aviso">Nenhum problema desenhado ainda (etapa 2).</p>'; return; }
  const cel = tamanhoCelula() ** 2 / 10000;
  let html = '<table class="res"><tr><th>Escopo</th><th>Índice médio</th><th>Área com problema (ha)</th></tr>';
  const todos = [['Geral', a.antes.indice]];
  for (const c of state.tax.categorias) if (a.antes.porCat[c.id]) todos.push([c.nome, a.antes.porCat[c.id]]);
  for (const [nome, arr] of todos) { const r = resumo(arr); html += `<tr><td>${nome}</td><td>${fmt(r.media, 3)}</td><td>${fmt(r.celulasComProblema * cel, 2)}</td></tr>`; }
  el.innerHTML = html + '</table>';
}
function render() {
  $('#vazio').hidden = temMapa();
  const mapa = temMapa() && [1, 2, 3, 5].includes(etapa);
  $('#vista-mapa').hidden = !mapa;
  $('#vista-biblioteca').hidden = etapa !== 4;
  $('#vista-sim').hidden = !(temMapa() && etapa === 6);
  if (etapa === 4) $('#vazio').hidden = true;
  if (!temMapa() && etapa !== 4) return;
  if (temMapa()) ajustarAspecto();
  renderMapa();
  if (etapa === 3) renderAnalisePainel();
  if (etapa === 6) renderSimulacao();
}

// ---------- listas laterais ----------
function atualizarListas() {
  if (!state.tax) return;
  const ld = $('#lista-subs');
  if (etapa === 2) {
    ld.innerHTML = '';
    for (const c of state.tax.categorias) {
      ld.insertAdjacentHTML('beforeend', `<div class="grupo">${c.nome}</div>`);
      for (const s of c.subcategorias) {
        const qtd = state.diag[s.id] ? state.diag[s.id].reduce((t, v) => t + (v !== 0), 0) : 0;
        const l = document.createElement('label');
        l.className = s.id === subSel ? 'sel' : '';
        l.innerHTML = `<input type="radio" name="sub" value="${s.id}" ${s.id === subSel ? 'checked' : ''} hidden><span class="chip" style="background:${c.cor}"></span><span>${s.nome}</span><span class="qtd">${qtd ? qtd.toLocaleString('pt-BR') + ' cél.' : ''}</span>`;
        l.addEventListener('click', e => { e.preventDefault(); subSel = s.id; atualizarListas(); renderMapa(); });
        ld.appendChild(l);
      }
    }
  }
  if (etapa === 5 && state.lib) {
    const lp = $('#lista-disp');
    lp.innerHTML = '';
    state.lib.dispositivos.forEach((d, i) => {
      const l = document.createElement('label');
      l.className = i === dispSel ? 'sel' : '';
      l.innerHTML = `<span class="chip" style="background:${d.cor}"></span><span>${d.nome}</span>`;
      l.addEventListener('click', () => { dispSel = i; atualizarListas(); });
      lp.appendChild(l);
    });
    const cont = new Array(state.lib.dispositivos.length + 1).fill(0);
    for (let i = 0; i < state.dev.length; i++) cont[state.dev[i]]++;
    const cel = tamanhoCelula() ** 2 / 10000;
    const linhas = state.lib.dispositivos.map((d, i) => cont[i + 1] ? `<tr><td>${d.nome}</td><td>${fmt(cont[i + 1] * cel, 3)} ha</td></tr>` : '').join('');
    $('#areas-disp').innerHTML = linhas ? `<table class="res">${linhas}</table>` : '<span class="ajuda">Nenhum dispositivo aplicado.</span>';
  }
}
function montarPesos() {
  const box = $('#pesos');
  box.innerHTML = '';
  const linha = (cls, rotulo, valor, aoMudar) => {
    const d = document.createElement('div');
    d.className = 'peso-linha ' + cls;
    d.innerHTML = `<span>${rotulo}</span><input type="range" min="0" max="3" step="0.5" value="${valor}"><output>${valor}</output>`;
    const inp = $('input', d), out = $('output', d);
    inp.addEventListener('input', () => { out.textContent = inp.value; aoMudar(+inp.value); renderMapa(); renderAnalisePainel(); });
    box.appendChild(d);
  };
  for (const c of state.tax.categorias) {
    linha('cat', c.nome, state.pesos.cat[c.id] ?? 1, v => { state.pesos.cat[c.id] = v; });
    for (const s of c.subcategorias) linha('sub', s.nome, state.pesos.sub[s.id] ?? 1, v => { state.pesos.sub[s.id] = v; });
  }
  const sel = $('#sel-mapa');
  const atual = sel.value;
  sel.innerHTML = '<option value="geral">Síntese geral</option>' + state.tax.categorias.map(c => `<option value="${c.id}">${c.nome}</option>`).join('');
  if ([...sel.options].some(o => o.value === atual)) sel.value = atual;
}

// ---------- biblioteca ----------
function montarBiblioteca() {
  if (!state.lib || !state.tax) return;
  $('#aviso-lib').textContent = state.lib._aviso || '';
  const t = $('#tab-lib');
  const subs = state.tax.categorias.flatMap(c => c.subcategorias.map(s => ({ ...s, cat: c })));
  let h = '<thead><tr><th rowspan="2">Cor</th><th rowspan="2">Dispositivo</th>';
  for (const c of state.tax.categorias) h += `<th class="catcab" colspan="${c.subcategorias.length}" style="background:${c.cor}">${c.nome}</th>`;
  h += '<th rowspan="2">Referência</th><th rowspan="2"></th></tr><tr>';
  for (const s of subs) h += `<th class="v"><span>${s.nome}</span></th>`;
  h += '</tr></thead><tbody>';
  state.lib.dispositivos.forEach((d, i) => {
    h += `<tr data-i="${i}"><td><input type="color" value="${d.cor}" data-k="cor"></td><td class="nome"><input type="text" value="${d.nome.replace(/"/g, '&quot;')}" data-k="nome"></td>`;
    for (const s of subs) h += `<td><input type="number" min="0" max="5" step="1" value="${d.contrib?.[s.id] ?? 0}" data-sub="${s.id}" aria-label="${d.nome}: ${s.nome}"></td>`;
    h += `<td class="ref"><input type="text" value="${(d.referencia || '').replace(/"/g, '&quot;')}" data-k="referencia" placeholder="autor, ano"></td><td><button type="button" data-del title="Excluir">✕</button></td></tr>`;
  });
  t.innerHTML = h + '</tbody>';
}
$('#tab-lib').addEventListener('input', e => {
  const tr = e.target.closest('tr[data-i]'); if (!tr) return;
  const d = state.lib.dispositivos[+tr.dataset.i];
  if (e.target.dataset.sub) { d.contrib = d.contrib || {}; d.contrib[e.target.dataset.sub] = Math.max(0, Math.min(5, +e.target.value || 0)); }
  else if (e.target.dataset.k) d[e.target.dataset.k] = e.target.value;
});
$('#tab-lib').addEventListener('click', e => {
  if (!e.target.matches('[data-del]')) return;
  const i = +e.target.closest('tr').dataset.i;
  const k = i + 1;
  for (let p = 0; p < state.dev.length; p++) { if (state.dev[p] === k) state.dev[p] = 0; else if (state.dev[p] > k) state.dev[p]--; }
  state.lib.dispositivos.splice(i, 1);
  dispSel = Math.min(dispSel, Math.max(0, state.lib.dispositivos.length - 1));
  montarBiblioteca();
});
const PALETA = ['#e41a1c', '#377eb8', '#4daf4a', '#984ea3', '#ff7f00', '#a65628', '#f781bf', '#999999'];
$('#btn-add-disp').addEventListener('click', () => {
  state.lib.dispositivos.push({ id: 'disp_' + Date.now(), nome: 'Novo dispositivo', cor: PALETA[state.lib.dispositivos.length % PALETA.length], referencia: '', contrib: {} });
  montarBiblioteca();
});
$('#btn-lib-exportar').addEventListener('click', () => baixar('biblioteca-sbn.json', JSON.stringify(state.lib, null, 2)));
$('#arq-lib').addEventListener('change', async e => {
  const f = e.target.files[0]; if (!f) return;
  try {
    const o = JSON.parse(await f.text());
    if (!Array.isArray(o.dispositivos)) throw new Error('JSON sem "dispositivos"');
    state.lib = o; if (state.dev) state.dev.fill(0); dispSel = 0; montarBiblioteca();
  } catch (err) { alert('Não foi possível importar: ' + err.message); }
  e.target.value = '';
});
$('#btn-lib-padrao').addEventListener('click', () => {
  if (state.dev && state.dev.some(v => v) && !confirm('Restaurar a biblioteca padrão apaga as intervenções desenhadas. Continuar?')) return;
  state.lib = clone(defLib); if (state.dev) state.dev.fill(0); dispSel = 0; montarBiblioteca();
});

// ---------- taxonomia ----------
$('#btn-tax-exportar').addEventListener('click', () => baixar('taxonomia.json', JSON.stringify(state.tax, null, 2)));
$('#arq-tax').addEventListener('change', async e => {
  const f = e.target.files[0]; if (!f) return;
  try {
    const o = JSON.parse(await f.text());
    if (!Array.isArray(o.categorias) || !o.categorias.every(c => c.id && Array.isArray(c.subcategorias))) throw new Error('formato inválido');
    state.tax = o; subSel = o.categorias[0].subcategorias[0].id;
    montarPesos(); montarBiblioteca(); atualizarListas(); render();
  } catch (err) { alert('Não foi possível importar: ' + err.message); }
  e.target.value = '';
});

// ---------- mapa ----------
function carregarCanvasOriginal(src, imgW, imgH) {
  const max = +$('#res-grade').value;
  const k2 = max / Math.max(imgW, imgH); // sempre reamostra para a resolução escolhida
  const w = Math.max(1, Math.round(imgW * k2)), h = Math.max(1, Math.round(imgH * k2));
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, w, h);
  novaGrade(w, h, imgW, imgH, c);
  state.meta.escala = +$('#escala').value || 1;
  editor.redesenhar();
  atualizarInfoMapa();
  atualizarListas();
  render();
}
function atualizarInfoMapa() {
  if (!temMapa()) { $('#info-mapa').textContent = ''; return; }
  const cm = tamanhoCelula();
  $('#info-mapa').textContent = `Grade ${state.w} × ${state.h} células · célula ≈ ${fmt(cm, 2)} m · área ≈ ${fmt(n() * cm * cm / 10000, 2)} ha`;
}
function temDados() { return Object.values(state.diag).some(a => a.some(v => v)) || (state.dev && state.dev.some(v => v)); }
$('#arq-mapa').addEventListener('change', async e => {
  const f = e.target.files[0]; if (!f) return;
  if (temDados() && !confirm('Carregar outro mapa apaga o diagnóstico e as intervenções atuais. Continuar?')) { e.target.value = ''; return; }
  const bmp = await createImageBitmap(f);
  carregarCanvasOriginal(bmp, bmp.width, bmp.height);
  e.target.value = '';
});
$('#escala').addEventListener('input', () => { state.meta.escala = +$('#escala').value || 1; atualizarInfoMapa(); if (etapa >= 3) render(); });
$('#btn-exemplo').addEventListener('click', () => {
  if (temDados() && !confirm('O mapa de exemplo apaga o diagnóstico e as intervenções atuais. Continuar?')) return;
  const c = document.createElement('canvas'); c.width = 800; c.height = 560;
  const g = c.getContext('2d');
  g.fillStyle = '#e9e4d4'; g.fillRect(0, 0, 800, 560);
  g.fillStyle = '#b9b4a6';
  for (let y = 40; y < 520; y += 120) for (let x = 40; x < 760; x += 140) g.fillRect(x, y, 100, 80);
  g.fillStyle = '#c9c6bc'; for (let x = 0; x < 800; x += 140) g.fillRect(x + 8, 0, 14, 560);
  g.fillStyle = '#8fbf7a'; [[160, 120, 60], [560, 400, 80], [660, 110, 50], [250, 440, 45]].forEach(([x, y, r]) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); });
  g.strokeStyle = '#5aa0d6'; g.lineWidth = 18; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 330); g.bezierCurveTo(250, 250, 450, 450, 800, 330); g.stroke();
  g.fillStyle = 'rgba(0,0,0,.55)'; g.font = '14px sans-serif'; g.fillText('Mapa de exemplo (sintético)', 14, 548);
  $('#escala').value = 0.5;
  carregarCanvasOriginal(c, c.width, c.height);
});

// ---------- etapas ----------
function irParaEtapa(e) {
  etapa = e;
  $$('#etapas button').forEach(b => b.classList.toggle('ativa', +b.dataset.etapa === e));
  $$('.painel').forEach(p => { p.hidden = +p.dataset.etapa !== e; });
  editor.limparRascunho();
  if (e === 2) aplicarFerramentas(painel(2), 'ferr-diag');
  if (e === 5) aplicarFerramentas(painel(5), 'ferr-prop');
  cRasc.style.pointerEvents = (e === 2 || e === 5) ? 'auto' : 'none';
  if (e === 4) montarBiblioteca();
  atualizarListas();
  render();
}
$$('#etapas button').forEach(b => b.addEventListener('click', () => irParaEtapa(+b.dataset.etapa)));
$('#nota').addEventListener('input', e => { nota = +e.target.value; $('#nota-valor').textContent = '−' + nota; });
$('#sel-mapa').addEventListener('change', renderMapa);
$('#opac').addEventListener('input', renderMapa);
$('#chk-todas').addEventListener('change', renderMapa);
$('#chk-sintese-prop').addEventListener('change', renderMapa);
$('#btn-limpar-camada').addEventListener('click', () => { if (subSel && state.diag[subSel]) { state.diag[subSel].fill(0); atualizarListas(); renderMapa(); } });
$('#btn-limpar-dev').addEventListener('click', () => { if (state.dev) { state.dev.fill(0); atualizarListas(); renderMapa(); } });

// ---------- exportações ----------
function compor(canvases) {
  const c = document.createElement('canvas'); c.width = state.w; c.height = state.h;
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  canvases.forEach(x => g.drawImage(x, 0, 0));
  return c;
}
function baixarCanvas(c, nome) { c.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }); }
const nomeArq = () => ($('#nome-projeto').value || 'projeto').trim().replace(/[^\w\-]+/g, '_');
$('#btn-png-analise').addEventListener('click', () => baixarCanvas(compor([cBase, cDados]), `${nomeArq()}_sintese.png`));
$('#btn-png-sim').addEventListener('click', () => {
  baixarCanvas(compor([$('.s-base'), $('#s-antes')]), `${nomeArq()}_antes.png`);
  baixarCanvas(compor([$('.s-base'), $('#s-depois')]), `${nomeArq()}_depois.png`);
  baixarCanvas(compor([$('.s-base'), $('#s-reducao')]), `${nomeArq()}_reducao.png`);
});
$('#btn-csv').addEventListener('click', () => {
  const t = state._tabelaSim; if (!t) return;
  const cel = tamanhoCelula() ** 2 / 10000;
  const csv = 'escopo;carga_antes_ha_indice;carga_depois_ha_indice;reducao_percentual\n' +
    t.map(r => [r.nome, (r.antes * cel).toFixed(4), (r.depois * cel).toFixed(4), (r.reducao * 100).toFixed(2)].join(';').replace(/\./g, ',')).join('\n');
  baixar(`${nomeArq()}_simulacao.csv`, csv, 'text/csv;charset=utf-8');
});

// ---------- projeto ----------
$('#nome-projeto').addEventListener('input', e => { state.meta.nome = e.target.value; });
$('#btn-salvar').addEventListener('click', () => {
  if (!temMapa()) { alert('Carregue um mapa antes de salvar.'); return; }
  baixar(`${nomeArq()}.sbn.json`, serializar());
});
$('#arq-projeto').addEventListener('change', async e => {
  const f = e.target.files[0]; if (!f) return;
  try {
    await carregar(await f.text());
    $('#nome-projeto').value = state.meta.nome; $('#escala').value = state.meta.escala;
    subSel = state.tax.categorias[0].subcategorias[0].id; dispSel = 0;
    montarPesos(); montarBiblioteca(); atualizarInfoMapa(); irParaEtapa(etapa);
  } catch (err) { alert('Não foi possível abrir o projeto: ' + err.message); }
  e.target.value = '';
});

// ---------- inicialização ----------
(async function init() {
  try {
    const [t, l] = await Promise.all([fetch('data/taxonomia.json').then(r => r.json()), fetch('data/biblioteca.json').then(r => r.json())]);
    defTax = t; defLib = l; state.tax = clone(t); state.lib = clone(l);
    subSel = state.tax.categorias[0].subcategorias[0].id;
    montarPesos();
  } catch (err) {
    $('#vazio').textContent = 'Erro ao carregar data/*.json. Abra o app por um servidor local ou publicado (não por file://).';
    return;
  }
  irParaEtapa(1);
})();
window.__sbn = { state, irParaEtapa };  // facilita testes
