# Horizontes — plataforma de diagnóstico e proposição de SBN (protótipo)

Aplicativo web estático (HTML + JavaScript, sem build e sem servidor) que implementa o fluxo:

1. **Mapa**: raster do local (PNG, JPG ou WebP), reamostrado numa grade de células.
2. **Diagnóstico**: desenho de problemas por subcategoria (Água, Verde, Uso), com nota negativa (−1 a −5) por pixel.
3. **Análise**: multicritério (soma ponderada) que gera o mapa síntese dos problemas.
4. **Biblioteca**: fichamento dos dispositivos de SBN, com a contribuição positiva (0 a 5) em cada subcategoria.
5. **Proposição**: desenho dos dispositivos no mapa.
6. **Simulação**: nova análise multicritério após a proposição, com antes, depois, redução e tabela de resultados.

Tudo roda no navegador do usuário. Nenhum dado é enviado a servidor.

## Rodar localmente

```bash
npm start            # python3 -m http.server 8080 → http://localhost:8080
npm test             # testes do núcleo de cálculo (Node 18+)
```
Abra por um servidor (não por `file://`), porque o app carrega `data/*.json`.

## Publicar (todas as opções são gratuitas)

Crie um repositório no GitHub e envie esta pasta:

```bash
git init && git add . && git commit -m "Protótipo SBN"
git branch -M main
git remote add origin https://github.com/SEU_USUARIO/app-sbn.git
git push -u origin main
```

- **GitHub Pages**: em *Settings → Pages → Source*, escolha *GitHub Actions*. O workflow `.github/workflows/pages.yml` roda os testes e publica a cada push em `main`.
- **Netlify**: *Add new site → Import from Git*, escolha o repositório. Sem comando de build; diretório de publicação `.` (já definido em `netlify.toml`).
- **Vercel**: *Add New → Project*, importe o repositório, preset *Other*, sem comando de build (já definido em `vercel.json`).

Em Netlify e Vercel, cada push em `main` publica de novo e cada branch/PR ganha uma URL de pré-visualização.

## Modelo de cálculo

- Cada subcategoria tem uma camada de notas por célula: `0` (sem problema) ou `−1 … −5`.
- Peso efetivo da subcategoria = peso da categoria × peso da subcategoria (padrão 1).
- **Índice de problemas** da célula = Σ (peso × |nota|) / (5 × Σ pesos), somando só as subcategorias com algo desenhado. Vai de 0 a 1.
- Os mapas usam como topo da escala o pior pixel do cenário atual (antes), então "1" é relativo ao mapa.
- **Depois da proposição**: `nota nova = mín(0, nota do diagnóstico + contribuição do dispositivo)`. O dispositivo só reduz problemas existentes. Cada célula recebe um único dispositivo (o último desenhado).
- A redução percentual compara a soma do índice antes e depois; não depende da escala em metros.

## Dados editáveis

- `data/taxonomia.json`: categorias e subcategorias (também importável/exportável na etapa 2).
- `data/biblioteca.json`: dispositivos e suas notas (editável na etapa 4; importar/exportar JSON).

**Atenção:** a taxonomia e as notas incluídas são **ilustrativas**, só para testar o fluxo. Devem ser substituídas pelo fichamento real, com referências, validado pelo grupo de pesquisa.

## Arquivo de projeto

*Salvar projeto* baixa um `.sbn.json` com a imagem, as camadas (compactadas), os pesos, a taxonomia e a biblioteca. *Abrir projeto* restaura tudo.

## Limitações conhecidas e próximos passos

- Não lê GeoTIFF nem coordenadas; a escala é informada em metros por pixel.
- Sem área de estudo (máscara): os totais consideram toda a imagem.
- Dispositivos atuam só dentro da própria área desenhada (sem raio de influência).
- Sem contas de usuário nem salvamento na nuvem; o arquivo de projeto é o meio de guardar e compartilhar.
- Possíveis evoluções: GeoTIFF (geotiff.js), máscara da área de estudo, raio de influência por dispositivo, custos, relatório em PDF.

## Estrutura

```
index.html          página inicial (landing)
app.html            aplicação
css/style.css
js/main.js            interface e etapas
js/mca.js             cálculo multicritério (puro, testado)
js/draw.js            editor de desenho (pincel, polígono, desfazer)
js/render.js          mapas de calor e legendas
js/state.js           estado e arquivo de projeto
js/util.js            utilitários (RLE, download)
data/                 taxonomia e biblioteca (JSON)
tests/mca.test.js     testes (node --test)
```


## Versão com mapa base (v2)

- O mapa raster foi substituído por um mapa interativo (Leaflet) com pan e zoom e mapas base selecionáveis: OpenStreetMap, OSM preto e branco, Esri cinza claro/escuro, ruas e topográfico, Esri satélite e OpenTopoMap (terreno). Google Maps não é usado (exige chave de API, cobrança e termos próprios).
- Etapa 1: busque o local, enquadre a vista e clique em "Definir área com a vista atual". A grade é criada em Web Mercator; o tamanho da célula em metros aparece na tela.
- Etapa 2: cada subcategoria tem cor própria; todas as camadas aparecem juntas, com olho para ligar/desligar. Espaço = mover o mapa sem trocar de ferramenta.
- Etapa 3 "Síntese": única etapa (com a Simulação) em escala de vermelhos.
- Exportação de PNG vem com arquivo .pgw (EPSG:3857) para abrir georreferenciado no QGIS.
- Arquivos de projeto antigos (versão 1, com imagem) não abrem na v2.
- Os mapas base são serviços de terceiros: respeite os termos de uso e a atribuição exibida; uso intenso exige provedor próprio.
- Testes: `npm test` (cálculo e geometria) e `tests/e2e.cjs` (Playwright, com servidor local).
