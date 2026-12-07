import { $, $$, baixar } from './util.js';
import { state, temMapa, n, definirGrade, camada, serializar, carregar, tamanhoCelula } from './state.js';
import { calcular, subsAtivas, maximo, resumo, reducao } from './mca.js';
import { criarEditor } from './draw.js';
import { dimensionar, limpar, pintarMapa, pintarCamada, empilhar, pintarDispositivos, pintarReducao, legenda } from './render.js';
import { criarGrade, latlngParaCelula, celulaParaLatlng, limites, worldFile } from './geo.js';
import { criarMapa, buscarLocal } from './mapa.js';
import { BASES } from './bases.js';

const fmt = (v, d = 1) => v.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const clone = o => JSON.parse(JSON.stringify(o));
let etapa = 1, subSel = null, nota = 3, dispSel = 0, defLib = null, modoSim = 'antes', raioM = 20;

const mapa = criarMapa($('#mapa'));
const dados = document.createElement('canvas');           // camada de dados georreferenciada (grade)
const cRasc = document.createElement('canvas');           // rascunho do editor (coordenadas de tela)
cRasc.className = "editor";
mapa.map.getContainer().appendChild(cRasc);
L.DomEvent.disableClickPropagation(cRasc);

// ---------- ponte mapa ↔ grade ----------
const geo = {
  dim: () => ({ w: state.w, h: state.h }),
  telaParaCelula: (sx, sy) => { const ll = mapa.map.containerPointToLatLng([sx, sy]); return latlngParaCelula(state.grade, ll.lat, ll.lng); },
  celulaParaTela: (cx, cy) => { const [lat, lng] = celulaParaLatlng(state.grade, cx, cy); const p = mapa.map.latLngToContainerPoint([lat, lng]); return [p.x, p.y]; },
  pxPorCelula: () => { const a = geo.celulaParaTela(state.w / 2, state.h / 2), b = geo.celulaParaTela(state.w / 2 + 1, state.h / 2); return Math.hypot(b[0] - a[0], b[1] - a[1]); },
};
mapa.map.on('move zoom resize', () => editor.redesenhar());
const cel = () => tamanhoCelula();

// ---------- cores e camadas do diagnóstico ----------
function corSub(id) {
  for (const c of state.tax.categorias) { const s = c.subcategorias.find(x => x.id === id); if (s) return s.cor || c.cor; }
  return '#888888';
}
const cacheSub = {};
function canvasSub(id) { return cacheSub[id] ||= document.createElement('canvas'); }
function renderSub(id) { pintarCamada(canvasSub(id), camada(id), corSub(id), state.w, state.h); }
function renderDiagnostico() {
  const lista = [];
  for (const c of state.tax.categorias) for (const s of c.subcategorias) {
    if (state.diag[s.id] && state.visiveis[s.id] !== false) lista.push(canvasSub(s.id));
  }
  empilhar(dados, lista, state.w, state.h);
}
function invalidarCache() { for (const k of Object.keys(cacheSub)) delete cacheSub[k]; for (const id of Object.keys(state.diag)) renderSub(id); }

