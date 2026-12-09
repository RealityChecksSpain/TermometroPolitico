import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import Hemiciclo, { LeyendaVoto } from './components/Hemiciclo.jsx';
import Marca from './components/Marca.jsx';
import { desgloseBienes } from './lib/inmuebles.js';
import Explica from './components/Explica.jsx';
const Detalle = lazy(() => import('./components/Detalle.jsx'));
const DetalleLey = lazy(() => import('./components/Detalle.jsx').then(m => ({ default: m.DetalleLey })));
const FichaDiputado = lazy(() => import('./components/FichaDiputado.jsx'));
const Mapa = lazy(() => import('./components/Mapa.jsx'));
const Metodologia = lazy(() => import('./components/Metodologia.jsx'));
const Descargas = lazy(() => import('./components/Descargas.jsx'));
const Partidos = lazy(() => import('./components/Partidos.jsx'));
const Cargas = lazy(() => import('./components/Cargas.jsx'));
const Madrid = lazy(() => import('./components/Madrid.jsx'));
const Andalucia = lazy(() => import('./components/Andalucia.jsx'));
import Inicio from './components/Inicio.jsx';
const FeedPersonal = lazy(() => import('./components/FeedPersonal.jsx'));
import AvatarPartido from './components/AvatarPartido.jsx';
import { titularDeNorma, tituloCorto, vehiculoNorma } from './lib/fraseCorta.js';
import { totalSeguimientos } from './lib/seguimientos.js';
import { useTelefono } from './lib/pantalla.js';
import { tieneCargo, avisoAusencia } from './lib/cargos.js';
import {
  faltaConfig, problemasConfig, traerDiputados, traerVotaciones, traerVotos,
  traerEjes, traerCobertura, traerFacetas, traerCcaa, traerCoherencia, traerDestacadas, traerLideres
} from './lib/cliente.js';
import { VOTO } from './lib/paleta.js';
import { Marco, PALETAS, cssBauhaus } from './components/Bauhaus.jsx';

const ES = PALETAS.espana;
const CABECERAS = {
  leyes: ['Congreso de los Diputados', 'Lo que se vota y quién lo vota'],
  diputados: ['Congreso de los Diputados', 'Quién se sienta en el Congreso'],
  partidos: ['Congreso de los Diputados', 'Lo que prometen y lo que hacen'],
  siguiendo: ['Tu lista', 'Lo que sigues'],
  cargas: ['Gobierno de España', 'Lo que cuesta cumplir las normas']
};
const ESTILO_ESPANA = `
${cssBauhaus(ES)}
.app[data-camara="espana"] .bh-marco{margin:6px 0 18px}
.app[data-camara="espana"] [data-seccion]:not([data-seccion="ejes"]) .tarjeta{background:${ES.papel};border:3px solid ${ES.negro};border-radius:0;box-shadow:6px 6px 0 ${ES.negro}}
.app[data-camara="espana"] [data-seccion]:not([data-seccion="ejes"]) .chip{font-family:'DM Mono',ui-monospace,monospace;font-weight:500;background:${ES.papel};color:${ES.negro};border:2px solid ${ES.negro};box-shadow:2px 2px 0 ${ES.negro};transition:transform .15s ease,box-shadow .15s ease}
.app[data-camara="espana"] [data-seccion]:not([data-seccion="ejes"]) .chip:hover{transform:translate(-1px,-1px);box-shadow:3px 3px 0 ${ES.negro}}
.app[data-camara="espana"] [data-seccion]:not([data-seccion="ejes"]) .chip[data-on="1"]{background:${ES.negro};color:${ES.papel};border-color:${ES.negro}}
.app[data-camara="espana"] [data-seccion]:not([data-seccion="ejes"]) .hero{border:3px solid ${ES.negro};border-radius:0;box-shadow:6px 6px 0 ${ES.c}}
.app[data-camara="espana"] [data-seccion]:not([data-seccion="ejes"]) .t1{font-family:'Archivo Variable','Archivo',system-ui,sans-serif;font-weight:800;letter-spacing:-.02em}
.app[data-camara="espana"] [data-seccion]:not([data-seccion="ejes"]) .nota{background:${ES.crema};border-left:4px solid ${ES.b}}
.notaPlegable summary{cursor:pointer;list-style:none;font-family:'DM Mono',ui-monospace,monospace;font-size:11px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;display:inline-flex;gap:8px}
.notaPlegable summary::-webkit-details-marker{display:none}
.notaPlegable summary::after{content:'+'}
.notaPlegable[open] summary::after{content:'−'}
.notaPlegable[open] summary{margin-bottom:8px}
.app[data-camara="espana"] .navb[data-on="1"]{color:${ES.a};border-top-color:${ES.a};border-bottom-color:${ES.a}}
`;

const C = {
  papel: '#F3F1E8', superficie: '#FFFFFF', pizarra: '#18211E',
  tinta: '#14161A', media: '#4A5057', tenue: '#7C8288', linea: '#E3DFD1',
  ...VOTO
};

