import { db } from '../src/lib/supabase';
import { traerTodo } from '../src/lib/paginar';
import { textoDocx, esDocx } from '../src/lib/docx';
import { extractText, getDocumentProxy } from 'unpdf';

const avisoOriginal = console.warn;
console.warn = (...args: any[]) => {
  if (/glyf|undefined function|TT:|Required .* table|invalid function id/i.test(String(args[0] ?? ''))) return;
  avisoOriginal(...args);
};

const MODELO = process.env.MODELO_CARGAS ?? 'gemini-3.1-flash-lite';
process.env.MODELO_IA = MODELO;
process.env.MAX_TOKENS_IA ??= '8192';
const { preguntar, procesarLote, modeloActivo } = await import('../src/lib/gemini');

const VERSION = 'cargas-v2-2026-12';
const DESDE = process.env.DESDE ?? '2023-01-01';
const PORTAL = 'https://transparencia.gob.es';
const CATALOGO = process.argv.includes('--catalogo');
const INFORME = process.argv.includes('--informe');
const VERIFICAR = process.argv.includes('--verificar');
const LIMITE = Number(process.argv.find(a => a.startsWith('--limite='))?.split('=')[1] ?? 0);
const MAX_VENTANA = 30000;

const ESQUEMA = {
  type: 'object',
  properties: {
    impacto: { type: 'string', enum: ['reduce', 'incorpora', 'reduce_e_incorpora', 'no_afecta', 'no_consta'] },
    cifra_ficha: { type: 'number', nullable: true },
    sentido_ficha: { type: 'string', enum: ['reduccion', 'incremento', 'no_consta'] },
    coste_nuevo_declarado: { type: 'number', nullable: true },
    ahorro_declarado: { type: 'number', nullable: true },
    cargas: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          descripcion: { type: 'string' },
          articulo: { type: 'string' },
          sentido: { type: 'string', enum: ['nueva', 'ahorro'] },
          afecta_a: { type: 'string', enum: ['ciudadanos', 'empresas', 'administraciones', 'mixto', 'no_consta'] },
          tipo_tabla: { type: 'integer', nullable: true },
          periodicidad: { type: 'string', enum: ['anual', 'una_vez', 'no_consta'] },
          coste_unitario: { type: 'number', nullable: true },
          frecuencia: { type: 'number', nullable: true },
          poblacion: { type: 'number', nullable: true },
          total_anual: { type: 'number', nullable: true }
        },
        required: ['descripcion', 'sentido', 'afecta_a', 'periodicidad']
      }
    },
    sin_cuantificar: { type: 'string' },
    cita: { type: 'string' }
  },
  required: ['impacto', 'sentido_ficha', 'cargas', 'sin_cuantificar', 'cita']
};

