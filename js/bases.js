// Mapas base de tiles raster. Todos exigem atribuição (já incluída) e têm política de uso própria:
// uso leve/acadêmico é aceito; tráfego intenso pode exigir chave/plano de um provedor (MapTiler, Stadia etc.).
export const BASES = [
  { id: 'osm', nome: 'OpenStreetMap', url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', maxZoom: 19,
    attr: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' },
  { id: 'osm_pb', nome: 'OpenStreetMap em preto e branco', url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', maxZoom: 19, classe: 'tiles-pb',
    attr: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' },
  { id: 'carto_claro', nome: 'Claro e neutro (CARTO)', url: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', sub: 'abcd', maxZoom: 20,
    attr: '© OpenStreetMap contributors © <a href="https://carto.com/attributions">CARTO</a>' },
  { id: 'carto_escuro', nome: 'Escuro (CARTO)', url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', sub: 'abcd', maxZoom: 20,
    attr: '© OpenStreetMap contributors © <a href="https://carto.com/attributions">CARTO</a>' },
  { id: 'esri_sat', nome: 'Satélite (Esri)', url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', maxZoom: 19,
    attr: 'Tiles © Esri — Source: Esri, Maxar, Earthstar Geographics e a comunidade GIS' },
  { id: 'opentopo', nome: 'Terreno e curvas de nível (OpenTopoMap)', url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', sub: 'abc', maxZoom: 17,
    attr: 'Dados: © OpenStreetMap contributors, SRTM | Estilo: © <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)' },
];