const estilos = `
*{box-sizing:border-box}
html,body{margin:0;background:${C.papel};-webkit-font-smoothing:antialiased;overflow-x:hidden}
.e{font-family:'Archivo Variable','Archivo',system-ui,sans-serif}
.ed{font-family:'Newsreader Variable','Newsreader',Georgia,serif;letter-spacing:-0.012em;font-optical-sizing:auto}
.em{font-family:'DM Mono',ui-monospace,monospace;font-variant-numeric:tabular-nums}
button,input{font-family:inherit}
.app{max-width:1120px;margin:0 auto;padding:0 14px 96px}
@media(min-width:900px){.app{padding:0 28px 40px}}
.hero{background:${C.pizarra};border-radius:4px;padding:16px 14px 12px}
@media(min-width:900px){.hero{padding:26px 32px 18px}}
.cols{display:grid;grid-template-columns:minmax(0,1fr);gap:20px;margin-top:8px}
.cols>*{min-width:0}
@media(min-width:900px){.cols{grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:28px;align-items:start}}
.solo1{grid-column:1/-1;min-width:0}
.nav{position:fixed;left:0;right:0;bottom:0;z-index:60;background:rgba(239,239,233,.94);
backdrop-filter:blur(10px);border-top:1px solid ${C.linea};display:flex;
padding-bottom:env(safe-area-inset-bottom)}
body{padding-bottom:calc(58px + env(safe-area-inset-bottom))}
@media(min-width:900px){body{padding-bottom:0}}
.ficha{display:grid;grid-template-columns:1fr;gap:16px}
.ficha>aside{order:-1}
@media(min-width:900px){.ficha{grid-template-columns:minmax(0,1fr) 262px;gap:24px;align-items:start}
.ficha>aside{order:0;position:sticky;top:14px;max-height:calc(100vh - 28px);overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin}}
@media(min-width:900px){.nav{position:static;background:none;backdrop-filter:none;border-top:none;
border-bottom:none;margin-bottom:0;gap:2px}}
.navb{flex:1;padding:9px 2px 8px;background:none;border:none;cursor:pointer;
display:flex;flex-direction:column;align-items:center;gap:3px;font-size:9.5px;color:${C.tenue};
border-top:2px solid transparent;position:relative;min-width:0}
@media(min-width:900px){.navb{flex:none;flex-direction:row;gap:7px;font-size:13px;padding:9px 16px;
border-top:none;border-bottom:2px solid transparent;margin-bottom:-2px}}
.navb[data-on="1"]{color:${C.tinta};font-weight:600;border-top-color:${C.tinta}}
@media(min-width:900px){.navb[data-on="1"]{border-top-color:transparent;border-bottom-color:${C.tinta}}}
.navb .senal{position:absolute;top:6px;left:calc(50% + 9px);width:6px;height:6px;border-radius:6px;
background:#E0492E}
@media(min-width:900px){.navb .senal{position:static;margin-left:2px}}
.tarjeta{background:${C.superficie};border:1px solid ${C.linea};border-radius:3px;
box-shadow:0 1px 0 rgba(20,22,26,0.03)}
.fila{transition:background 140ms ease, transform 140ms ease}
@media(hover:hover){.fila:hover{background:#EDEBE0}}
.chip{padding:6px 12px;font-size:11px;font-weight:600;border-radius:0;cursor:pointer;
display:inline-flex;align-items:center;gap:5px;white-space:nowrap;background:transparent;
color:${C.media};border:1px solid ${C.linea};transition:background 140ms ease,color 140ms ease,border-color 140ms ease}
@media(hover:hover){.chip:hover{border-color:${C.tinta}}}
.chip[data-on="1"]{background:${C.tinta};color:${C.papel};border-color:${C.tinta}}
.navb{transition:color 140ms ease,border-color 140ms ease}
.hero .chip{color:#C9CDD2;border-color:#4A5057;background:transparent}
.hero .chip[data-on="1"]{background:#F2F3F0;color:#14161A;border-color:#F2F3F0}
.trabajo{display:grid;grid-template-columns:1fr;gap:18px;align-items:start}
@media(min-width:980px){.trabajo{grid-template-columns:minmax(360px,44%) 1fr;gap:22px}
.trabajo>.izq{position:sticky;top:14px}
.trabajo>.der{max-height:calc(100vh - 28px);overflow-y:auto;padding-right:4px}
.trabajo>.der::-webkit-scrollbar{width:6px}
.trabajo>.der::-webkit-scrollbar-thumb{background:#C9C9BE;border-radius:6px}}
.contents{display:contents}
.ejesGuia{display:grid;grid-template-columns:1fr;gap:12px}
@media(min-width:820px){.ejesGuia{grid-template-columns:1fr 1fr}}
.split{display:grid;grid-template-columns:minmax(0,1fr);gap:16px;margin-top:8px}
.split>*{min-width:0}
@media(min-width:960px){.split{grid-template-columns:minmax(380px,1.15fr) minmax(300px,.9fr);gap:18px;align-items:start}
.split>.izq{position:sticky;top:14px}}
.split.splitDiputados{grid-template-columns:minmax(0,1fr)}
@media(min-width:960px){.split.splitDiputados{grid-template-columns:minmax(0,1fr);gap:14px}
.split.splitDiputados>.izq{position:static;top:auto}
.split.splitDiputados .hemiSvg{max-height:240px;width:auto;margin:0 auto}}

.tiraChips{display:flex;gap:6px;overflow-x:auto;padding-bottom:6px;scrollbar-width:none;
-webkit-overflow-scrolling:touch}
.tiraChips::-webkit-scrollbar{display:none}
.tiraChips>*{flex:0 0 auto}
@media(min-width:701px){.tiraChips{flex-wrap:wrap;overflow-x:visible;padding-bottom:0}}

.rejillaDip .fila{display:grid;grid-template-columns:22px 30px minmax(0,1fr) auto;align-items:center;
gap:9px;width:100%;text-align:left;padding:9px 10px 9px 12px;cursor:pointer;border:none}
@media(min-width:960px){.rejillaDip .fila{grid-template-columns:26px 34px minmax(0,1fr) 150px 130px;gap:10px}}
.rejillaDip .celdaNombre{min-width:0}
.rejillaDip .dipNombre{display:block;font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rejillaDip .fila[data-top="1"] .dipNombre{font-weight:600}
.rejillaDip .dipMeta{display:block;font-size:10px;color:${C.tenue};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px}
.rejillaDip .celdaCirc{display:none;font-size:10.5px;color:${C.tenue};white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
@media(min-width:960px){.rejillaDip .celdaCirc{display:block}}
.rejillaDip .celdaDato{text-align:right;min-width:0}
.rejillaDip .fila[data-top="1"] .dato{font-size:clamp(19px,2.1vw,26px)}
.rejillaDip .datoUnidad{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
:root{
--s1:4px;--s2:8px;--s3:12px;--s4:20px;--s5:32px;--s6:52px;
--radio:3px;--radioG:5px;
--sombra:0 1px 2px rgba(20,22,26,.04);
--sombraAlta:0 2px 4px rgba(20,22,26,.06),0 8px 24px rgba(20,22,26,.05);
}
body{font-size:15px;line-height:1.55}
h1,h2,h3{margin:0;font-family:'Newsreader Variable','Newsreader',Georgia,serif;letter-spacing:-0.018em;line-height:1.15}
.display{font-size:clamp(24px,4.6vw,44px);font-weight:600;letter-spacing:-0.028em;line-height:1.08}
.t1{font-size:clamp(20px,2.6vw,27px);font-weight:600;line-height:1.2}
.t2{font-size:clamp(17px,1.9vw,20px);font-weight:600;line-height:1.28}
.cifra{font-family:'DM Mono',ui-monospace,monospace;font-variant-numeric:tabular-nums;
font-size:clamp(24px,3.4vw,34px);font-weight:500;letter-spacing:-0.02em;line-height:1}
.pie{font-size:12px;line-height:1.5}
.tarjetaAncla{background:#FFFFFF;border:1px solid #CFCFC4;border-radius:var(--radioG);
box-shadow:var(--sombraAlta)}
.sep{border:0;border-top:1px solid #E3DFD1;margin:var(--s4) 0}
button:focus-visible,a:focus-visible,input:focus-visible{outline:2px solid #3D7AB8;outline-offset:2px;border-radius:2px}
@media(prefers-reduced-motion:reduce){*{animation-duration:.01ms !important;transition-duration:.01ms !important}}

[data-seccion]{--acento:#1E4A3C;--acentoClaro:#2F7F63;--acentoTenue:#EAF0EC}
[data-seccion="inicio"]{--acento:#1E4A3C;--acentoClaro:#2F7F63;--acentoTenue:#E9F0EC}
[data-seccion="leyes"]{--acento:#7A5A12;--acentoClaro:#B58A22;--acentoTenue:#F4EFE0}
[data-seccion="diputados"]{--acento:#243F6B;--acentoClaro:#3C63A0;--acentoTenue:#E8ECF4}
[data-seccion="partidos"]{--acento:#6E2C3C;--acentoClaro:#A24A5F;--acentoTenue:#F4E9EC}
[data-seccion="ejes"]{--acento:#14524F;--acentoClaro:#1F8480;--acentoTenue:#E6F0EF}

.listaFilete{background:transparent;border:0;box-shadow:none}
.listaFilete .fila{border-top:1px solid var(--acentoTenue,#E3DFD1)}
.listaFilete .fila:first-child{border-top:1px solid var(--acentoTenue,#E3DFD1)}
.listaFilete .fila:last-child{border-bottom:1px solid var(--acentoTenue,#E3DFD1)}
.dato{font-family:'DM Mono',ui-monospace,monospace;font-variant-numeric:tabular-nums;
font-size:clamp(18px,2.1vw,26px);font-weight:500;letter-spacing:-0.03em;line-height:1;
color:var(--acento,#16181B)}
.datoUnidad{display:block;font-size:9px;letter-spacing:.08em;text-transform:uppercase;
color:#8E9299;margin-top:3px;font-weight:600}
.puesto{font-family:'DM Mono',ui-monospace,monospace;font-variant-numeric:tabular-nums;
font-size:10.5px;color:#A9AEB2;width:22px;flex-shrink:0;text-align:right}
.fila[data-top="1"] .dato{font-size:clamp(21px,2.6vw,32px)}
.avisoCargo{background:#F6E7B0;border-left:3px solid #C9A227;border-radius:0 var(--radio) var(--radio) 0;
padding:8px 12px;margin-bottom:var(--s2);font-size:11px;line-height:1.5;color:#3D3418}
@media(hover:none){.avisoCargo{font-size:12px}}
.nota{background:var(--acentoTenue,#F5F3EA);border:0;border-left:2px solid var(--acentoClaro,#B58A22);
border-radius:0 var(--radio) var(--radio) 0;padding:10px 13px;margin-bottom:var(--s3);
font-size:11.5px;line-height:1.55;color:#4A4F55}

.hallazgos{background:linear-gradient(135deg,#4A2117 0%,#6B3122 60%,#7C3A24 100%);
border-radius:var(--radioG);padding:var(--s3) var(--s3) var(--s4);
margin-top:var(--s4);margin-bottom:var(--s4);position:relative}
@media(min-width:701px){.hallazgos{padding:var(--s3) var(--s4) var(--s4)}}
.hallazgosCab{display:flex;align-items:center;gap:var(--s2);
padding-bottom:var(--s2);border-bottom:1px solid #8A4A31;margin-bottom:var(--s3);flex-wrap:wrap}
.hallazgos .rotulo{color:#E8C56A;letter-spacing:.12em}
.hallazgosNav{display:flex;align-items:center;gap:var(--s2);margin-left:auto}
.hallazgosNav button{width:26px;height:26px;border-radius:2px;cursor:pointer;line-height:1;font-size:15px;
background:transparent;color:#E3CDB8;border:1px solid #8A4A31;padding:0}
.hallazgosNav .contador{font-size:10.5px;color:#C9A98F;min-width:26px;text-align:center}
.hallazgoCuerpo{display:block;width:100%;text-align:left;background:none;border:none;padding:0;
cursor:pointer;color:inherit;min-height:104px;font:inherit;
user-select:text;-webkit-user-select:text}
@media(min-width:900px){.hallazgoCuerpo{min-height:76px}}
.hallazgoTitular{display:block;color:#F7F1E8;font-size:clamp(16px,2.1vw,22px);font-weight:600;
line-height:1.28;letter-spacing:-0.016em;animation:entra 380ms cubic-bezier(.2,.7,.3,1)}
.hallazgoDetalle{display:block;color:#E3CDB8;font-size:13.5px;line-height:1.6;margin-top:var(--s2);
max-width:none;overflow-wrap:anywhere}
.hallazgoBase{display:block;color:#C9A98F;font-size:10.5px;line-height:1.5;margin-top:var(--s2)}
@keyframes entra{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:none}}
.hallazgosPuntos{display:flex;gap:5px;margin-top:var(--s3);flex-wrap:wrap}
.hallazgosPuntos button{width:16px;height:3px;border-radius:3px;border:none;padding:0;cursor:pointer;
background:#3A4048;transition:background 220ms ease,width 220ms ease}
.hallazgosPuntos button[data-on="1"]{background:#E8C56A;width:26px}

.heroCols{display:grid;grid-template-columns:1fr;gap:12px}
.heroCols>*{min-width:0}
@media(min-width:760px){.heroCols.conPanel{grid-template-columns:128px 1fr;gap:12px;align-items:start}}
.panelGrupos{display:flex;gap:6px;overflow-x:auto;padding-bottom:6px;scrollbar-width:none;
-webkit-overflow-scrolling:touch}
.panelGrupos::-webkit-scrollbar{display:none}
.panelRot{display:none}
.grupoChip{flex:0 0 auto;display:inline-flex;align-items:center;gap:6px;padding:6px 10px;
border:1px solid #3A4048;border-radius:2px;background:transparent;color:#DDE1E5;font-size:11.5px;
cursor:pointer;white-space:nowrap;width:auto;font-family:inherit}
.grupoChip[data-on="1"]{background:#2B3037;border-color:#6C737B}
.grupoChip .grupoBarra{width:3px;height:14px;border-radius:3px;flex-shrink:0}
.grupoChip .grupoSiglas{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
@media(min-width:760px){
.panelGrupos{display:block;max-height:min(52vh,440px);overflow-y:auto;overflow-x:visible;
padding-right:4px;padding-bottom:0}
.panelGrupos::-webkit-scrollbar{display:block;width:5px}
.panelGrupos::-webkit-scrollbar-thumb{background:#4A5057;border-radius:5px}
.panelRot{display:block}
.grupoChip{display:grid;grid-template-columns:3px minmax(0,1fr) auto;width:100%;border:none;
padding:5px 4px;margin-bottom:2px;text-align:left}
.grupoChip.grupoTodos{grid-template-columns:minmax(0,1fr) auto}
.grupoChip[data-on="1"]{background:#2B3037}
.grupoChip .grupoBarra{height:16px}
}
.chips{display:flex;flex-wrap:wrap;gap:4px}
.rot{font-size:10px;color:${C.tenue};text-transform:uppercase;letter-spacing:.06em;font-weight:600;margin-bottom:8px}

.chipsCcaa{margin-top:14px;padding-top:12px;border-top:1px solid #3A4048}
.chipsCcaaTitulo{font-size:9.5px;color:#8E959C;text-transform:uppercase;letter-spacing:.07em;
margin-bottom:8px;background:none;border:0;padding:0;cursor:pointer;display:flex;align-items:center;gap:6px}
.chipsCcaaLista{display:flex;gap:5px;overflow-x:auto;padding-bottom:4px;scrollbar-width:none}
.chipsCcaaLista::-webkit-scrollbar{display:none}
@media(min-width:701px){.chipsCcaaLista{flex-wrap:wrap;overflow-x:visible}}
.chipsCcaaLista button{flex:0 0 auto;display:inline-flex;align-items:center;gap:5px;padding:6px 10px;
border-radius:2px;border:1px solid #3A4048;background:transparent;color:#C7CDD2;
font-family:'Archivo Variable','Archivo',system-ui,sans-serif;font-size:11px;cursor:pointer;
white-space:nowrap;transition:background 150ms ease,border-color 150ms ease,color 150ms ease}
.chipsCcaaLista button span{font-family:'DM Mono',ui-monospace,monospace;font-size:10px;color:#8E959C}
.chipsCcaaLista button[data-on="1"]{background:#E8C56A;border-color:#E8C56A;color:#15171A;font-weight:600}
.chipsCcaaLista button[data-on="1"] span{color:#5C4A14}

.masthead{display:flex;align-items:baseline;justify-content:space-between;gap:var(--s3);
flex-wrap:wrap;padding:var(--s4) 0 var(--s3)}
.cabecera{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:14px 0 0;flex-wrap:wrap}
.cabeceraTitulo{display:flex;align-items:center;gap:10px;background:none;border:none;padding:0;
cursor:pointer;color:${C.tinta}}
.cabeceraTitulo img{width:44px;height:44px;display:block;flex-shrink:0}
.camaraSel{display:inline-flex;border:1px solid ${C.tinta};border-radius:2px;overflow:hidden}
.camaraSel button{background:transparent;border:none;padding:6px 12px;font-size:11px;font-weight:600;
letter-spacing:.08em;text-transform:uppercase;color:${C.tinta};cursor:pointer;min-height:32px}
.camaraSel button[data-on="1"]{background:${C.tinta};color:${C.papel}}
.camaraSel button[data-on="1"][data-camara="madrid"]{background:#1B3A63;color:#F4F7FB}
.camaraSel button[data-on="1"][data-camara="andalucia"]{background:#007A33;color:#F6FBF7}
@media(hover:none){.camaraSel button{min-height:44px;padding:8px 14px}}
@media(min-width:701px){.cabeceraTitulo{gap:12px}.cabeceraTitulo img{width:64px;height:64px}}
.filaLey{display:block;width:100%;text-align:left;cursor:pointer;padding:12px;background:transparent;border:none}
.filaLeyTitular{font-size:15px;font-weight:600;line-height:1.3}
.filaLeyOficial{font-size:10.5px;color:${C.tenue};margin-top:4px;line-height:1.4;
display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.filaLeyAcciones{display:flex;gap:5px;flex-wrap:wrap;margin-top:6px}
.filaLeyAcciones span{font-size:11px;font-weight:600;padding:3px 8px;border-radius:2px;
background:#F1EFE4;color:#3A3F45;border:1px solid ${C.linea}}

@media(hover:none){
.chip{min-height:44px;font-size:12px;padding:8px 14px}
.grupoChip{min-height:44px;padding:9px 12px}
.chipsCcaaTitulo{min-height:44px;font-size:10.5px;display:flex;align-items:center;width:100%}
.chipsCcaaLista button{min-height:40px}
.rot{font-size:11px}
.filaLey{padding:14px 12px}
.filaLeyOficial{font-size:11px}
.hallazgosNav button{width:44px;height:44px;font-size:18px}
.hallazgosNav .contador{min-width:36px;font-size:11.5px}
.hallazgosPuntos{gap:2px;margin-top:var(--s2)}
.hallazgosPuntos button{width:28px;height:34px;background:none;display:flex;
align-items:center;justify-content:center}
.hallazgosPuntos button::before{content:'';display:block;width:16px;height:3px;border-radius:3px;
background:#3A4048;transition:width 220ms ease,background 220ms ease}
.hallazgosPuntos button[data-on="1"]{width:38px;background:none}
.hallazgosPuntos button[data-on="1"]::before{width:26px;background:#E8C56A}
.hallazgoBase{font-size:11.5px}
.rejillaDip .dipNombre{font-size:14px}
.rejillaDip .dipMeta{font-size:11px}
.mapaTabs>button{min-height:44px}
.panelGrupos button{min-height:44px}
}

@media(max-width:899px){
.nav{position:sticky;top:0;bottom:auto;border-top:none;
border-bottom:1px solid ${C.linea};background:rgba(243,241,232,.96);
margin:4px -14px 6px;padding:0 14px}
.navb{border-top:none;border-bottom:2px solid transparent;padding:11px 2px 10px}
.navb[data-on="1"]{border-top-color:transparent;border-bottom-color:${C.tinta}}
.navb .senal{top:5px}
body{padding-bottom:28px}
}
`;

