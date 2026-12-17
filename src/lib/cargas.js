const MESES = 'enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre';

export function tituloCorto(titulo) {
  const t = String(titulo ?? '').trim();
  const m = t.match(/^((?:Real Decreto(?:-ley| Legislativo)?|Ley Orgánica|Ley)\s+\d+\/\d{4})/i);
  const norma = m ? m[1] : t.slice(0, 40);
  let asunto = m ? t.slice(m[1].length) : '';
  asunto = asunto
    .replace(new RegExp(`^,\\s*de\\s+\\d{1,2}\\s+de\\s+(?:${MESES})(?:\\s+de\\s+\\d{4})?,?\\s*`, 'i'), '')
    .replace(/^(?:por (?:el|la) que se |de |sobre )/i, '')
    .replace(/\.$/, '');
  return { norma, asunto: asunto ? asunto.charAt(0).toUpperCase() + asunto.slice(1) : '' };
}

export function enMemoria(c) {
  return c?.en_memoria === true && Number(c.total_anual ?? 0) > 0;
}

export function resumenNorma(f) {
  const r = { nuevaAnual: 0, nuevaUnica: 0, nuevaSinPeriodo: 0, ahorroAnual: 0, ahorroUnico: 0, ahorroSinPeriodo: 0, fuente: 'ninguna', parcial: false, porAfectado: null };
  const cargas = Array.isArray(f?.cargas) ? f.cargas : [];
  const conImporte = cargas.filter(c => Number(c.total_anual ?? 0) > 0);
  const comprobadas = conImporte.filter(enMemoria);
  const completo = comprobadas.length > 0 && comprobadas.length === conImporte.length;
  const ficha = Number(f?.cifra_ficha ?? 0);
  const fichaValida = f?.ficha_en_memoria === true && ficha > 0 && ['incremento', 'reduccion'].includes(f?.sentido_ficha);

  if (completo || (!fichaValida && comprobadas.length > 0)) {
    for (const c of comprobadas) {
      const t = Number(c.total_anual);
      const ahorro = c.sentido === 'ahorro';
      if (c.periodicidad === 'anual') ahorro ? (r.ahorroAnual += t) : (r.nuevaAnual += t);
      else if (c.periodicidad === 'una_vez') ahorro ? (r.ahorroUnico += t) : (r.nuevaUnica += t);
      else ahorro ? (r.ahorroSinPeriodo += t) : (r.nuevaSinPeriodo += t);
    }
    r.fuente = 'desglose';
    r.parcial = !completo;
  } else if (fichaValida) {
    if (f.sentido_ficha === 'incremento') r.nuevaSinPeriodo = ficha;
    else r.ahorroSinPeriodo = ficha;
    r.fuente = 'ficha';
  }
  r.nueva = r.nuevaAnual + r.nuevaUnica + r.nuevaSinPeriodo;
  r.ahorro = r.ahorroAnual + r.ahorroUnico + r.ahorroSinPeriodo;

  const nuevas = comprobadas.filter(c => c.sentido !== 'ahorro');
  const poblaciones = new Set(nuevas.map(c => Number(c.poblacion ?? 0)));
  if (completo && nuevas.length && nuevas.every(c => c.cuadra === true && c.periodicidad === 'anual') && poblaciones.size === 1) {
    const p = [...poblaciones][0];
    if (p > 1 && r.nuevaUnica === 0 && r.nuevaSinPeriodo === 0) r.porAfectado = r.nuevaAnual / p;
  }
  r.sinCifrarAdministraciones = cargas.filter(c => c.afecta_a === 'administraciones' && !enMemoria(c)).length;
  return r;
}

function miles(n) {
  const [entero, decimal] = String(n).split('.');
  return entero.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (decimal ? `,${decimal}` : '');
}

export function euros(n) {
  const v = Number(n ?? 0);
  if (v >= 1e8) return `${miles(Math.round(v / 1e6))} millones €`;
  if (v >= 1e6) return `${miles(Math.round(v / 1e5) / 10)} millones €`;
  return `${miles(Math.round(v))} €`;
}

function partes(anual, unica, sinPeriodo, fuente, parcial) {
  const pre = parcial ? 'al menos ' : '';
  return [
    [anual, `${pre}${euros(anual)} al año`],
    [unica, `${pre}${euros(unica)} una sola vez`],
    [sinPeriodo, `${pre}${euros(sinPeriodo)}${fuente === 'ficha' ? ' según el resumen de la memoria' : ' sin precisar si cada año'}`]
  ].filter(([v]) => v > 0).sort((a, b) => b[0] - a[0]).map(([, t]) => t);
}

export function partesNueva(r) {
  return partes(r.nuevaAnual, r.nuevaUnica, r.nuevaSinPeriodo, r.fuente, r.parcial);
}

export function partesAhorro(r) {
  return partes(r.ahorroAnual, r.ahorroUnico, r.ahorroSinPeriodo, r.fuente, r.parcial);
}

export const IMPACTO = {
  incorpora: 'Crea trámites nuevos',
  reduce: 'Reduce trámites',
  reduce_e_incorpora: 'Crea unos trámites y quita otros',
  no_afecta: 'La memoria dice que no cambia los trámites',
  no_consta: 'La memoria no lo aclara'
};

export const A_QUIEN = {
  ciudadanos: 'ciudadanos',
  empresas: 'empresas y autónomos',
  administraciones: 'administraciones',
  mixto: 'varios',
  no_consta: 'no consta'
};
