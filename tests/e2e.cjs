const { chromium } = require('playwright');
require('fs').mkdirSync(process.env.OUT || 'tests/out', { recursive: true });
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1360, height: 900 } });
  const erros = [];
  p.on('pageerror', e => erros.push('pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error') erros.push('console: ' + m.text()); });
  p.on('dialog', d => d.accept());
  await p.goto((process.env.URL || 'http://localhost:8080/index.html'));
  await p.click('#btn-exemplo');
  await p.waitForFunction(() => window.__sbn.state.w > 0);
  console.log('info:', await p.textContent('#info-mapa'));

  // 2 Diagnóstico: alagamento (nota 4) com pincel no leito do córrego; polígono de ilha de calor
  await p.click('[data-etapa="2"]');
  const box = await p.locator('#c-rasc').boundingBox();
  const at = (fx, fy) => [box.x + box.width * fx, box.y + box.height * fy];
  await p.fill('#nota', '4');
  await p.locator('#lista-subs label', { hasText: 'Alagamento' }).click();
  let [x, y] = at(0.2, 0.55); await p.mouse.move(x, y); await p.mouse.down();
  for (let i = 0; i <= 20; i++) { const [mx, my] = at(0.2 + i * 0.03, 0.55 + Math.sin(i / 3) * 0.04); await p.mouse.move(mx, my); }
  await p.mouse.up();
  await p.locator('#lista-subs label', { hasText: 'Baixa cobertura arbórea' }).click();
  await p.fill('#nota', '5');
  await p.check('input[name=ferr-diag][value=poligono]');
  for (const [fx, fy] of [[0.55, 0.15], [0.9, 0.15], [0.9, 0.45], [0.55, 0.45]]) { const [px, py] = at(fx, fy); await p.mouse.click(px, py); }
  await p.click('.painel[data-etapa="2"] .fechar');
  await p.screenshot({ path: '' + (process.env.OUT || 'tests/out') + '/2-diagnostico.png' });
  const cont = await p.evaluate(() => { const s = window.__sbn.state; return Object.fromEntries(Object.entries(s.diag).map(([k, a]) => [k, a.filter(v => v !== 0).length])); });
  console.log('células desenhadas:', JSON.stringify(cont));

  // 3 Análise
  await p.click('[data-etapa="3"]');
  await p.screenshot({ path: '' + (process.env.OUT || 'tests/out') + '/3-analise.png' });
  console.log('resumo análise:', (await p.textContent('#resumo-analise')).replace(/\s+/g, ' '));

  // 4 Biblioteca
  await p.click('[data-etapa="4"]');
  await p.screenshot({ path: '' + (process.env.OUT || 'tests/out') + '/4-biblioteca.png' });

  // 5 Proposição: bacia de detenção sobre o alagamento
  await p.click('[data-etapa="5"]');
  await p.locator('#lista-disp label', { hasText: 'Parque alagável' }).click();
  await p.check('input[name=ferr-prop][value=pincel]');
  await p.fill('.painel[data-etapa="5"] .raio', '14');
  [x, y] = at(0.35, 0.57); await p.mouse.move(x, y); await p.mouse.down();
  for (let i = 0; i <= 8; i++) { const [mx, my] = at(0.35 + i * 0.03, 0.57 + Math.sin((i + 5) / 3) * 0.04); await p.mouse.move(mx, my); }
  await p.mouse.up();
  await p.locator('#lista-disp label', { hasText: 'Arborização' }).click();
  await p.check('input[name=ferr-prop][value=poligono]');
  for (const [fx, fy] of [[0.6, 0.2], [0.85, 0.2], [0.85, 0.4], [0.6, 0.4]]) { const [px, py] = at(fx, fy); await p.mouse.click(px, py); }
  await p.keyboard.press('Enter');
  await p.screenshot({ path: '' + (process.env.OUT || 'tests/out') + '/5-proposicao.png' });
  console.log('áreas:', (await p.textContent('#areas-disp')).replace(/\s+/g, ' '));

  // 6 Simulação
  await p.click('[data-etapa="6"]');
  await p.screenshot({ path: '' + (process.env.OUT || 'tests/out') + '/6-simulacao.png', fullPage: true });
  console.log('simulação:', (await p.textContent('#resumo-sim')).replace(/\s+/g, ' ').slice(0, 400));

  // salvar/abrir projeto
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#btn-salvar')]);
  await dl.saveAs('' + (process.env.OUT || 'tests/out') + '/proj.sbn.json');
  const p2 = await b.newPage({ viewport: { width: 1360, height: 900 } });
  p2.on('pageerror', e => erros.push('p2 pageerror: ' + e.message));
  await p2.goto((process.env.URL || 'http://localhost:8080/index.html'));
  await p2.setInputFiles('#arq-projeto', '' + (process.env.OUT || 'tests/out') + '/proj.sbn.json');
  await p2.waitForFunction(() => window.__sbn.state.w > 0);
  await p2.click('[data-etapa="6"]');
  console.log('após reabrir:', (await p2.textContent('#resumo-sim')).replace(/\s+/g, ' ').slice(0, 200));
  console.log('ERROS:', erros.length ? erros.join('\n') : 'nenhum');
  await b.close();
})();