const DIFERIDAS = ['siguiendo', 'partidos', 'ejes', 'metodo', 'datos', 'cargas'];

function EstadoCarga({ listo, fallo, vacio, cargando, onReintentar }) {
  if (fallo) {
    return (
      <div style={{ padding: 22, textAlign: 'center', fontSize: 12.5, color: C.media, lineHeight: 1.5 }}>
        No se han podido cargar ahora mismo.{' '}
        <button onClick={onReintentar} className="em" style={{
          background: 'none', border: `1px solid ${C.linea}`, borderRadius: 2, cursor: 'pointer',
          color: C.tinta, fontSize: 11.5, padding: '6px 10px', marginLeft: 4
        }}>Reintentar</button>
      </div>
    );
  }
  return (
    <div style={{ padding: 26, textAlign: 'center', fontSize: 12.5, color: C.tenue }}>
      {listo ? vacio : cargando}
    </div>
  );
}

function Cargando() {
  return (
    <div style={{ padding: 40, textAlign: 'center', color: C.tenue, fontSize: 13 }}>Cargando…</div>
  );
}

function IconoInicio({ acento }) {
  return (<>
    <path fillRule="evenodd" clipRule="evenodd"
      d="M1 12C6 5 18 5 23 12C18 19 6 19 1 12ZM3.8 12C7.6 7.4 16.4 7.4 20.2 12C16.4 16.6 7.6 16.6 3.8 12Z" />
    <circle cx="12" cy="12" r="3.2" fill={acento} />
  </>);
}