function prompt(titulo: string, extracto: string): string {
  return `Lees la Memoria del Análisis de Impacto Normativo (MAIN) de una norma española y anotas lo que la propia memoria declara sobre CARGAS ADMINISTRATIVAS: trámites, solicitudes, comunicaciones, registros, informes o documentos que la norma obliga a presentar o conservar.

NORMA: ${titulo}

FRAGMENTOS DE LA MEMORIA (los que mencionan cargas, cuantificaciones o ahorros):
---
${extracto}
---

Devuelve:
- impacto: lo que la memoria declara. "reduce", "incorpora", "reduce_e_incorpora", "no_afecta" o "no_consta".
  La ficha de resumen suele listar las tres opciones y la marca de la casilla se pierde al leer el documento: si solo aparecen las opciones sin una marca clara ni texto que lo diga, no deduzcas nada de la ficha y decide por el texto del apartado de cargas. Si no hay forma de saberlo, "no_consta".
- cifra_ficha y sentido_ficha: la cuantificación que da el resumen o la conclusión de la memoria (la «cuantificación estimada»), que a menudo es un saldo neto, y si es una reducción o un incremento de cargas. null y "no_consta" si no la da.
- coste_nuevo_declarado: suma de las cargas NUEVAS que la memoria cifra, en euros, sin restar ahorros. null si no la da.
- ahorro_declarado: suma de las cargas ELIMINADAS o reducidas que la memoria cifra, en euros, sin restar las nuevas. null si no la da.
  No pongas un saldo neto en ninguno de estos dos campos: el saldo va en cifra_ficha.
- cargas: cada carga que la memoria identifica, con los números que la propia memoria da. null en cada número que la memoria no dé. No calcules ni completes números que no estén escritos.
  tipo_tabla: muchas memorias incluyen en sus tablas el número del tipo de carga de la tabla oficial del método simplificado (1 solicitud presencial, 2 solicitud electrónica, 4 y 7 documentos, 8 aportación de datos, 10 informe y memoria, 11 conservar documentos, 12 y 13 registro, 14 y 15 libros, 16 auditoría, 17 información a terceros, 18 documento público, 19 comunicar o publicar). Ese número va aquí y NUNCA es un coste ni una frecuencia.
  coste_unitario: euros por cada vez. frecuencia: veces al año (0.5 si es cada dos años). poblacion: número de afectados. total_anual: el importe que la memoria da para esa carga.
  periodicidad: "anual" si se repite cada año o con una frecuencia periódica, "una_vez" si se hace una sola vez (adaptación inicial, inscripción del parque existente, un plan que se elabora una vez), "no_consta" si no se sabe.
  afecta_a: a quién se impone según la memoria: ciudadanos, empresas, administraciones, mixto o no_consta.
- sin_cuantificar: obligaciones o cargas que la memoria menciona pero no cifra, en una o dos frases. Cadena vacía si no hay.
- cita: la frase literal de la memoria que mejor apoya el impacto, recortada a 300 caracteres.

Reglas: solo lo que dice la memoria; no valores si la carga está justificada; no inventes cifras; español de España.`;
}

