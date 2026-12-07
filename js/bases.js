// Mapas base de tiles raster. Todos exigem atribuição (já incluída) e têm política de uso própria:
// uso leve/acadêmico é aceito. Nenhum exige chave de API; tráfego intenso pode exigir provedor próprio.
export const BASES = [
  { id: 'osm', nome: 'OpenStreetMap', url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', maxZoom: 19,
    attr: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' },
  { id: 'osm_pb', nome: 'OpenStreetMap em preto e branco', url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', maxZoom: 19, classe: 'tiles-pb',
    attr: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' },
  { id: 'esri_claro', nome: 'Cinza claro (Esri)', url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}', maxZoom: 16,
    attr: 'Tiles © Esri — Source: Esri, HERE, Garmin, OpenStreetMap contributors e a comunidade GIS' },
  { id: 'esri_escuro', nome: 'Cinza escuro (Esri)', url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', maxZoom: 16,
    attr: 'Tiles © Esri — Source: Esri, HERE, Garmin, OpenStreetMap contributors e a comunidade GIS' },
  { id: 'esri_ruas', nome: 'Ruas (Esri)', url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', maxZoom: 19,
    attr: 'Tiles © Esri — Source: Esri, HERE, Garmin, OpenStreetMap contributors e a comunidade GIS' },
  { id: 'esri_topo', nome: 'Topográfico (Esri)', url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}', maxZoom: 19,
    attr: 'Tiles © Esri — Source: Esri, HERE, Garmin, OpenStreetMap contributors e a comunidade GIS' },
  { id: 'esri_sat', nome: 'Satélite (Esri)', url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', maxZoom: 19,
    attr: 'Tiles © Esri — Source: Esri, Maxar, Earthstar Geographics e a comunidade GIS' },
  { id: 'opentopo', nome: 'Terreno e curvas de nível (OpenTopoMap)', url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', sub: 'abc', maxZoom: 17,
    attr: 'Dados: © OpenStreetMap contributors, SRTM | Estilo: © <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)' },
];