function IconoLeyes({ acento }) {
  return (<>
    <rect x="3" y="3.6" width="18" height="2.6" />
    <rect x="3" y="9" width="12.5" height="2.6" />
    <rect x="6.5" y="14.4" width="14.5" height="2.6" fill={acento} />
    <rect x="3" y="19.8" width="8.5" height="2.6" />
  </>);
}

function IconoDiputados({ acento }) {
  return (<>
    <circle cx="12" cy="6" r="4.3" fill={acento} />
    <path d="M3.6 22L6.6 12.6H17.8L20.6 22Z" />
  </>);
}

function IconoPartidos({ acento, papel }) {
  return (<>
    <circle cx="12" cy="12" r="10.5" />
    <path d="M12 12L12 1.5A10.5 10.5 0 0 1 21.1 17.2Z" fill={acento} />
    <path d="M12 12L2.9 17.25" stroke={papel} strokeWidth="1.4" fill="none" />
  </>);
}

function IconoEjes({ acento }) {
  return (<>
    <path d="M12 0.8L13.9 10.1L23.2 12L13.9 13.9L12 23.2L10.1 13.9L0.8 12L10.1 10.1Z" />
    <circle cx="17.6" cy="6.8" r="2.3" fill={acento} />
  </>);
}

function IconoCargas({ acento }) {
  return (<>
    <path d="M5 1.5H15L20 6.5V22.5H5Z" />
    <rect x="8" y="10" width="9" height="2.2" fill={acento} />
    <rect x="8" y="14.4" width="9" height="2.2" fill={acento} />
  </>);
}

function IconoSiguiendo({ acento }) {
  return (
    <>
      <rect x="3" y="4" width="18" height="4" fill={acento} />
      <rect x="3" y="10" width="12" height="4" fill="currentColor" />
      <rect x="3" y="16" width="7" height="4" fill="currentColor" />
    </>
  );
}

const ICONOS = {
  inicio: IconoInicio,
  siguiendo: IconoSiguiendo,
  leyes: IconoLeyes,
  diputados: IconoDiputados,
  partidos: IconoPartidos,
  ejes: IconoEjes,
  cargas: IconoCargas
};

function Icono({ tipo }) {
  const Figura = ICONOS[tipo] ?? IconoInicio;
  return (
    <svg width="21" height="21" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"
      style={{ flexShrink: 0 }}>
      <Figura acento="#E0492E" papel={C.papel} />
    </svg>
  );
}

const ORDENES = [
  ['nombre', 'Nombre', d => d.nombre_completo, false],
  ['ausencias', 'Más ausencias', d => Number(d.ausencias ?? 0), true],
  ['disidencias', 'Más veces contra su partido', d => Number(d.disidencias ?? 0), true],
  ['tribuna', 'Más minutos hablando', d => Number(d.minutos_tribuna ?? 0), true],
  ['intervenciones', 'Más intervenciones', d => Number(d.intervenciones ?? 0), true],
  ['abstenciones', 'Más abstenciones', d => Number(d.abstenciones ?? 0), true],
  ['telematicos', 'Más votos a distancia', d => Number(d.telematicos ?? 0), true],
  ['patrimonio', 'Mayor patrimonio (€)', d => {
    if (d.bienes_outlier) return -1;
    return Number(d.patrimonio_euros ?? d.bienes_total ?? -1);
  }, true],
  ['inmuebles', 'Más bienes propios', d => {
    const n = d.n_inmuebles_propios ?? d.n_casas ?? d.n_inmuebles;
    return n == null ? -1 : Number(n);
  }, true],
  ['inmuebles_todos', 'Más bienes vinculados', d => {
    const n = d.n_casas ?? d.n_inmuebles;
    return n == null ? -1 : Number(n);
  }, true],
  ['vehiculos', 'Más vehículos', d => {
    const n = d.n_vehiculos ?? ((d.n_coches ?? 0) + (d.n_motos ?? 0) + (d.n_embarcaciones ?? 0) + (d.n_aeronaves ?? 0));
    return (d.vehiculos_detalle || n > 0) ? Number(n) : -1;
  }, true],
];