// ---------- editor de desenho (compartilhado entre Diagnóstico e Proposição) ----------
const editor = criarEditor(cRasc, {
  geo,
  alvo: () => {
    if (!temMapa()) return null;
    if (etapa === 2 && subSel) return { arr: camada(subSel), valor: -nota };
    if (etapa === 5 && state.lib.dispositivos.length) return { arr: state.dev, valor: dispSel + 1 };
    return null;
  },
  aoMudar: () => { if (etapa === 2 && subSel) renderSub(subSel); renderMapa(); atualizarListas(); },
});
function aplicarRaio() { editor.raio = Math.max(0.7, raioM / cel()); }
function ligarFerramentas(p, nomeRadio) {
  $$(`input[name=${nomeRadio}]`, p).forEach(r => r.addEventListener('change', () => { editor.ferramenta = r.value; }));
  $('.apagar', p).addEventListener('change', e => { editor.apagar = e.target.checked; });
  $('.raio', p).addEventListener('input', e => { raioM = +e.target.value; $$('.raio-valor').forEach(x => { x.textContent = raioM + ' m'; }); $$('.raio').forEach(x => { x.value = raioM; }); aplicarRaio(); });
  $('.desfazer', p).addEventListener('click', () => editor.desfazer());
  $('.fechar', p).addEventListener('click', () => editor.fecharPoligono());
}
function aplicarFerramentas(p, nomeRadio) {
  editor.ferramenta = $(`input[name=${nomeRadio}]:checked`, p).value;
  editor.apagar = $('.apagar', p).checked;
  aplicarRaio();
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
const opac = () => +$('#opac').value / 100;

// ---------- renderização ----------
function renderMapa() {
  if (!temMapa()) return;
  const lg = $('#legenda'); lg.innerHTML = '';
  dimensionar(dados, state.w, state.h);
  if (etapa === 1) {
    limpar(dados);
  } else if (etapa === 2) {
    renderDiagnostico();
  } else if (etapa === 3) {
    const a = analise(); limpar(dados);
    if (a) { const k = $('#sel-mapa').value || 'geral'; pintarMapa(dados, serie(a.antes, k), a.ref[k], state.w, state.h, 1); legenda(lg, '0 · sem problema', '1 · pior pixel'); }
  } else if (etapa === 5) {
    limpar(dados);
    const a = analise(), fundo = $('#fundo-prop').value;
    if (a && fundo !== 'nenhum') {
      pintarMapa(dados, (fundo === 'depois' ? a.depois : a.antes).indice, a.ref.geral, state.w, state.h, +$('#opac-sint').value / 100);
      if (+$('#opac-sint').value > 0) legenda(lg, '0 · sem problema', '1 · pior pixel (antes)');
    }
    const aux = document.createElement('canvas');
    pintarDispositivos(aux, state.dev, state.lib, state.w, state.h, 150);
    dados.getContext('2d').drawImage(aux, 0, 0);
  } else if (etapa === 6) {
    renderSimulacaoMapa();
  }
  mapa.opacidade(opac());
  editor.redesenhar();
}
function renderSimulacaoMapa() {
  const lg = $('#legenda'); lg.innerHTML = '';
  const a = analise(); limpar(dados);
  if (!a) return;
  const ref = a.ref.geral;
  if (modoSim === 'antes') { pintarMapa(dados, a.antes.indice, ref, state.w, state.h, 1); legenda(lg, '0 · sem problema', '1 · pior pixel (antes)'); }
  else if (modoSim === 'depois') { pintarMapa(dados, a.depois.indice, ref, state.w, state.h, 1); legenda(lg, '0 · sem problema', '1 · pior pixel (antes)'); }
  else { pintarReducao(dados, a.antes.indice, a.depois.indice, ref, state.w, state.h); legenda(lg, 'sem redução', 'maior redução', true); }
}
function renderSimulacaoPainel() {
  const a = analise();
  if (!a) { $('#resumo-sim').innerHTML = '<p class="aviso">Faça o diagnóstico (etapa 2) para simular.</p>'; return; }
  const linhas = [['Geral', a.antes.indice, a.depois.indice]];
  for (const c of state.tax.categorias) if (a.antes.porCat[c.id]) linhas.push([c.nome, a.antes.porCat[c.id], a.depois.porCat[c.id]]);
  const ha = cel() ** 2 / 10000;
  let html = '<table class="res"><tr><th>Escopo</th><th>Antes</th><th>Depois</th><th>Redução</th></tr>';
  const tabela = [];
  for (const [nome, ar, dr] of linhas) {
    const sa = resumo(ar).soma, sd = resumo(dr).soma, red = reducao(sa, sd);
    tabela.push({ nome, antes: sa, depois: sd, reducao: red });
    html += `<tr><td>${nome}</td><td>${fmt(sa * ha, 2)}</td><td>${fmt(sd * ha, 2)}</td><td>${fmt(red * 100)}%</td></tr>`;
  }
  html += '</table><p class="pequeno ajuda">Carga de problemas = soma do índice × área da célula (ha·índice). A redução percentual não depende da escala.</p>';
  const ra = resumo(a.antes.indice), rd = resumo(a.depois.indice);
  html += `<p>Células com problema: ${fmt(ra.celulasComProblema * ha, 2)} ha antes · ${fmt(rd.celulasComProblema * ha, 2)} ha depois.</p>`;
  $('#resumo-sim').innerHTML = html;
  state._tabelaSim = tabela;
}
function renderAnalisePainel() {
  const a = analise(); const el = $('#resumo-analise');
  if (!a) { el.innerHTML = '<p class="aviso">Nenhum problema desenhado ainda (etapa 2).</p>'; return; }
  const ha = cel() ** 2 / 10000;
  let html = '<table class="res"><tr><th>Escopo</th><th>Índice médio</th><th>Área com problema (ha)</th></tr>';
  const todos = [['Geral', a.antes.indice]];
  for (const c of state.tax.categorias) if (a.antes.porCat[c.id]) todos.push([c.nome, a.antes.porCat[c.id]]);
  for (const [nome, arr] of todos) { const r = resumo(arr); html += `<tr><td>${nome}</td><td>${fmt(r.media, 3)}</td><td>${fmt(r.celulasComProblema * ha, 2)}</td></tr>`; }
  el.innerHTML = html + '</table>';
}
function render() {
  const precisaMapa = etapa !== 4;
  $('#vista-mapa').hidden = !precisaMapa;
  $('#vista-biblioteca').hidden = etapa !== 4;
  $('#seg-sim').hidden = etapa !== 6;
  $('#vazio').hidden = !(precisaMapa && etapa !== 1 && !temMapa());
  if (precisaMapa) setTimeout(() => { mapa.map.invalidateSize(); editor.redesenhar(); }, 0);
  if (!temMapa()) { cRasc.style.pointerEvents = 'none'; return; }
  renderMapa();
  if (etapa === 3) renderAnalisePainel();
  if (etapa === 6) renderSimulacaoPainel();
}

// ---------- listas laterais ----------
function atualizarListas() {
  if (!state.tax) return;
  if (etapa === 2) {
    const ld = $('#lista-subs'); ld.innerHTML = '';
    for (const c of state.tax.categorias) {
      ld.insertAdjacentHTML('beforeend', `<div class="grupo">${c.nome}</div>`);
      for (const s of c.subcategorias) {
        const qtd = state.diag[s.id] ? state.diag[s.id].reduce((t, v) => t + (v !== 0), 0) : 0;
        const l = document.createElement('label');
        l.className = 'sub' + (s.id === subSel ? ' sel' : '');
        l.innerHTML = `<span class="chip" style="background:${s.cor || c.cor}"></span><span>${s.nome}</span><span class="qtd">${qtd ? fmt(qtd * cel() ** 2 / 10000, 2) + ' ha' : ''}</span><span class="olho"><input type="checkbox" ${state.visiveis[s.id] !== false ? 'checked' : ''} aria-label="Mostrar ${s.nome}" title="Mostrar/ocultar no mapa"></span>`;
        l.addEventListener('click', e => { if (e.target.matches('input')) return; e.preventDefault(); subSel = s.id; atualizarListas(); });
        $('input', l).addEventListener('change', e => { state.visiveis[s.id] = e.target.checked; renderMapa(); });
        ld.appendChild(l);
      }
    }
  }
  if (etapa === 5 && state.lib) {
    const lp = $('#lista-disp'); lp.innerHTML = '';
    state.lib.dispositivos.forEach((d, i) => {
      const l = document.createElement('label');
      l.className = i === dispSel ? 'sel' : '';
      l.innerHTML = `<span class="chip" style="background:${d.cor}"></span><span>${d.nome}</span>`;
      l.addEventListener('click', () => { dispSel = i; atualizarListas(); });
      lp.appendChild(l);
    });
    const cont = new Array(state.lib.dispositivos.length + 1).fill(0);
    if (state.dev) for (let i = 0; i < state.dev.length; i++) cont[state.dev[i]]++;
    const ha = cel() ** 2 / 10000;
    const linhas = state.lib.dispositivos.map((d, i) => cont[i + 1] ? `<tr><td>${d.nome}</td><td>${fmt(cont[i + 1] * ha, 3)} ha</td></tr>` : '').join('');
    $('#areas-disp').innerHTML = linhas ? `<table class="res">${linhas}</table>` : '<span class="ajuda">Nenhum dispositivo aplicado.</span>';
  }
}
function montarPesos() {
  const box = $('#pesos'); box.innerHTML = '';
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
  const sel = $('#sel-mapa'); const atual = sel.value;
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
  const i = +e.target.closest('tr').dataset.i, k = i + 1;
  if (state.dev) for (let p = 0; p < state.dev.length; p++) { if (state.dev[p] === k) state.dev[p] = 0; else if (state.dev[p] > k) state.dev[p]--; }
  state.lib.dispositivos.splice(i, 1);
  dispSel = Math.min(dispSel, Math.max(0, state.lib.dispositivos.length - 1));
  montarBiblioteca();
});
const PALETA = ['#7570b3', '#377eb8', '#4daf4a', '#984ea3', '#ff7f00', '#a65628', '#f781bf', '#999999'];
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
    invalidarCache(); montarPesos(); montarBiblioteca(); atualizarListas(); render();
  } catch (err) { alert('Não foi possível importar: ' + err.message); }
  e.target.value = '';
});

