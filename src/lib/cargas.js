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

export function resumenNorma(f) {
  const r = { nuevaAnual: 0, nuevaUnica: 0, nuevaSinPeriodo: 0, ahorroAnual: 0, ahorroUnico: 0, ahorroSinPeriodo: 0, fuente: 'ninguna', porAfectado: null };
  const cargas = Array.isArray(f?.cargas) ? f.cargas : [];
  for (const c of cargas) {
    const t = Number(c.total_anual ?? 0);
    if (!(t > 0)) continue;
    const ahorro = c.sentido === 'ahorro';
    if (c.periodicidad === 'anual') ahorro ? (r.ahorroAnual += t) : (r.nuevaAnual += t);
    else if (c.periodicidad === 'una_vez') ahorro ? (r.ahorroUnico += t) : (r.nuevaUnica += t);
    else ahorro ? (r.ahorroSinPeriodo += t) : (r.nuevaSinPeriodo += t);
    r.fuente = 'desglose';
  }
  if (r.fuente === 'ninguna') {
    const ficha = Number(f?.cifra_ficha ?? 0);
    if (ficha > 0 && f?.sentido_ficha === 'incremento') { r.nuevaSinPeriodo = ficha; r.fuente = 'ficha'; }
    else if (ficha > 0 && f?.sentido_ficha === 'reduccion') { r.ahorroSinPeriodo = ficha; r.fuente = 'ficha'; }
    else {
      const nuevo = Number(f?.coste_nuevo_declarado ?? 0);
      const ahorro = Number(f?.ahorro_declarado ?? 0);
      if (nuevo > 0) r.nuevaSinPeriodo = nuevo;
      if (ahorro > 0) r.ahorroSinPeriodo = ahorro;
      if (nuevo > 0 || ahorro > 0) r.fuente = 'ficha';
    }
  }
  r.nueva = r.nuevaAnual + r.nuevaUnica + r.nuevaSinPeriodo;
  r.ahorro = r.ahorroAnual + r.ahorroUnico + r.ahorroSinPeriodo;
  const poblaciones = new Set(cargas.filter(c => c.sentido !== 'ahorro' && Number(c.total_anual ?? 0) > 0).map(c => Number(c.poblacion ?? 0)));
  if (poblaciones.size === 1) {
    const p = [...poblaciones][0];
    if (p > 1 && r.nuevaAnual > 0 && r.nuevaUnica === 0 && r.nuevaSinPeriodo === 0) r.porAfectado = r.nuevaAnual / p;
  }
  r.sinCifrarAdministraciones = cargas.filter(c => c.afecta_a === 'administraciones' && !(Number(c.total_anual ?? 0) > 0)).length;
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

function partes(anual, unica, sinPeriodo, fuente) {
  return [
    [anual, `${euros(anual)} al año`],
    [unica, `${euros(unica)} una sola vez`],
    [sinPeriodo, `${euros(sinPeriodo)}${fuente === 'ficha' ? ' según el resumen de la memoria' : ' sin precisar si cada año'}`]
  ].filter(([v]) => v > 0).sort((a, b) => b[0] - a[0]).map(([, t]) => t);
}

export function partesNueva(r) {
  return partes(r.nuevaAnual, r.nuevaUnica, r.nuevaSinPeriodo, r.fuente);
}

export function partesAhorro(r) {
  return partes(r.ahorroAnual, r.ahorroUnico, r.ahorroSinPeriodo, r.fuente);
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