function Chip({ on, onClick, color, children, titulo }) {
  return (
    <button className="chip" data-on={on ? '1' : '0'} onClick={onClick} title={titulo}>
      {color && <span style={{ width: 8, height: 8, borderRadius: 8, background: color, flexShrink: 0 }} />}
      {children}
    </button>
  );
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

function fechaCorta(f) {
  if (!f) return '';
  const d = new Date(`${f}T12:00:00`);
  if (Number.isNaN(d.getTime())) return String(f);
  const hoy = new Date();
  const dias = Math.round((hoy - d) / 86400000);
  if (dias === 0) return 'hoy';
  if (dias === 1) return 'ayer';
  if (dias < 7) return `hace ${dias} días`;
  return `${d.getDate()} ${MESES[d.getMonth()]}${d.getFullYear() !== hoy.getFullYear() ? ` ${d.getFullYear()}` : ''}`;
}

function metaDiputado(d) {
  const siglas = d.partido_siglas || null;
  const grupo = d.grupo || null;
  if (siglas && grupo && siglas !== grupo) return `${siglas} · ${grupo}`;
  return siglas || grupo || '—';
}

function Barra({ si, no, abs, alto = 5 }) {
  const t = si + no + abs || 1;
  return (
    <div style={{ display: 'flex', height: alto, borderRadius: alto, overflow: 'hidden', background: '#E4E4DC' }}>
      {[[si, C.si], [abs, C.abs], [no, C.no]].map(([v, col], i) =>
        v > 0 && <div key={i} style={{ width: `${(v / t) * 100}%`, background: col }} />)}
    </div>
  );
}

export default function App() {
  const estrecho = useTelefono();
  const [seccion, setSeccion] = useState('inicio');
  const [camara, setCamara] = useState(() => {
    try {
      if (window.location.hash === '#madrid') return 'madrid';
      if (window.location.hash === '#andalucia') return 'andalucia';
      const guardada = localStorage.getItem('camara');
      return guardada === 'madrid' || guardada === 'andalucia' ? guardada : 'espana';
    } catch {
      return 'espana';
    }
  });
  const elegirCamara = c => {
    setCamara(c);
    setSel(null);
    setVotacionSel(null);
    try { localStorage.setItem('camara', c); } catch {}
  };
  const [coherencia, setCoherencia] = useState([]);
  const [destacadas, setDestacadas] = useState([]);
  const [diputados, setDiputados] = useState([]);
  const [votaciones, setVotaciones] = useState([]);
  const [ejes, setEjes] = useState([]);
  const [cobertura, setCobertura] = useState(null);
  const [facetas, setFacetas] = useState({ materias: [], colectivos: [] });
  const [ccaa, setCcaa] = useState([]);
  const [error, setError] = useState(null);
  const [listo, setListo] = useState({});
  const [fallos, setFallos] = useState({});
  const [intento, setIntento] = useState(0);

  const [sel, setSel] = useState(null);
  const [votacionSel, setVotacionSel] = useState(null);
  const [votos, setVotos] = useState(null);
  const [busqueda, setBusqueda] = useState('');
  const [fPartido, setFPartido] = useState(null);
  const [fCcaa, setFCcaa] = useState(null);
  const [fMateria, setFMateria] = useState(null);
  const [fColectivo, setFColectivo] = useState(null);
  const [verMas, setVerMas] = useState(false);
  const [verCcaa, setVerCcaa] = useState(false);
  const [buscaFaceta, setBuscaFaceta] = useState('');
  const [orden, setOrden] = useState('nombre');
  const [lideres, setLideres] = useState([]);
  const [encimaEscano, setEncimaEscano] = useState(null);
  const [cargandoLista, setCargandoLista] = useState(false);
  const [siguiendo, setSiguiendo] = useState(0);

  const navClave = `${seccion}|${votacionSel?.clave_norma ?? votacionSel?.id ?? ''}|${sel?.mandato_id ?? ''}`;
  const volviendo = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (volviendo.current) { volviendo.current = false; return; }
    if (window.history.state?.clave === navClave) return;
    const estado = {
      lente: true,
      clave: navClave,
      seccion,
      ley: votacionSel?.clave_norma ?? votacionSel?.id ?? null,
      dip: sel?.mandato_id ?? null
    };
    if (window.history.state?.lente) window.history.pushState(estado, '');
    else window.history.replaceState(estado, '');
  }, [navClave]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const alVolver = e => {
      volviendo.current = true;
      const s = e.state;
      if (!s?.lente) {
        setSel(null);
        setVotacionSel(null);
        setSeccion('inicio');
        return;
      }
      if (!s.dip) setSel(null);
      if (!s.ley) setVotacionSel(null);
      setSeccion(s.seccion ?? 'inicio');
    };
    window.addEventListener('popstate', alVolver);
    return () => window.removeEventListener('popstate', alVolver);
  }, []);

  useEffect(() => {
    if (faltaConfig) {
      setError('Configuracion en .env:\n\n' + problemasConfig.map(p => '  - ' + p).join('\n'));
      return;
    }
    if (camara !== 'espana') return;
    let vivo = true;
    const cargar = (clave, leer, poner) => {
      Promise.resolve()
        .then(leer)
        .then(valor => {
          if (!vivo) return;
          poner(valor);
          setFallos(f => {
            if (!(clave in f)) return f;
            const resto = { ...f };
            delete resto[clave];
            return resto;
          });
        })
        .catch(e => {
          if (!vivo) return;
          console.error(`No se ha podido cargar ${clave}: ${e?.message ?? e}`);
          setFallos(f => ({ ...f, [clave]: String(e?.message ?? e) }));
        })
        .finally(() => { if (vivo) setListo(l => ({ ...l, [clave]: true })); });
    };
    cargar('diputados', traerDiputados, setDiputados);
    cargar('votaciones', () => traerVotaciones(200), setVotaciones);
    cargar('ejes', traerEjes, setEjes);
    cargar('cobertura', traerCobertura, setCobertura);
    cargar('facetas', traerFacetas, setFacetas);
    cargar('ccaa', traerCcaa, setCcaa);
    cargar('coherencia', traerCoherencia, setCoherencia);
    cargar('destacadas', () => traerDestacadas(4), setDestacadas);
    return () => { vivo = false; };
  }, [intento, camara]);

  const reintentar = clave => {
    setListo(l => ({ ...l, [clave]: false }));
    setIntento(i => i + 1);
  };

  useEffect(() => {
    const leer = () => { try { setSiguiendo(totalSeguimientos()); } catch { setSiguiendo(0); } };
    leer();
    window.addEventListener('focus', leer);
    return () => window.removeEventListener('focus', leer);
  }, [seccion]);

  useEffect(() => {
    if (!votacionSel) { setVotos(null); return; }
    let vivo = true;
    traerVotos(votacionSel.id).then(v => vivo && setVotos(v)).catch(() => vivo && setVotos(null));
    return () => { vivo = false; };
  }, [votacionSel]);

  const activos = useMemo(() => diputados.filter(d => d.activo), [diputados]);

  const partidos = useMemo(() => {
    const m = new Map();
    activos.forEach(d => {
      const k = d.partido_siglas || d.grupo;
      if (!k) return;
      const a = m.get(k) ?? { n: 0, color: d.color };
      a.n++; m.set(k, a);
    });
    return Array.from(m.entries()).sort((a, b) => b[1].n - a[1].n);
  }, [activos]);

  const enHemiciclo = useMemo(() => {
    let l = activos;
    if (fCcaa) l = l.filter(d => d.ccaa === fCcaa);
    return l;
  }, [activos, fCcaa]);

  const posicionPartidos = useMemo(() => {
    if (!votos) return [];
    const mapa = new Map(votos.map(v => [v.mandato_id, v.voto]));
    const g = new Map();
    diputados.forEach(d => {
      const voto = mapa.get(d.mandato_id);
      const k = d.partido_siglas || d.grupo;
      if (!voto || !k) return;
      const a = g.get(k) ?? { siglas: k, color: d.color, si: 0, no: 0, abstencion: 0, no_vota: 0 };
      a[voto] = (a[voto] ?? 0) + 1;
      g.set(k, a);
    });
    return Array.from(g.values()).map(a => {
      const orden = [['si', a.si], ['no', a.no], ['abstencion', a.abstencion]].sort((x, y) => y[1] - x[1]);
      return { ...a, voto: orden[0][0], n: orden[0][1], total: a.si + a.no + a.abstencion + a.no_vota };
    }).sort((a, b) => b.total - a.total);
  }, [diputados, votos]);

  const listaDip = useMemo(() => {
    let l = enHemiciclo;
    if (fPartido) l = l.filter(d => (d.partido_siglas || d.grupo) === fPartido);
    if (busqueda.trim()) {
      const q = busqueda.toLowerCase();
      l = l.filter(d => d.nombre_completo.toLowerCase().includes(q) || (d.circunscripcion ?? '').toLowerCase().includes(q));
    }
    if (orden === 'ausencias') l = l.filter(d => !tieneCargo(d));
    const cfg = ORDENES.find(o => o[0] === orden) ?? ORDENES[0];
    const [, , clave, desc] = cfg;
    return [...l].sort((a, b) => {
      const va = clave(a), vb = clave(b);
      if (typeof va === 'string') return va.localeCompare(vb, 'es');
      return desc ? vb - va : va - vb;
    });
  }, [enHemiciclo, fPartido, busqueda, orden]);

  const ausentesConCargo = useMemo(() => {
    if (orden !== 'ausencias') return [];
    let l = enHemiciclo.filter(d => tieneCargo(d) && Number(d.ausencias ?? 0) > 0);
    if (fPartido) l = l.filter(d => (d.partido_siglas || d.grupo) === fPartido);
    if (busqueda.trim()) {
      const q = busqueda.toLowerCase();
      l = l.filter(d => d.nombre_completo.toLowerCase().includes(q) || (d.circunscripcion ?? '').toLowerCase().includes(q));
    }
    return [...l].sort((a, b) => Number(b.ausencias ?? 0) - Number(a.ausencias ?? 0));
  }, [enHemiciclo, fPartido, busqueda, orden]);

  useEffect(() => {
    if (seccion !== 'diputados' || orden === 'nombre') { setLideres([]); return; }
    const mapa = { ausencias: 'ausencias', disidencias: 'disidencias', tribuna: 'tribuna',
      intervenciones: 'intervenciones', abstenciones: 'abstenciones', telematicos: 'telematicos',
    };
    if (!mapa[orden]) { setLideres([]); return; }
    traerLideres(mapa[orden]).then(setLideres).catch(() => setLideres([]));
  }, [seccion, orden]);

  async function recargar(c = {}) {
    setCargandoLista(true);
    try {
      setVotaciones(await traerVotaciones(200, {
        texto: c.texto !== undefined ? c.texto : busqueda,
        materia: c.materia !== undefined ? c.materia : fMateria,
        colectivo: c.colectivo !== undefined ? c.colectivo : fColectivo
      }));
    } finally { setCargandoLista(false); }
  }

  if (error) return <><style>{estilos}</style><div className="e app" style={{ paddingTop: 30 }}>
    <div className="ed" style={{ fontSize: 22, fontWeight: 800 }}>No se pudo cargar</div>
    <pre className="em" style={{ fontSize: 12, background: '#FBE9EC', padding: 12, borderRadius: 3, whiteSpace: 'pre-wrap', marginTop: 12 }}>{error}</pre>
  </div></>;

  const secciones = [['inicio', 'Inicio'], ['siguiendo', 'Siguiendo'], ['leyes', 'Leyes'], ['diputados', 'Diputados'], ['partidos', 'Partidos'], ['cargas', 'Trámites'], ['ejes', 'Mapa']];
  const heroUtil = seccion === 'diputados' || (seccion === 'leyes' && Boolean(votacionSel));
  const mostrarHemiciclo = estrecho
    ? heroUtil
    : (seccion === 'leyes' || seccion === 'diputados');
  const rejilla = seccion === 'leyes' || seccion === 'diputados';

  return (
    <>
      <style>{estilos}</style>
      <style>{ESTILO_ESPANA}</style>
      <div className="e app" data-camara={camara}>

        <div className="cabecera">
          <button onClick={() => { setSeccion('inicio'); setVotacionSel(null); }}
            aria-label="Ir al inicio" className="ed display cabeceraTitulo">
            <img src="/logo.svg" alt="" width="64" height="64"
              onError={e => { e.currentTarget.style.display = 'none'; }} />
            Lente Democrática
          </button>
          <div className="camaraSel em" role="group" aria-label="Elegir parlamento">
            <button data-on={camara === 'madrid' ? '1' : '0'} data-camara="madrid" aria-pressed={camara === 'madrid'}
              onClick={() => elegirCamara('madrid')}>Madrid</button>
            <button data-on={camara === 'andalucia' ? '1' : '0'} data-camara="andalucia" aria-pressed={camara === 'andalucia'}
              onClick={() => elegirCamara('andalucia')}>Andalucía</button>
            <button data-on={camara === 'espana' ? '1' : '0'} aria-pressed={camara === 'espana'}
              onClick={() => elegirCamara('espana')}>España</button>
          </div>
        </div>

        <Marca key={`marca-${seccion}`} quieta={seccion === 'inicio'} />

        {camara === 'madrid' ? (
          <Suspense fallback={<Cargando />}>
            <Madrid />
          </Suspense>
        ) : camara === 'andalucia' ? (
          <Suspense fallback={<Cargando />}>
            <Andalucia />
          </Suspense>
        ) : (<>
        <nav className="nav">
          {secciones.map(([k, t]) => (
            <button key={k} className="navb" data-on={seccion === k ? '1' : '0'}
              onClick={() => { setSeccion(k); setVotacionSel(null); setBusqueda(''); }}>
              <Icono tipo={k} />{t}
              {k === 'siguiendo' && siguiendo > 0 && <span className="senal" />}
            </button>
          ))}
        </nav>

        {CABECERAS[seccion] && !votacionSel && (
          <Marco key={`cab-${seccion}`} p={ES} estrecho={estrecho} formas sombra
            antetitulo={CABECERAS[seccion][0]} titulo={CABECERAS[seccion][1]} />
        )}

        <AnimatePresence mode="wait" initial={false}>
        <motion.div key={seccion} data-seccion={seccion}
          className={rejilla ? (seccion === 'diputados' ? 'split splitDiputados' : 'split') : 'cols'}
          initial={{ y: 18 }}
          animate={{ y: 0 }}
          exit={{ y: -10 }}
          transition={{ type: 'spring', stiffness: 300, damping: 26, mass: 0.7 }}
          style={{ position: 'relative' }}>

          {mostrarHemiciclo && (
            <div className="izq">
              <div className="hero">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
              <div className="em" style={{ fontSize: 10.5, color: '#A0A6AC', textTransform: 'uppercase', letterSpacing: '.07em' }}>
                {diputados.length ? `${enHemiciclo.length} escaños` : (fallos.diputados ? 'Escaños sin cargar' : 'Cargando escaños…')}{fCcaa ? ` · ${ccaa.find(c => c.slug === fCcaa)?.nombre}` : ''}
                <Explica termino="hemiciclo" titulo="El hemiciclo" tono="claro" />
              </div>
              {votacionSel && votos && <LeyendaVoto totales={{
                si: votacionSel.total_si, no: votacionSel.total_no,
                abstencion: votacionSel.total_abstencion, no_vota: votacionSel.total_no_vota
              }} />}
            </div>

            <div className="heroCols conPanel">
              <div>
                <div className="em panelRot" style={{ fontSize: 9.5, color: '#8E959C', textTransform: 'uppercase',
                  letterSpacing: '.07em', marginBottom: 9 }}>
                  {votacionSel && votos ? 'Cómo votó cada partido' : 'Filtrar por partido'}
                </div>
                <div className="panelGrupos">
                  <button className="grupoChip grupoTodos" data-on={!fPartido ? '1' : '0'}
                    onClick={() => setFPartido(null)}>
                    <span className="grupoSiglas">Todos</span>
                    <span className="em" style={{ fontSize: 11, color: '#8E959C' }}>{enHemiciclo.length}</span>
                  </button>
                  {(votacionSel && votos ? posicionPartidos : partidos.map(([siglas, { n, color }]) => ({
                    siglas, color, n, total: n, voto: null
                  }))).map(g => (
                    <button key={g.siglas} className="grupoChip" data-on={fPartido === g.siglas ? '1' : '0'}
                      onClick={() => setFPartido(fPartido === g.siglas ? null : g.siglas)}>
                      <span className="grupoBarra" style={{ background: g.color }} />
                      <span className="grupoSiglas">{g.siglas}</span>
                      {g.voto ? (
                        <span className="em" style={{ fontSize: 11, fontWeight: 500,
                          color: g.voto === 'si' ? '#5FBF92' : g.voto === 'no' ? '#E08278' : '#E0BB6A' }}>
                          {g.voto === 'si' ? '✓' : g.voto === 'no' ? '✕' : '−'}{g.n}
                        </span>
                      ) : (
                        <span className="em" style={{ fontSize: 11, color: '#8E959C' }}>{g.n}</span>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ minWidth: 0 }}>
                <Hemiciclo
                  diputados={enHemiciclo}
                  votos={votos}
                  resaltado={fPartido ? d => (d.partido_siglas || d.grupo) === fPartido : null}
                  seleccionado={sel?.mandato_id}
                  onSeleccionar={setSel}
                  encimaExterno={encimaEscano}
                  onEncima={setEncimaEscano}
                />
                {votacionSel && (
                  <div style={{ marginTop: 10, color: '#DDE1E5', fontSize: 13, lineHeight: 1.45 }}>
                    {titularDeNorma(votacionSel, 120)}
                  </div>
                )}
              </div>
            </div>
            {ccaa.length > 0 && (
              <div className="chipsCcaa">
                <button className="em chipsCcaaTitulo" onClick={() => setVerCcaa(v => !v)}>
                  Filtrar por comunidad autónoma
                  <span style={{ color: '#E8C56A' }}>{verCcaa || !estrecho ? '−' : '+'}</span>
                </button>
                {(verCcaa || !estrecho) && (
                  <div className="chipsCcaaLista">
                    <button onClick={() => setFCcaa(null)} data-on={!fCcaa ? '1' : '0'}>
                      Toda España <span>{activos.length}</span>
                    </button>
                    {ccaa.map(c => (
                      <button key={c.slug} data-on={fCcaa === c.slug ? '1' : '0'}
                        onClick={() => setFCcaa(fCcaa === c.slug ? null : c.slug)}>
                        {c.nombre} <span>{c.diputados}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

              </div>
            </div>
          )}

          <div className={rejilla ? 'der' : 'contents'} style={rejilla ? { minWidth: 0 } : undefined}>
          {seccion === 'leyes' && !votacionSel && (
            <>
              <div>
                <div className="rot">Leyes que te afectan<Explica termino="filtroColectivo" titulo="Leyes que te afectan" /></div>
                <div className="tiraChips">
                  {facetas.colectivos.filter(c => c.destacado).map(c => (
                    <Chip key={c.slug} on={fColectivo === c.slug} titulo={c.descripcion}
                      onClick={() => { const n = fColectivo === c.slug ? null : c.slug; setFColectivo(n); recargar({ colectivo: n }); }}>
                      {c.nombre} <span className="em" style={{ fontSize: 10, opacity: .7 }}>{c.votaciones}</span>
                    </Chip>
                  ))}
                  <Chip on={verMas} onClick={() => setVerMas(!verMas)}>{verMas ? 'cerrar' : 'más filtros'}</Chip>
                </div>

                {verMas && (
                  <div className="tarjeta" style={{ marginTop: 8, padding: 11 }}>
                    <input value={buscaFaceta} onChange={e => setBuscaFaceta(e.target.value)}
                      placeholder="Buscar colectivo o materia…" autoFocus
                      style={{ width: '100%', padding: '9px 10px', fontSize: 16, border: `1px solid ${C.linea}`, borderRadius: 2, marginBottom: 9 }} />
                    <div className="chips" style={{ maxHeight: 300, overflowY: 'auto' }}>
                      {facetas.colectivos.filter(c => !c.destacado)
                        .filter(c => !buscaFaceta.trim() || (c.nombre + (c.descripcion ?? '')).toLowerCase().includes(buscaFaceta.toLowerCase()))
                        .map(c => (
                          <Chip key={c.slug} on={fColectivo === c.slug} titulo={c.descripcion}
                            onClick={() => { const n = fColectivo === c.slug ? null : c.slug; setFColectivo(n); setVerMas(false); recargar({ colectivo: n }); }}>
                            {c.nombre} <span className="em" style={{ fontSize: 10, opacity: .7 }}>{c.votaciones}</span>
                          </Chip>
                        ))}
                      {facetas.materias
                        .filter(m => !buscaFaceta.trim() || (m.nombre + (m.descripcion ?? '')).toLowerCase().includes(buscaFaceta.toLowerCase()))
                        .map(m => (
                          <Chip key={m.slug} on={fMateria === m.slug} color={m.color} titulo={m.descripcion}
                            onClick={() => { const n = fMateria === m.slug ? null : m.slug; setFMateria(n); setVerMas(false); recargar({ materia: n }); }}>
                            {m.nombre} <span className="em" style={{ fontSize: 10, opacity: .7 }}>{m.votaciones}</span>
                          </Chip>
                        ))}
                    </div>
                  </div>
                )}

                <input value={busqueda} onChange={e => setBusqueda(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && recargar({ texto: busqueda })}
                  placeholder="Buscar ley y pulsar Enter"
                  style={{ width: '100%', padding: '11px 12px', fontSize: 16, margin: '12px 0',
                    border: `1px solid ${C.linea}`, borderRadius: 2, background: C.superficie }} />

                {(fMateria || fColectivo) && (
                  <button onClick={() => { setFMateria(null); setFColectivo(null); recargar({ materia: null, colectivo: null }); }}
                    className="em" style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.media, fontSize: 11, padding: '0 0 10px' }}>
                    × quitar filtros
                  </button>
                )}
              </div>

              <div className="tarjeta" style={{ opacity: cargandoLista ? .5 : 1 }}>
                {votaciones.length === 0 && (
                  <EstadoCarga listo={listo.votaciones} fallo={fallos.votaciones}
                    vacio="Ninguna votación con esos filtros." cargando="Cargando las votaciones…"
                    onReintentar={() => reintentar('votaciones')} />
                )}
                {votaciones.map((v, i) => {
                  const titular = titularDeNorma(v, 96);
                  const oficial = tituloCorto(v, 170);
                  const vehiculo = vehiculoNorma(v);
                  const resultado = v.resultado_final ?? v.resultado_ultima ?? v.resultado ?? null;
                  return (
                  <button key={v.clave_norma ?? v.id} className="fila filaLey"
                    onClick={async () => {
                      const id = v.votacion_principal ?? v.id;
                      const completa = (await traerVotaciones(1, { id }))[0];
                      if (completa) setVotacionSel({ ...completa, clave_norma: v.clave_norma, votaciones_norma: v.votaciones });
                    }}
                    style={{ borderTop: i ? `1px solid ${C.linea}` : 'none' }}>
                    <div className="em" style={{ fontSize: 10, color: C.tenue, marginBottom: 5, display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                      {v.materia_nombre && (
                        <span style={{
                          background: v.materia_color || C.media, color: '#fff', padding: '2px 8px',
                          borderRadius: 2, fontWeight: 700, letterSpacing: '.04em', textTransform: 'uppercase', fontSize: 10
                        }}>{v.materia_nombre}</span>
                      )}
                      <span>{fechaCorta(v.fecha)}</span>
                      {vehiculo && !vehiculo.fuerzaDeLey && (
                        <span style={{ color: '#8A6D1F' }}>{vehiculo.nombre} · sin fuerza de ley</span>
                      )}
                      {v.votaciones > 1 && (
                        <span style={{ color: C.media }}>
                          {v.votaciones} vot.{v.tramites > 0 ? ` · ${v.tramites} enm.` : ''}
                        </span>
                      )}
                    </div>
                    <div className="ed filaLeyTitular">{titular}</div>
                    {Array.isArray(v.acciones) && v.acciones.length > 0 && (
                      <div className="filaLeyAcciones">
                        {v.acciones.slice(0, 3).map(a => <span key={a}>{a}</span>)}
                      </div>
                    )}
                    {oficial && oficial !== titular && (
                      <div className="em filaLeyOficial">{oficial}</div>
                    )}
                    <div style={{ marginTop: 8 }}>
                      <Barra si={v.total_si} no={v.total_no} abs={v.total_abstencion} alto={5} />
                    </div>
                    <div className="em" style={{ fontSize: 10, color: C.tenue, marginTop: 4, display: 'flex', gap: 10 }}>
                      <span style={{ color: C.si }}>Sí {v.total_si}</span>
                      <span style={{ color: C.no }}>No {v.total_no}</span>
                      {v.resultado_fiable === false && v.votaciones > 1 ? (
                        <span style={{ marginLeft: 'auto', color: C.tenue }}>
                          última: <span style={{ color: v.resultado_ultima === 'aprobada' ? C.si : C.no }}>
                            {v.resultado_ultima}
                          </span>
                        </span>
                      ) : (
                        <span style={{ marginLeft: 'auto', fontWeight: 500,
                          color: resultado === 'aprobada' ? C.si : resultado ? C.no : C.tenue }}>
                          {resultado ?? 'sin resultado'}
                        </span>
                      )}
                    </div>
                  </button>
                  );
                })}
              </div>
            </>
          )}

          {seccion === 'leyes' && votacionSel && (
            <Suspense fallback={<Cargando />}>
              <DetalleLey votacion={votacionSel} onVolver={() => setVotacionSel(null)} />
              <Detalle votacion={votacionSel} diputados={diputados} votos={votos} onDiputado={setSel}
                onNorma={async n => {
                  const v = (await traerVotaciones(1, { id: n.votacion_principal }))[0];
                  if (v) setVotacionSel({ ...v, clave_norma: n.clave_norma, votaciones_norma: 1 });
                }} />
            </Suspense>
          )}

          {seccion === 'diputados' && (
            <div className="solo1">
              <input value={busqueda} onChange={e => setBusqueda(e.target.value)}
                placeholder="Nombre o circunscripción"
                style={{
                  width: '100%', padding: '12px 14px', fontSize: 16, marginBottom: 12,
                  border: `1px solid ${C.linea}`, borderRadius: 3, background: C.superficie,
                  boxShadow: 'inset 0 1px 0 rgba(20,22,26,0.02)', outline: 'none'
                }} />

              <div className="rot">Ordenar por</div>
              <div className="tiraChips" style={{ marginBottom: 12 }}>
                {ORDENES.map(([k, t]) => (
                  <Chip key={k} on={orden === k} onClick={() => setOrden(k)}>{t}</Chip>
                ))}
              </div>

              {orden === 'patrimonio' && (
                <details className="nota notaPlegable">
                  <summary>Cómo se calcula el dinero declarado</summary>
                  Dinero declarado aproximado: depósitos + valores + planes − deuda.
                  No incluye el valor de inmuebles (el PDF no lo trae).
                  Cifras &gt;10 M o depósitos &gt;5 M se marcan para revisión (errores de coma/punto).
                  Ahora: {diputados.filter(d => d.patrimonio_euros != null || d.bienes_total != null).length} con cifra
                  {diputados.filter(d => d.bienes_outlier).length
                    ? ` · ${diputados.filter(d => d.bienes_outlier).length} en revisión`
                    : ''}. Ninguna la ha comprobado una persona.
                </details>
              )}

              {(orden === 'inmuebles' || orden === 'inmuebles_todos') && (
                <details className="nota notaPlegable">
                  <summary>Cómo se cuentan los inmuebles</summary>
                  Bienes inmuebles declarados, contados por unidades y no por filas: «2 VIVIENDAS» = 2,
                  «13 FINCAS RÚSTICAS» = 13, «vivienda, plaza de garaje y trastero» = 3. Incluye viviendas,
                  parcelas y fincas, locales y naves, garajes y trasteros. Cada diputado lleva debajo su
                  desglose por tipo.
                  {orden === 'inmuebles'
                    ? ' Este orden cuenta solo los inmuebles en pleno dominio, nuda propiedad, usufructo, gananciales o comunidad de bienes.'
                    : ' Este orden suma los propios y los que figuran a nombre de una sociedad no cotizada del diputado, que se declaran por unidades aunque la cuota sea parcial. Abre la ficha para ver el desglose y el porcentaje.'}
                  {' '}Ahora: {diputados.filter(d => (d.n_casas ?? d.n_inmuebles) != null).length} con dato,
                  {' '}{diputados.filter(d => d.n_inmuebles_propios != null).length} con desglose.
                </details>
              )}

              {orden === 'vehiculos' && (
                <details className="nota notaPlegable">
                  <summary>Qué vehículos se cuentan</summary>
                  Coches, motos, embarcaciones y aeronaves del PDF. Abre la ficha para ver el detalle
                  (p. ej. «Jeep Commander», «BMW R80RT»).
                  {' '}Ahora: {diputados.filter(d => (d.n_vehiculos ?? 0) > 0 || d.vehiculos_detalle).length} con vehículos.
                </details>
              )}

              {orden === 'ausencias' && ausentesConCargo.length > 0 && (
                <div className="avisoCargo">
                  {ausentesConCargo.map(d => (
                    <span key={d.mandato_id} style={{ display: 'block' }}>{avisoAusencia(d)}</span>
                  ))}
                  <span style={{ display: 'block', marginTop: 4, opacity: 0.8 }}>
                    Tienen cargo en el Gobierno o en la Mesa del Congreso y no entran en el ranking.
                  </span>
                </div>
              )}

              {orden === 'ausencias' && (
                <div className="nota">
                  Una ausencia es una votación en la que el diputado no emitió voto. El voto a distancia
                  cuenta como emitido.
                </div>
              )}

              {lideres.length > 0 && (
                <div className="tarjeta" style={{ padding: 14, marginBottom: 12 }}>
                  <div className="rot" style={{ marginBottom: 10 }}>
                    Quien más {ORDENES.find(o => o[0] === orden)?.[1].replace('Más ', '').toLowerCase()} en cada partido
                  </div>
                  <div style={{ display: 'grid', gap: 7, gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))' }}>
                    {lideres.map(l => (
                      <div key={l.partido} style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                        <span style={{ width: 3, height: 26, background: l.color || '#8E9299', borderRadius: 3, flexShrink: 0 }} />
                        <span style={{ flex: 1, minWidth: 0 }}>
                          <span style={{ display: 'block', fontSize: 12, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {l.nombre_completo}
                          </span>
                          <span className="em" style={{ display: 'block', fontSize: 9.5, color: C.tenue }}>{l.partido_siglas}</span>
                        </span>
                        <span className="em" style={{ fontSize: 13, flexShrink: 0 }}>{l.valor}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {diputados.length === 0 ? (
                <EstadoCarga listo={listo.diputados} fallo={fallos.diputados}
                  vacio="No hay diputados cargados." cargando="Cargando los diputados…"
                  onReintentar={() => reintentar('diputados')} />
              ) : (
                <div className="em" style={{ fontSize: 11, color: C.tenue, marginBottom: 8 }}>
                  {listaDip.length} diputados
                </div>
              )}
              <div className="listaFilete rejillaDip">
                {listaDip.slice(0, 200).map((d, i) => {
                  const cfg = ORDENES.find(o => o[0] === orden) ?? ORDENES[0];
                  const fmtEuro = v => {
                    if (v == null || v === '—' || Number.isNaN(Number(v))) return '—';
                    const n = Number(v);
                    if (Math.abs(n) >= 1000000) return (n / 1000000).toFixed(1) + ' M';
                    if (Math.abs(n) >= 1000) return Math.round(n / 1000) + ' mil';
                    return String(Math.round(n));
                  };
                  const casas = d.n_casas ?? d.n_inmuebles;
                  const nVeh = d.n_vehiculos ?? ((d.n_coches ?? 0) + (d.n_motos ?? 0) + (d.n_embarcaciones ?? 0) + (d.n_aeronaves ?? 0));
                  const etiquetas = {
                    ausencias: ['aus.', d.ausencias],
                    disidencias: ['contra', d.disidencias],
                    tribuna: ['min', d.minutos_tribuna],
                    intervenciones: ['int.', d.intervenciones],
                    abstenciones: ['abs.', d.abstenciones],
                    telematicos: ['tel.', d.telematicos],
                    patrimonio: ['€', fmtEuro(d.patrimonio_euros ?? d.bienes_total)],
                    inmuebles: ['bienes', d.n_inmuebles_propios ?? casas ?? '—'],
                    inmuebles_todos: ['bienes', casas ?? '—'],
                    vehiculos: ['veh.', nVeh || '—'],
                  };
                  const par = etiquetas[cfg[0]] ?? null;
                  let sub = par ? par[0] : null;
                  const val = par ? par[1] : null;
                  if (cfg[0] === 'inmuebles' && casas != null) sub = 'inmuebles';
                  if (cfg[0] === 'vehiculos') {
                    const partes = [];
                    if (d.n_coches) partes.push(`${d.n_coches} coche${d.n_coches === 1 ? '' : 's'}`);
                    if (d.n_motos) partes.push(`${d.n_motos} moto${d.n_motos === 1 ? '' : 's'}`);
                    if (d.n_embarcaciones) partes.push(`${d.n_embarcaciones} emb.`);
                    if (d.n_aeronaves) partes.push(`${d.n_aeronaves} aer.`);
                    sub = partes.length ? partes.join(' · ') : 'vehículos';
                  }
                  if (cfg[0] === 'patrimonio' && casas != null) sub = `${casas} inm.`;

                  const trozos = desgloseBienes(d).map(x => x.texto);
                  const patrimonial = cfg[0] === 'inmuebles' || cfg[0] === 'inmuebles_todos' || cfg[0] === 'patrimonio';
                  const linea2 = patrimonial && trozos.length
                    ? trozos.join(' · ')
                    : `${metaDiputado(d)} · ${d.circunscripcion ?? '—'}`;

                  return (
                    <motion.button key={d.mandato_id} className="fila" data-top={par && i < 3 ? '1' : '0'}
                      onClick={() => setSel(d)}
                      layout={i < 24 ? 'position' : false}
                      transition={{ type: 'spring', stiffness: 260, damping: 30 }}
                      onMouseEnter={() => setEncimaEscano(d.mandato_id)}
                      onMouseLeave={() => setEncimaEscano(null)}
                      style={{
                        background: encimaEscano === d.mandato_id ? 'var(--acentoTenue)' : 'transparent',
                        boxShadow: `inset 3px 0 0 ${d.color || '#8E9299'}`
                      }}>
                      <span className="puesto">{par ? i + 1 : ''}</span>
                      <AvatarPartido
                        foto={d.foto_url}
                        color={d.color}
                        siglas={d.partido_siglas || d.grupo}
                        nombre={d.nombre_completo}
                        w={28}
                        h={35}
                      />
                      <span className="celdaNombre">
                        <span className="dipNombre">{d.nombre_completo}</span>
                        <span className="em dipMeta">{linea2}</span>
                      </span>
                      <span className="em celdaCirc">{d.circunscripcion ?? '—'}</span>
                      <span className="celdaDato">
                        {par ? (
                          <>
                            <span className="dato">{val ?? 0}</span>
                            <span className="datoUnidad">{sub}</span>
                          </>
                        ) : (
                          <span className="em" style={{ fontSize: 11, color: C.tenue }}>ver ficha →</span>
                        )}
                      </span>
                    </motion.button>
                  );
                })}

              </div>
            </div>
          )}

          {seccion === 'inicio' && (
            <div className="solo1">
              <Inicio cobertura={cobertura} colectivos={facetas.colectivos} facetas={facetas}
                onIr={setSeccion}
                onVotacion={async n => {
                  const id = n?.votacion_principal ?? n?.id ?? n;
                  const v = (await traerVotaciones(1, { id }))[0];
                  if (v) {
                    setVotacionSel({ ...v, clave_norma: n?.clave_norma, votaciones_norma: n?.votaciones });
                    setSeccion('leyes');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }
                }} />
            </div>
          )}

          {DIFERIDAS.includes(seccion) && (
            <div className="solo1">
              <Suspense fallback={<Cargando />}>
                {seccion === 'siguiendo' && <FeedPersonal />}
                {seccion === 'partidos' && <Partidos />}
                {seccion === 'ejes' && <Mapa />}
                {seccion === 'cargas' && <Cargas />}
                {seccion === 'metodo' && <Metodologia cobertura={cobertura} />}
                {seccion === 'datos' && <Descargas />}
              </Suspense>
            </div>
          )}
          </div>
        </motion.div>
        </AnimatePresence>
        </>)}

        <div style={{ marginTop: 26, paddingTop: 12, borderTop: `1px solid ${C.linea}`, fontSize: 12, color: C.tenue, lineHeight: 1.9 }}>
          {camara === 'madrid'
            ? 'Fuente: Asamblea de Madrid, fichas de diputados y declaraciones de bienes publicadas.'
            : camara === 'andalucia'
              ? 'Fuente: Parlamento de Andalucía (fichas, registro de votaciones del Pleno y Boletín Oficial) y BOJA.'
              : seccion === 'cargas'
                ? 'Fuente: memorias del análisis de impacto normativo del Portal de Transparencia del Gobierno de España y BOE.'
                : 'Fuente: Congreso de los Diputados, datos abiertos. Ley 37/2007.'}{' '}
          Aplicación independiente, sin vínculo con ninguna institución.{' '}
          {camara === 'espana' && (<>
            <button onClick={() => { setSeccion('metodo'); setVotacionSel(null); }} style={{
              background: 'none', border: 'none', padding: '6px 2px', cursor: 'pointer',
              color: C.tinta, fontSize: 12, textDecoration: 'underline', fontFamily: 'inherit'
            }}>Cómo se hace esto</button>
            {' · '}
            <button onClick={() => { setSeccion('datos'); setVotacionSel(null); }} style={{
              background: 'none', border: 'none', padding: '6px 2px', cursor: 'pointer',
              color: C.tinta, fontSize: 12, textDecoration: 'underline', fontFamily: 'inherit'
            }}>Descargar los datos</button>
          </>)}
        </div>
      </div>

      {sel && (
        <Suspense fallback={null}>
          <FichaDiputado d={sel} onCerrar={() => setSel(null)}
            onVotacion={async id => {
              const v = votaciones.find(x => x.id === id) ?? (await traerVotaciones(1, { id }))[0];
              if (v) { setVotacionSel(v); setSel(null); setSeccion('leyes'); }
            }} />
        </Suspense>
      )}
    </>
  );
}