// ---------- área de estudo ----------
const temDados = () => Object.values(state.diag).some(a => a.some(v => v)) || (state.dev && state.dev.some(v => v));
function atualizarInfoMapa() {
  if (!temMapa()) { $('#info-mapa').textContent = ''; $('#btn-definir').textContent = 'Definir área com a vista atual'; return; }
  $('#info-mapa').innerHTML = `Grade ${state.w} × ${state.h} células · célula ≈ ${fmt(cel(), 1)} m · área ≈ ${fmt(n() * cel() ** 2 / 10000, 1)} ha`;
  $('#btn-definir').textContent = 'Redefinir área com a vista atual';
}
function aplicarGrade(g) {
  definirGrade(g);
  for (const k of Object.keys(cacheSub)) delete cacheSub[k];
  mapa.definirCamada(dados, limites(g), opac());
  dimensionar(dados, g.w, g.h);
  aplicarRaio(); atualizarInfoMapa(); atualizarListas();
}
$('#btn-definir').addEventListener('click', () => {
  if (temDados() && !confirm('Redefinir a área apaga o diagnóstico e as intervenções atuais. Continuar?')) return;
  const v = mapa.vistaAtual();
  const g = criarGrade(v.norte, v.sul, v.leste, v.oeste, +$('#res-grade').value);
  aplicarGrade(g);
  render();
});
$('#btn-enquadrar').addEventListener('click', () => { if (temMapa()) mapa.enquadrar(limites(state.grade)); });
async function buscar() {
  const q = $('#busca').value.trim(); if (!q) return;
  try { const r = await buscarLocal(q); mapa.map.fitBounds([[r.lim.sul, r.lim.oeste], [r.lim.norte, r.lim.leste]]); }
  catch (err) { alert(err.message); }
}
$('#btn-busca').addEventListener('click', buscar);
$('#busca').addEventListener('keydown', e => { if (e.key === 'Enter') buscar(); });

