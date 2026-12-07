// Geometria da grade em Web Mercator (EPSG:3857). Funções puras, testáveis em Node.
// A grade tem células quadradas no plano Mercator; o tamanho real em metros
// é o tamanho Mercator × cos(latitude central).
const R = 6378137;
const D2R = Math.PI / 180;

export const projetar = (lat, lng) => [R * lng * D2R, R * Math.log(Math.tan(Math.PI / 4 + (lat * D2R) / 2))];
export const desprojetar = (x, y) => [(2 * Math.atan(Math.exp(y / R)) - Math.PI / 2) / D2R, x / R / D2R]; // [lat, lng]

export function criarGrade(norte, sul, leste, oeste, maxLado) {
  const [x0, y0] = projetar(norte, oeste);
  const [x1, y1] = projetar(sul, leste);
  const largura = x1 - x0, altura = y0 - y1;
  const cel = Math.max(largura, altura) / maxLado;
  return {
    x0, y0, cel,
    w: Math.max(1, Math.round(largura / cel)),
    h: Math.max(1, Math.round(altura / cel)),
    lat0: (norte + sul) / 2,
  };
}
export const fatorEscala = g => Math.cos(g.lat0 * D2R);
export const celulaMetros = g => g.cel * fatorEscala(g);

export function latlngParaCelula(g, lat, lng) {
  const [x, y] = projetar(lat, lng);
  return [(x - g.x0) / g.cel, (g.y0 - y) / g.cel];
}
export function celulaParaLatlng(g, cx, cy) {
  return desprojetar(g.x0 + cx * g.cel, g.y0 - cy * g.cel);
}
export function limites(g) {
  const [norte, oeste] = celulaParaLatlng(g, 0, 0);
  const [sul, leste] = celulaParaLatlng(g, g.w, g.h);
  return { norte, sul, leste, oeste };
}
// Arquivo de georreferenciação (world file) para PNG da grade, em EPSG:3857.
export function worldFile(g) {
  return [g.cel, 0, 0, -g.cel, g.x0 + g.cel / 2, g.y0 - g.cel / 2].map(v => v.toFixed(6)).join('\n') + '\n';
}
