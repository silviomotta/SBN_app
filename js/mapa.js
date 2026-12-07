// Mapa base (Leaflet) e camada de canvas georreferenciada.
import { BASES } from './bases.js';
const L = window.L;

// ImageOverlay que aceita um <canvas> no lugar de uma imagem.
const CanvasOverlay = L.ImageOverlay.extend({
  _initImage() {
    const c = this._image = this._url;
    L.DomUtil.addClass(c, 'leaflet-image-layer');
    L.DomUtil.addClass(c, 'dados-canvas');
    if (this._zoomAnimated) L.DomUtil.addClass(c, 'leaflet-zoom-animated');
    c.onselectstart = c.onmousemove = L.Util.falseFn;
  },
});

export function criarMapa(el, { centro = [-23.5614, -46.7316], zoom = 15 } = {}) {
  const map = L.map(el, { center: centro, zoom, maxZoom: 20, zoomSnap: 0.5, zoomDelta: 0.5, wheelPxPerZoomLevel: 90 });
  let base = null, overlay = null, retangulo = null;

  function trocarBase(id) {
    const b = BASES.find(x => x.id === id) || BASES[0];
    if (base) map.removeLayer(base);
    base = L.tileLayer(b.url, { attribution: b.attr, maxZoom: 20, maxNativeZoom: b.maxZoom, subdomains: b.sub || 'abc', className: b.classe || '', crossOrigin: false });
    base.addTo(map);
    base.setZIndex(1);
    return b.id;
  }
  function limitesLeaflet(lim) { return L.latLngBounds([lim.sul, lim.oeste], [lim.norte, lim.leste]); }
  function definirCamada(canvas, lim, opacidade) {
    if (overlay) map.removeLayer(overlay);
    if (retangulo) map.removeLayer(retangulo);
    const b = limitesLeaflet(lim);
    overlay = new CanvasOverlay(canvas, b, { opacity: opacidade, interactive: false });
    overlay.addTo(map);
    retangulo = L.rectangle(b, { color: '#111', weight: 2, dashArray: '6 4', fill: false, interactive: false }).addTo(map);
  }
  function limparCamada() {
    if (overlay) map.removeLayer(overlay);
    if (retangulo) map.removeLayer(retangulo);
    overlay = retangulo = null;
  }
  return {
    map, trocarBase, definirCamada, limparCamada,
    opacidade: v => overlay && overlay.setOpacity(v),
    enquadrar: lim => map.fitBounds(limitesLeaflet(lim), { padding: [20, 20] }),
    vistaAtual: () => { const b = map.getBounds(); return { norte: b.getNorth(), sul: b.getSouth(), leste: b.getEast(), oeste: b.getWest() }; },
    centroZoom: () => ({ centro: [map.getCenter().lat, map.getCenter().lng], zoom: map.getZoom() }),
    irPara: (centro, zoom) => map.setView(centro, zoom),
  };
}

export async function buscarLocal(texto) {
  const r = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&q=' + encodeURIComponent(texto), { headers: { 'Accept-Language': 'pt-BR' } });
  if (!r.ok) throw new Error('Busca indisponível (' + r.status + ')');
  const j = await r.json();
  if (!j.length) throw new Error('Local não encontrado');
  const b = j[0].boundingbox.map(Number); // sul, norte, oeste, leste
  return { nome: j[0].display_name, lim: { sul: b[0], norte: b[1], oeste: b[2], leste: b[3] } };
}