// mapas base
$('#sel-base').innerHTML = BASES.map(b => `<option value="${b.id}">${b.nome}</option>`).join('');
$('#sel-base').addEventListener('change', e => { state.base = mapa.trocarBase(e.target.value); });
state.base = mapa.trocarBase('osm');

// ---------- etapas ----------
function irParaEtapa(e) {
  etapa = e;
  $$('#etapas button').forEach(b => b.classList.toggle('ativa', +b.dataset.etapa === e));
  $$('.painel').forEach(p => { p.hidden = +p.dataset.etapa !== e; });
  editor.limparRascunho();
  if (e === 2) aplicarFerramentas(painel(2), 'ferr-diag');
  else if (e === 5) aplicarFerramentas(painel(5), 'ferr-prop');
  else editor.ferramenta = 'mover';
  if (e === 4) montarBiblioteca();
  atualizarListas();
  render();
}
$$('#etapas button').forEach(b => b.addEventListener('click', () => irParaEtapa(+b.dataset.etapa)));
$('#nota').addEventListener('input', e => { nota = +e.target.value; $('#nota-valor').textContent = '−' + nota; });
$('#sel-mapa').addEventListener('change', renderMapa);
$('#opac').addEventListener('input', () => mapa.opacidade(opac()));
$('#fundo-prop').addEventListener('change', renderMapa);
$('#opac-sint').addEventListener('input', e => { $('#opac-sint-valor').textContent = e.target.value + '%'; renderMapa(); });
$$('#seg-sim button').forEach(b => b.addEventListener('click', () => {
  modoSim = b.dataset.modo;
  $$('#seg-sim button').forEach(x => x.classList.toggle('ativa', x === b));
  renderSimulacaoMapa();
}));
$('#btn-limpar-camada').addEventListener('click', () => { if (subSel && state.diag[subSel]) { state.diag[subSel].fill(0); renderSub(subSel); atualizarListas(); renderMapa(); } });
$('#btn-limpar-dev').addEventListener('click', () => { if (state.dev) { state.dev.fill(0); atualizarListas(); renderMapa(); } });