class Sesion {
  private cookies = new Map<string, string>();
  private guardar(res: Response) {
    for (const c of (res.headers as any).getSetCookie?.() ?? []) {
      const [par] = String(c).split(';');
      const i = par.indexOf('=');
      if (i > 0) this.cookies.set(par.slice(0, i).trim(), par.slice(i + 1).trim());
    }
  }
  private cabecera() {
    return [...this.cookies.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
  }
  async get(url: string): Promise<string> {
    const res = await fetch(url, { headers: { cookie: this.cabecera() }, signal: AbortSignal.timeout(90000) });
    this.guardar(res);
    return res.text();
  }
  async post(url: string, datos: Record<string, string>): Promise<string> {
    const res = await fetch(url, {
      method: 'POST',
      headers: { cookie: this.cabecera(), 'content-type': 'application/x-www-form-urlencoded', referer: `${PORTAL}/servicios-buscador/buscar.htm` },
      body: new URLSearchParams(datos).toString(),
      signal: AbortSignal.timeout(90000)
    });
    this.guardar(res);
    return res.text();
  }
}

function limpiar(t: string) {
  return t.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
}

function fechaIso(d: string) {
  const [dd, mm, aa] = d.split('/');
  return `${aa}-${mm}-${dd}`;
}

async function catalogar() {
  const sesion = new Sesion();
  const filas: any[] = [];
  for (let pag = 1; pag < 400; pag++) {
    const s = await sesion.get(`${PORTAL}/servicios-buscador/buscar.htm?pag=${pag}&categoria=vigente&categoriasPadre=normativa&historico=false&lang=es&orderBy=fPublicacion&or=DESC`);
    const bloques = s.split('<tr>').slice(1);
    let vistas = 0, antiguas = 0;
    for (const b of bloques) {
      const m = b.match(/onClickPostContenido\("normavigente","([^"]+)","es","([^"]+)"\); return false;' href="javascript:void\(0\);">([\s\S]*?)<\/a>/);
      const f = b.match(/(\d\d\/\d\d\/20\d\d)\s*<\/td>/);
      if (!m || !f) continue;
      vistas++;
      const fecha = fechaIso(f[1]);
      if (fecha < DESDE) { antiguas++; continue; }
      const celdas = [...b.matchAll(/<td[^>]*data-columna="(\w+)"[^>]*>([\s\S]*?)<\/td>/g)].reduce((o: any, c) => ({ ...o, [c[1]]: limpiar(c[2]) }), {});
      filas.push({ id_portal: m[1], fc: m[2], titulo: limpiar(m[3]), ministerio: celdas.departamento ?? null, tipo: celdas.titepi ?? null, fecha_boe: fecha });
    }
    if (!vistas || antiguas === vistas) break;
    if (pag % 10 === 0) console.log(`  página ${pag}: ${filas.length} normas desde ${DESDE}`);
  }
  const unicas = [...new Map(filas.map(f => [f.id_portal, f])).values()];
  console.log(`\nNormas en el portal desde ${DESDE}: ${unicas.length}`);

  const previas = await traerTodo<any>((a, b) => db().from('norma_cargas').select('id_portal, estado').order('id_portal').range(a, b));
  const ya = new Set(previas.filter((r: any) => r.estado !== 'sin_memoria').map((r: any) => r.id_portal));
  const nuevas = unicas.filter(f => !ya.has(f.id_portal));
  console.log(`Ya catalogadas con memoria: ${ya.size} · por catalogar o revisar: ${nuevas.length}\n`);

  let hechas = 0, sinMemoria = 0;
  for (const f of nuevas) {
    let d = '';
    try {
      d = await sesion.post(`${PORTAL}/servicios-buscador/contenido/normavigente.htm`, { id: f.id_portal, lang: 'es', fcAct: f.fc });
    } catch { continue; }
    if (!/Fecha de publicaci/.test(d)) continue;
    const docs = [...d.matchAll(/href="(https:\/\/servicios\.mpr\.es\/[^"]+)"[^>]*>([^<]+)<\/a>/g)].map(x => ({ url: x[1].replace(/&amp;/g, '&'), texto: x[2].trim() }));
    const main = docs.filter(x => /MAIN|Memoria del An[aá]lisis/i.test(x.texto));
    const elegido = main.find(x => /final/i.test(x.texto)) ?? main.find(x => !/consulta/i.test(x.texto)) ?? main[main.length - 1];
    const boe = d.match(/act\.php\?id=(BOE-A-\d+-\d+)/)?.[1] ?? null;
    if (!elegido) sinMemoria++;
    const { error } = await db().from('norma_cargas').upsert({
      id_portal: f.id_portal,
      boe_id: boe,
      titulo: f.titulo,
      tipo: f.tipo,
      ministerio: f.ministerio,
      fecha_boe: f.fecha_boe,
      url_main: elegido?.url ?? null,
      estado: elegido ? 'catalogada' : 'sin_memoria'
    }, { onConflict: 'id_portal' });
    if (error) { console.log(`  error ${f.id_portal}: ${error.message}`); continue; }
    hechas++;
    if (hechas % 50 === 0) console.log(`  ${hechas}/${nuevas.length} catalogadas`);
  }
  console.log(`\nCatalogadas: ${hechas} · sin memoria publicada: ${sinMemoria}`);
  console.log('Siguiente: npm run auditoria:cargas\n');
}

async function textoDeMemoria(url: string): Promise<{ texto: string; formato: string }> {
  const res = await fetch(url, { signal: AbortSignal.timeout(120000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.slice(0, 4).toString() === '%PDF') {
    const pdf = await getDocumentProxy(new Uint8Array(buf));
    const { text } = await extractText(pdf, { mergePages: true });
    return { texto: String(text), formato: 'pdf' };
  }
  if (esDocx(buf)) return { texto: textoDocx(buf), formato: 'docx' };
  return { texto: '', formato: 'desconocido' };
}

function fragmentos(texto: string): string {
  const t = texto.replace(/\r/g, '').replace(/[ \t]+/g, ' ');
  const re = /cargas? administrativas?|cuantificaci[oó]n estimada|coste unitario|ahorro unitario|ahorros? (en|de) cargas|poblaci[oó]n afectada/gi;
  const tramos: [number, number][] = [];
  for (const m of t.matchAll(re)) {
    const a = Math.max(0, m.index! - 500), b = Math.min(t.length, m.index! + 2500);
    const ultimo = tramos[tramos.length - 1];
    if (ultimo && a <= ultimo[1]) ultimo[1] = Math.max(ultimo[1], b);
    else tramos.push([a, b]);
  }
  let salida = '';
  for (const [a, b] of tramos) {
    if (salida.length >= MAX_VENTANA) break;
    salida += (salida ? '\n[...]\n' : '') + t.slice(a, b);
  }
  return salida.slice(0, MAX_VENTANA);
}

function cuadra(c: any): boolean | null {
  const { coste_unitario: u, frecuencia: f, poblacion: p, total_anual: t } = c;
  if ([u, p, t].some(x => x == null || x === 0)) return null;
  const veces = f && f > 0 ? f : 1;
  const calculo = u * veces * p;
  return Math.abs(calculo - t) <= Math.max(1, Math.abs(t) * 0.02);
}

function numerosDelTexto(texto: string): Set<string> {
  const salida = new Set<string>();
  for (const m of texto.matchAll(/\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:,\d+)?/g)) {
    const v = Number(m[0].replace(/\./g, '').replace(',', '.'));
    if (Number.isFinite(v)) salida.add(v.toFixed(2));
  }
  return salida;
}

function enTexto(v: any, numeros: Set<string>): boolean | null {
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) return null;
  return numeros.has(n.toFixed(2));
}

function marcarEnMemoria(cargas: any[], ficha: any, numeros: Set<string>) {
  return {
    cargas: cargas.map(c => ({ ...c, en_memoria: enTexto(c.total_anual, numeros) })),
    ficha_en_memoria: enTexto(ficha, numeros)
  };
}

function numero(v: any): number | null {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

async function leer() {
  const sinLeer = await traerTodo<any>((a, b) =>
    db().from('norma_cargas').select('id_portal, titulo, url_main, estado').in('estado', ['catalogada', 'error_lectura']).order('id_portal').range(a, b));
  const anteriores = await traerTodo<any>((a, b) =>
    db().from('norma_cargas').select('id_portal, titulo, url_main, estado, version, cargas, coste_nuevo_declarado, ahorro_declarado')
      .eq('estado', 'leida').neq('version', VERSION).order('id_portal').range(a, b));
  const conCifras = anteriores.filter((f: any) =>
    (Array.isArray(f.cargas) && f.cargas.length > 0) || Number(f.coste_nuevo_declarado ?? 0) > 0 || Number(f.ahorro_declarado ?? 0) > 0);
  const todas = [...sinLeer, ...conCifras];
  if (conCifras.length) console.log(`\nSe vuelven a leer con la versión ${VERSION} las ${conCifras.length} memorias con cifras leídas con una versión anterior.`);
  const pendientes = LIMITE > 0 ? todas.slice(0, LIMITE) : todas;
  console.log(`\nModelo: ${modeloActivo()} (fijo, no cambia a otro si se acaba la cuota)`);
  console.log(`Memorias pendientes de leer: ${todas.length}${LIMITE ? ` · en esta tanda: ${pendientes.length}` : ''}\n`);
  if (!pendientes.length) { console.log('Nada pendiente. Ejecuta: npm run auditoria:cargas -- --informe\n'); return; }

  let leidas = 0, sinMencion = 0, ilegibles = 0;
  const progreso = await procesarLote(pendientes, async (n: any, cadencia: any) => {
    let doc: { texto: string; formato: string };
    try {
      doc = await textoDeMemoria(n.url_main);
    } catch (e) {
      await db().from('norma_cargas').update({ estado: 'error_lectura' }).eq('id_portal', n.id_portal);
      return null;
    }
    if (doc.texto.trim().length < 500) {
      ilegibles++;
      await db().from('norma_cargas').update({ estado: 'ilegible', formato: doc.formato, version: VERSION }).eq('id_portal', n.id_portal);
      return true;
    }
    const extracto = fragmentos(doc.texto);
    if (!extracto) {
      sinMencion++;
      await db().from('norma_cargas').update({
        estado: 'leida', formato: doc.formato, impacto: 'no_consta', cargas: [], sin_cuantificar: '',
        cita: 'La memoria no menciona cargas administrativas.', modelo: null, version: VERSION, leida: new Date().toISOString()
      }).eq('id_portal', n.id_portal);
      return true;
    }
    const r = await preguntar<any>(prompt(n.titulo, extracto), cadencia, { esquema: ESQUEMA, temperatura: 0 });
    if (!r.ok || !r.datos || r.modelo !== MODELO) return null;
    const d = r.datos;
    const cargas = (Array.isArray(d.cargas) ? d.cargas : []).map((c: any) => {
      const carga = {
        descripcion: String(c.descripcion ?? '').slice(0, 300),
        articulo: String(c.articulo ?? '').slice(0, 60),
        sentido: c.sentido === 'ahorro' ? 'ahorro' : 'nueva',
        afecta_a: c.afecta_a ?? 'no_consta',
        tipo_tabla: numero(c.tipo_tabla),
        periodicidad: ['anual', 'una_vez'].includes(c.periodicidad) ? c.periodicidad : 'no_consta',
        coste_unitario: numero(c.coste_unitario),
        frecuencia: numero(c.frecuencia),
        poblacion: numero(c.poblacion),
        total_anual: numero(c.total_anual),
        cuadra: null as boolean | null
      };
      carga.cuadra = cuadra(carga);
      return carga;
    });
    const marcado = marcarEnMemoria(cargas, d.cifra_ficha, numerosDelTexto(doc.texto));
    const { error } = await db().from('norma_cargas').update({
      estado: 'leida',
      formato: doc.formato,
      impacto: d.impacto,
      cifra_ficha: numero(d.cifra_ficha),
      sentido_ficha: ['reduccion', 'incremento'].includes(d.sentido_ficha) ? d.sentido_ficha : 'no_consta',
      coste_nuevo_declarado: numero(d.coste_nuevo_declarado),
      ahorro_declarado: numero(d.ahorro_declarado),
      cargas: marcado.cargas,
      ficha_en_memoria: marcado.ficha_en_memoria,
      sin_cuantificar: String(d.sin_cuantificar ?? '').slice(0, 600),
      cita: String(d.cita ?? '').slice(0, 300),
      modelo: r.modelo,
      version: VERSION,
      leida: new Date().toISOString()
    }).eq('id_portal', n.id_portal);
    if (error) return null;
    leidas++;
    return true;
  }, {
    alProgreso: (i, total, n: any, ok) => {
      if (i % 10 === 0 || !ok) console.log(`  [${String(i).padStart(4)}/${total}] ${ok ? 'ok ' : '-- '} ${String(n.titulo).slice(0, 70)}`);
    }
  });

  console.log('\nRESULTADO');
  console.log(`  memorias leídas con IA:          ${leidas}`);
  console.log(`  memorias que no mencionan cargas: ${sinMencion}`);
  console.log(`  memorias ilegibles:               ${ilegibles}`);
  console.log(`  fallidas (se repiten):            ${progreso.fallidos}`);
  console.log(`  omitidas por cuota:               ${progreso.omitidos}`);
  if (progreso.cuotaAgotada) console.log(`\nCuota diaria de ${MODELO} agotada. Mañana, el mismo comando sigue donde lo dejó.`);
  console.log('');
}

async function informe() {
  const filas = await traerTodo<any>((a, b) =>
    db().from('norma_cargas').select('titulo, estado, version, impacto, cifra_ficha, sentido_ficha, cargas').order('id_portal').range(a, b));
  const porEstado: Record<string, number> = {};
  const porImpacto: Record<string, number> = {};
  const suma = { anual_nueva: 0, anual_ahorro: 0, unica_nueva: 0, unica_ahorro: 0, sin_periodo: 0 };
  let conCifra = 0, cargasAdmin = 0, noCuadran = 0, viejas = 0;
  const revisar: string[] = [];
  for (const f of filas) {
    porEstado[f.estado] = (porEstado[f.estado] ?? 0) + 1;
    if (f.estado !== 'leida') continue;
    porImpacto[f.impacto] = (porImpacto[f.impacto] ?? 0) + 1;
    const cargas = Array.isArray(f.cargas) ? f.cargas : [];
    if (cargas.length && f.version !== VERSION) viejas++;
    if (cargas.some((c: any) => Number(c.total_anual ?? 0) > 0)) conCifra++;
    for (const c of cargas) {
      const t = Number(c.total_anual ?? 0);
      if (c.afecta_a === 'administraciones') cargasAdmin++;
      if (c.cuadra === false) { noCuadran++; if (revisar.length < 15) revisar.push(`${String(f.titulo).slice(0, 60)} · ${String(c.descripcion).slice(0, 50)}`); }
      if (c.periodicidad === 'anual') { if (c.sentido === 'ahorro') suma.anual_ahorro += t; else suma.anual_nueva += t; }
      else if (c.periodicidad === 'una_vez') { if (c.sentido === 'ahorro') suma.unica_ahorro += t; else suma.unica_nueva += t; }
      else suma.sin_periodo += t;
    }
  }
  const eur = (n: number) => `${Math.round(n).toLocaleString('es')} €`;
  console.log('\nNORMAS POR ESTADO');
  for (const [k, v] of Object.entries(porEstado).sort()) console.log(`  ${k.padEnd(16)} ${v}`);
  console.log('\nLO QUE DECLARAN LAS MEMORIAS LEÍDAS');
  for (const [k, v] of Object.entries(porImpacto).sort()) console.log(`  ${k.padEnd(20)} ${v}`);
  console.log(`\n  memorias con cargas cifradas:        ${conCifra}`);
  console.log(`  memorias con cifras aún en versión antigua: ${viejas}`);
  console.log('\nSUMA DEL DESGLOSE DE LAS MEMORIAS (orientativa: cada ministerio estima a su manera)');
  console.log(`  cargas nuevas cada año:      ${eur(suma.anual_nueva)}`);
  console.log(`  cargas eliminadas cada año:  ${eur(suma.anual_ahorro)}`);
  console.log(`  cargas nuevas de una vez:    ${eur(suma.unica_nueva)}`);
  console.log(`  cargas eliminadas de una vez: ${eur(suma.unica_ahorro)}`);
  console.log(`  sin periodicidad clara:      ${eur(suma.sin_periodo)}`);
  console.log(`\n  cargas sobre administraciones: ${cargasAdmin} (el método oficial no las cifra)`);
  console.log(`  cargas cuya multiplicación no da el total: ${noCuadran}`);
  revisar.forEach(r => console.log(`    ${r}`));
  console.log('');
}

async function verificar() {
  const filas = (await traerTodo<any>((a, b) =>
    db().from('norma_cargas').select('id_portal, titulo, url_main, cargas, cifra_ficha').eq('estado', 'leida').order('id_portal').range(a, b)))
    .filter((f: any) => (Array.isArray(f.cargas) && f.cargas.some((c: any) => Number(c.total_anual ?? 0) > 0)) || Number(f.cifra_ficha ?? 0) > 0);
  console.log(`\nMemorias con cifras que se comprueban: ${filas.length} (sin usar Gemini)\n`);
  let hechas = 0, fallos = 0, lineas = 0, lineasEnMemoria = 0, fichas = 0, fichasEnMemoria = 0;
  for (const f of filas) {
    let texto = '';
    try {
      texto = (await textoDeMemoria(f.url_main)).texto;
    } catch { fallos++; continue; }
    if (texto.trim().length < 500) { fallos++; continue; }
    const marcado = marcarEnMemoria(f.cargas ?? [], f.cifra_ficha, numerosDelTexto(texto));
    const { error } = await db().from('norma_cargas').update({ cargas: marcado.cargas, ficha_en_memoria: marcado.ficha_en_memoria }).eq('id_portal', f.id_portal);
    if (error) { console.log(`  error ${f.id_portal}: ${error.message}`); fallos++; continue; }
    for (const c of marcado.cargas) if (c.en_memoria !== null) { lineas++; if (c.en_memoria) lineasEnMemoria++; }
    if (marcado.ficha_en_memoria !== null) { fichas++; if (marcado.ficha_en_memoria) fichasEnMemoria++; }
    hechas++;
    if (hechas % 25 === 0) console.log(`  ${hechas}/${filas.length} comprobadas`);
  }
  console.log('\nRESULTADO');
  console.log(`  memorias comprobadas: ${hechas} · no se pudieron descargar: ${fallos}`);
  console.log(`  importes de trámites que aparecen escritos en la memoria: ${lineasEnMemoria} de ${lineas}`);
  console.log(`  cifras de la ficha que aparecen escritas en la memoria:   ${fichasEnMemoria} de ${fichas}`);
  console.log('\nLa web solo enseña las cifras que aparecen escritas en la memoria.\n');
}

if (INFORME) await informe();
else if (VERIFICAR) await verificar();
else if (CATALOGO) await catalogar();
else await leer();

export {};
