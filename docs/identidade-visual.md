# Identidade visual

Referência: https://ump.org.br/ (estilos lidos no navegador em 14/12/2026).
Usar cores, tipografia e organização. **Não** copiar textos, fotos ou o emblema do site.

## Cores
| Token | Hex | Uso |
|---|---|---|
| `primaria` | `#0050B5` | Links e ações secundárias |
| `marinho` | `#002F6C` | Cor principal da marca, títulos, logo |
| `noite` | `#000225` | Seções escuras e rodapé |
| `destaque` | `#D6001C` | Botões principais, selos de data, traços dos títulos |
| `destaque-escuro` | `#A80016` | Hover e faixas vermelhas |
| `destaque-suave` | `#FDECEE` | Fundos de aviso |
| `texto` | `#3D3D3D` | Texto corrido |
| `fundo` | `#F5F6F8` | Fundo de seções |
| `branco` | `#FFFFFF` | Cartões |

Declarar como variáveis CSS e mapear no tema do Tailwind. Nenhum hex solto em componentes.
Vermelho não significa "saída" sozinho na tesouraria: usar também sinal e rótulo.

## Tipografia
- Títulos: **Cabin** (700).
- Texto: **Source Sans 3** (400, 600).
- Menu e números: fonte do sistema; valores com `tabular-nums`.
- Instalar via `@fontsource` (sem chamada externa).

## Componentes, no estilo do site
- Cabeçalho transparente sobre o destaque inicial e sólido (`noite`) ao rolar; no celular, menu recolhido.
- Páginas do site: topo `noite` (`TopoPagina`) com divisória inclinada (`corte-inclinado`); a inicial abre com o mapa da
  Paraíba e as cidades com UMP acesas. Troca de página com dissolução; tudo respeita "reduzir movimento".
- Título de seção centralizado, em caixa alta, com um traço `destaque` de cada lado.
- Cartões brancos, cantos de 12 px, sombra leve.
- Notícias e programações: cartão vertical com imagem, degradê escuro e botão contornado.
- Lista de eventos com selo vermelho de data (dia sobre mês).
- Diretoria: cartão com foto circular, nome em caixa alta, cargo e Instagram.
- Seções alternando claro, vermelho e escuro, com divisória levemente inclinada.
- Telas internas (tesouraria, sócios): sóbrias, fundo `fundo` e cartões brancos, sem faixas decorativas.

## Logo
Logo da federação fornecida pelo responsável: mapa em preto e vermelho com o emblema da UMP.
Usar os arquivos como estão; não redesenhar, recolorir ou distorcer.

| Arquivo em `public/marca/` | Uso |
|---|---|
| `logo.png` | Uso geral, fundo transparente |
| `logo-horizontal.png` | Cabeçalho claro e relatórios em PDF |
| `icone-app.png` | Ícone do PWA e favicon |
| `original/logo-original.png` | Arquivo recebido |
| `mapa-paraiba.svg` | Base do mapa interativo |
| `mapa-paraiba-escuro.svg` | Fundo da página inicial e da tela de entrada |

Em fundo escuro, colocar a logo sobre uma placa branca (a parte preta some no escuro).
Os PNGs vêm de uma imagem de 640 px: **[CONFIRMAR]** pedir o original em vetor ou alta resolução.

A malha (`public/dados/municipios-pb.geojson`) vem de github.com/tbrugz/geodata-br,
derivada do IBGE e simplificada. Scripts: `tools/recortar_logo.py` e `tools/gerar_mapa.py`.