// ---------- exportações ----------
const nomeArq = () => ($('#nome-projeto').value || 'projeto').trim().replace(/[^\w\-]+/g, '_');
function baixarCanvasGeo(c, nome) {
  c.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nome + '.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); });
  baixar(nome + '.pgw', worldFile(state.grade), 'text/plain');
}
$('#btn-png-analise').addEventListener('click', () => { if (temMapa()) baixarCanvasGeo(dados, `${nomeArq()}_sintese`); });
$('#btn-png-sim').addEventListener('click', () => { if (temMapa()) baixarCanvasGeo(dados, `${nomeArq()}_${modoSim}`); });
$('#btn-csv').addEventListener('click', () => {
  const t = state._tabelaSim; if (!t) return;
  const ha = cel() ** 2 / 10000;
  const csv = 'escopo;carga_antes_ha_indice;carga_depois_ha_indice;reducao_percentual\n' +
    t.map(r => [r.nome, (r.antes * ha).toFixed(4), (r.depois * ha).toFixed(4), (r.reducao * 100).toFixed(2)].join(';').replace(/\./g, ',')).join('\n');
  baixar(`${nomeArq()}_simulacao.csv`, csv, 'text/csv;charset=utf-8');
});

// ---------- projeto ----------
$('#nome-projeto').addEventListener('input', e => { state.meta.nome = e.target.value; });
$('#btn-salvar').addEventListener('click', () => {
  if (!temMapa()) { alert('Defina a área de estudo antes de salvar.'); return; }
  state.vista = mapa.centroZoom();
  baixar(`${nomeArq()}.sbn.json`, serializar());
});
$('#arq-projeto').addEventListener('change', async e => {
  const f = e.target.files[0]; if (!f) return;
  try {
    carregar(await f.text());
    $('#nome-projeto').value = state.meta.nome;
    $('#sel-base').value = state.base; mapa.trocarBase(state.base);
    subSel = state.tax.categorias[0].subcategorias[0].id; dispSel = 0;
    for (const k of Object.keys(cacheSub)) delete cacheSub[k];
    invalidarCache();
    mapa.definirCamada(dados, limites(state.grade), opac());
    if (state.vista) mapa.irPara(state.vista.centro, state.vista.zoom); else mapa.enquadrar(limites(state.grade));
    montarPesos(); montarBiblioteca(); aplicarRaio(); atualizarInfoMapa(); irParaEtapa(etapa);
  } catch (err) { alert('Não foi possível abrir o projeto: ' + err.message); }
  e.target.value = '';
});

// ---------- inicialização ----------
(async function init() {
  try {
    const [t, l] = await Promise.all([fetch('data/taxonomia.json').then(r => r.json()), fetch('data/biblioteca.json').then(r => r.json())]);
    defLib = l; state.tax = clone(t); state.lib = clone(l);
    subSel = state.tax.categorias[0].subcategorias[0].id;
    montarPesos();
  } catch (err) {
    $('#vazio').hidden = false; $('#vazio').textContent = 'Erro ao carregar data/*.json. Abra o app por um servidor local ou publicado (não por file://).';
    return;
  }
  irParaEtapa(1);
})();
window.__sbn = { state, irParaEtapa, mapa, geo };  // facilita testes
