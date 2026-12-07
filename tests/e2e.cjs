const { chromium } = require('playwright');
require('fs').mkdirSync(process.env.OUT || 'tests/out', { recursive: true });
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1360, height: 900 } });
  const erros = [];
  p.on('pageerror', e => erros.push('pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/tile|ERR_|Failed to load resource/i.test(m.text())) erros.push('console: ' + m.text()); });
  p.on('dialog', d => d.accept());
  await p.goto(process.env.URL || 'http://localhost:8080/index.html');
  await p.waitForSelector('#mapa .leaflet-container, #mapa.leaflet-container');
  await p.click('#btn-definir');
  await p.waitForFunction(() => window.__sbn.state.w > 0);
  console.log('info:', await p.textContent('#info-mapa'));

  await p.click('[data-etapa="2"]');
  const box = await p.locator('canvas.editor').boundingBox();
  const at = (fx, fy) => [box.x + box.width * fx, box.y + box.height * fy];
  await p.fill('#nota', '4');
  await p.locator('#lista-subs label', { hasText: 'Alagamento' }).click();
  let [x, y] = at(.3, .5); await p.mouse.move(x, y); await p.mouse.down();
  [x, y] = at(.7, .55); await p.mouse.move(x, y, { steps: 10 }); await p.mouse.up();
  await p.locator('#lista-subs label', { hasText: 'Ilha de calor' }).click();
  await p.click('input[value=poligono][name=ferr-diag]');
  for (const [fx, fy] of [[.2, .2], [.4, .2], [.4, .35], [.2, .35]]) { [x, y] = at(fx, fy); await p.mouse.click(x, y); }
  await p.keyboard.press('Enter');
  const soma = await p.evaluate(() => Object.fromEntries(Object.entries(window.__sbn.state.diag).map(([k, a]) => [k, a.filter(v => v).length])));
  console.log('células desenhadas:', JSON.stringify(soma));
  if (!soma.agua_alagamento || !soma.verde_ilha_calor) erros.push('desenho não gravou');
  await p.screenshot({ path: (process.env.OUT || 'tests/out') + '/diag.png' });

  await p.click('[data-etapa="3"]');
  await p.screenshot({ path: (process.env.OUT || 'tests/out') + '/sintese.png' });
  await p.click('[data-etapa="5"]');
  await p.click('input[value=pincel][name=ferr-prop]');
  [x, y] = at(.35, .5); await p.mouse.move(x, y); await p.mouse.down();
  [x, y] = at(.65, .52); await p.mouse.move(x, y, { steps: 8 }); await p.mouse.up();
  const fundo = await p.inputValue('#fundo-prop'); if (fundo !== 'antes') erros.push('fundo padrão da proposição');
  await p.screenshot({ path: (process.env.OUT || 'tests/out') + '/prop.png' });
  await p.fill('#opac-sint','0'); await p.waitForTimeout(100);
  const pix = await p.evaluate(() => { const c = document.querySelector('.dados-canvas'); const d = c.getContext('2d').getImageData(0,0,c.width,c.height).data; let s=0; for (let i=3;i<d.length;i+=4) if (d[i]>0) s++; return s; });
  const nDev = await p.evaluate(() => window.__sbn.state.dev.filter(v=>v).length);
  if (pix !== nDev) erros.push('síntese não ficou invisível: '+pix+' vs '+nDev);
  await p.fill('#opac-sint','100');
  await p.click('[data-etapa="6"]');
  const red = await p.textContent('#resumo-sim');
  console.log('simulação:', red.replace(/\s+/g, ' ').slice(0, 200));
  await p.click('#seg-sim [data-modo=reducao]');
  await p.screenshot({ path: (process.env.OUT || 'tests/out') + '/sim.png' });

  // salvar/abrir
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#btn-salvar')]);
  await dl.saveAs((process.env.OUT || 'tests/out') + '/p.sbn.json');
  await p.setInputFiles('#arq-projeto', (process.env.OUT || 'tests/out') + '/p.sbn.json');
  await p.waitForTimeout(300);
  const total = await p.evaluate(() => window.__sbn.state.diag.agua_alagamento.filter(v => v).length);
  if (total !== soma.agua_alagamento) erros.push('projeto não recarregou');
  console.log(erros.length ? 'ERROS:\n' + erros.join('\n') : 'e2e OK');
  await b.close();
  process.exit(erros.length ? 1 : 0);
})();
