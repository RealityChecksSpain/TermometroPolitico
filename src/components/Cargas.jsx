import React, { useEffect, useMemo, useState } from 'react';
import { PALETAS, Cifra } from './Bauhaus.jsx';
import { traerCargasNormas } from '../lib/cliente.js';
import { tituloCorto, resumenNorma, euros, partesNueva, partesAhorro, enMemoria, IMPACTO, A_QUIEN } from '../lib/cargas.js';

const P = PALETAS.espana;

const CSS = `
.cgFila{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:14px;align-items:start;width:100%;text-align:left;background:${P.papel};border:none;padding:13px 4px;cursor:pointer;color:${P.negro}}
.cgFila:hover{background:${P.crema}}
.cgCifra{font-family:'Archivo Variable','Archivo',system-ui,sans-serif;font-weight:800;font-size:17px;text-align:right;white-space:nowrap}
.cgDesglose{width:100%;border-collapse:collapse;font-size:12.5px;margin-top:8px}
.cgDesglose th{font-family:'DM Mono',ui-monospace,monospace;font-size:10px;text-transform:uppercase;letter-spacing:.05em;text-align:left;padding:5px 6px;border-bottom:2px solid ${P.negro}}
.cgDesglose td{padding:7px 6px;border-bottom:1px solid #E0D6C4;vertical-align:top}
.cgDesglose td.n{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
@media(max-width:640px){.cgFila{grid-template-columns:1fr}.cgCifra{text-align:left}.cgOcultaMovil{display:none}}
`;

const ORDEN = [
  ['nueva', 'Más trámites nuevos'],
  ['ahorro', 'Más trámites quitados'],
  ['recientes', 'Más recientes']
];

function fecha(iso) {
  return iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '';
}

function numero(v) {
  return v == null ? '—' : Number(v).toLocaleString('es');
}

function Detalle({ f, r }) {
  const cargas = Array.isArray(f.cargas) ? f.cargas : [];
  const conCifra = cargas.filter(enMemoria);
  const sinCifra = cargas.filter(c => !conCifra.includes(c));
  return (
    <div style={{ padding: '4px 4px 16px', fontSize: 13, lineHeight: 1.55 }}>
      <div className="bh-mono" style={{ fontSize: 10.5, color: P.gris, textTransform: 'none', letterSpacing: 0 }}>
        {f.ministerio}{f.fecha_boe ? ` · BOE ${fecha(f.fecha_boe)}` : ''} · {IMPACTO[f.impacto] ?? ''}
      </div>
      {conCifra.length > 0 && (
        <div style={{ overflowX: 'auto' }}>
          <table className="cgDesglose">
            <thead>
              <tr><th>Trámite</th><th className="cgOcultaMovil">A quién</th><th className="cgOcultaMovil">€ cada vez × veces × afectados</th><th>Total</th></tr>
            </thead>
            <tbody>
              {conCifra.map((c, i) => (
                <tr key={i}>
                  <td>{c.sentido === 'ahorro' ? <strong>Se quita: </strong> : null}{c.descripcion}{c.periodicidad === 'una_vez' ? ' (una sola vez)' : ''}</td>
                  <td className="cgOcultaMovil">{A_QUIEN[c.afecta_a] ?? c.afecta_a}</td>
                  <td className="n cgOcultaMovil">{c.cuadra === true ? `${numero(c.coste_unitario)} × ${numero(c.frecuencia || 1)} × ${numero(c.poblacion)}` : '—'}</td>
                  <td className="n">{euros(c.total_anual)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {r.fuente === 'ficha' && (
        <div style={{ marginTop: 8 }}>La memoria da esta cifra en su resumen: <strong>{euros(f.cifra_ficha)}</strong> {f.sentido_ficha === 'reduccion' ? 'menos' : 'más'} en trámites.</div>
      )}
      {r.parcial && (
        <div style={{ marginTop: 8, fontSize: 12, color: P.gris }}>Solo se suman los importes que aparecen escritos en la memoria; el resto no se incluye.</div>
      )}
      {r.porAfectado != null && (
        <div style={{ marginTop: 8 }}>Unos <strong>{euros(r.porAfectado)} al año por cada afectado</strong>, según la propia memoria.</div>
      )}
      {(sinCifra.length > 0 || f.sin_cuantificar) && (
        <div style={{ marginTop: 10 }}>
          <strong>Otros trámites que menciona la memoria: </strong>
          {[...sinCifra.map(c => `${c.descripcion}${c.afecta_a === 'administraciones' ? ' (para las administraciones)' : ''}`), f.sin_cuantificar].filter(Boolean).join('; ')}
        </div>
      )}
      {f.cita && <blockquote style={{ margin: '10px 0 0', padding: '6px 10px', borderLeft: `3px solid ${P.a}`, background: P.crema, fontSize: 12.5 }}>«{f.cita}»</blockquote>}
      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: 10, fontSize: 12.5 }}>
        {f.boe_id && <a href={`https://www.boe.es/buscar/act.php?id=${f.boe_id}`} target="_blank" rel="noopener noreferrer" style={{ color: P.c }}>Texto en el BOE ↗</a>}
        {f.url_main && <a href={f.url_main} target="_blank" rel="noopener noreferrer" style={{ color: P.c }}>Memoria de impacto ↗</a>}
      </div>
    </div>
  );
}

export default function Cargas() {
  const [filas, setFilas] = useState(null);
  const [fallo, setFallo] = useState(false);
  const [orden, setOrden] = useState('nueva');
  const [busca, setBusca] = useState('');
  const [abierta, setAbierta] = useState(null);
  const [limite, setLimite] = useState(30);

  useEffect(() => {
    traerCargasNormas().then(setFilas).catch(() => setFallo(true));
  }, []);

  const datos = useMemo(() => (filas ?? []).map(f => ({ f, r: resumenNorma(f), t: tituloCorto(f.titulo) })), [filas]);

  const totales = useMemo(() => {
    const leidas = datos.filter(d => d.f.estado === 'leida');
    return {
      normas: datos.length,
      leidas: leidas.length,
      crean: leidas.filter(d => ['incorpora', 'reduce_e_incorpora'].includes(d.f.impacto)).length,
      quitan: leidas.filter(d => ['reduce', 'reduce_e_incorpora'].includes(d.f.impacto)).length,
      noAfecta: leidas.filter(d => d.f.impacto === 'no_afecta').length,
      sinMemoria: datos.filter(d => d.f.estado === 'sin_memoria').length,
      ilegibles: datos.filter(d => d.f.estado === 'ilegible').length,
      admin: leidas.reduce((s, d) => s + d.r.sinCifrarAdministraciones, 0)
    };
  }, [datos]);

  const lista = useMemo(() => {
    const q = busca.trim().toLowerCase();
    let l = datos.filter(d => d.f.estado === 'leida');
    if (q) l = l.filter(d => `${d.f.titulo} ${d.f.ministerio ?? ''}`.toLowerCase().includes(q));
    if (orden === 'nueva') l = l.filter(d => d.r.nueva > 0).sort((a, b) => b.r.nueva - a.r.nueva);
    else if (orden === 'ahorro') l = l.filter(d => d.r.ahorro > 0).sort((a, b) => b.r.ahorro - a.r.ahorro);
    return l;
  }, [datos, orden, busca]);

  if (fallo) return <p style={{ fontSize: 13, color: P.gris }}>No se han podido leer los datos ahora mismo.</p>;
  if (!filas) return <p style={{ fontSize: 13, color: P.gris }}>Cargando…</p>;

  return (
    <div className="bh">
      <style>{CSS}</style>
      <p style={{ fontSize: 14.5, lineHeight: 1.6, maxWidth: '75ch', margin: '0 0 16px' }}>
        Cada real decreto y proyecto de ley del Gobierno va acompañado de una memoria en la que el ministerio estima los trámites que impone a ciudadanos y empresas: solicitudes, registros, informes, libros. Aquí está lo que declara cada memoria desde 2023, con la tabla oficial de costes del Gobierno.
      </p>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12, marginBottom: 22 }}>
        <Cifra fondo={P.papel} tinta={P.negro} valor={totales.leidas.toLocaleString('es')} texto="normas con memoria leída" pie={`de ${totales.normas.toLocaleString('es')} publicadas desde 2023`} />
        <Cifra fondo={P.a} tinta="#FFF" valor={totales.crean.toLocaleString('es')} texto="crean trámites nuevos" />
        <Cifra fondo={P.d} tinta="#FFF" valor={totales.quitan.toLocaleString('es')} texto="quitan trámites" />
        <Cifra fondo={P.b} tinta={P.negro} valor={totales.admin.toLocaleString('es')} texto="trámites para las administraciones sin cifrar" pie="el método oficial no los cuenta" />
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 10 }}>
        {ORDEN.map(([k, t]) => (
          <button key={k} className="bh-chip" data-on={orden === k ? '1' : '0'} onClick={() => { setOrden(k); setLimite(30); setAbierta(null); }}>{t}</button>
        ))}
        <input value={busca} onChange={e => { setBusca(e.target.value); setLimite(30); }} placeholder="Buscar norma o ministerio"
          style={{ flex: '1 1 200px', minWidth: 0, padding: '8px 10px', border: `2px solid ${P.negro}`, background: P.papel, fontSize: 13 }} />
      </div>

      <div className="bh-lista">
        {lista.slice(0, limite).map(({ f, r, t }) => {
          const on = abierta === f.id_portal;
          const nueva = partesNueva(r);
          const ahorro = partesAhorro(r);
          return (
            <div key={f.id_portal}>
              <button className="cgFila" onClick={() => setAbierta(on ? null : f.id_portal)} aria-expanded={on}>
                <span style={{ minWidth: 0 }}>
                  <span className="bh-mono" style={{ fontSize: 10.5, fontWeight: 700 }}>{t.norma}</span>
                  <span style={{ display: 'block', fontSize: 14, lineHeight: 1.4, marginTop: 3 }}>{t.asunto || f.titulo}</span>
                </span>
                <span className="cgCifra">
                  {orden === 'ahorro'
                    ? <span style={{ color: P.d }}>{ahorro[0] ?? '—'}{ahorro.slice(1).map(x => <span key={x} style={{ display: 'block', fontSize: 11.5, fontWeight: 500, color: P.gris }}>+ {x}</span>)}</span>
                    : nueva.length ? <span style={{ color: P.a }}>{nueva[0]}{nueva.slice(1).map(x => <span key={x} style={{ display: 'block', fontSize: 11.5, fontWeight: 500, color: P.gris }}>+ {x}</span>)}</span>
                    : <span style={{ fontSize: 12, fontWeight: 500, color: P.gris }}>{IMPACTO[f.impacto] ?? ''}</span>}
                </span>
              </button>
              {on && <Detalle f={f} r={r} />}
            </div>
          );
        })}
      </div>
      {lista.length === 0 && <p style={{ fontSize: 13, color: P.gris }}>Ninguna norma coincide.</p>}
      {lista.length > limite && <button className="bh-chip" style={{ marginTop: 14 }} onClick={() => setLimite(limite + 30)}>Ver 30 más ({lista.length - limite} restantes)</button>}

      <details className="bh-mas">
        <summary>Cómo se calcula y qué no incluye</summary>
        <div>
          <p style={{ margin: 0 }}>Las cifras son las que da cada ministerio en la Memoria del Análisis de Impacto Normativo, publicada en el Portal de Transparencia. Se calculan con el método simplificado del Gobierno, derivado del modelo de costes estándar holandés: coste de cada trámite × veces al año × número de afectados. Los costes por trámite son los de la tabla oficial de 2009 (por ejemplo, 80 € una solicitud en papel y 5 € por internet) y no se han actualizado desde entonces.</p>
          <p style={{ margin: 0 }}>Solo mide el papeleo: no incluye lo que cuesta cumplir la norma en sí (obras, equipos, personal) ni lo que le cuesta a la Administración tramitarlo. Un coste alto no significa que la norma sea mala: mide cuánto trabajo administrativo exige, no lo que consigue.</p>
          <p style={{ margin: 0 }}>Un modelo de lenguaje lee el apartado de cargas de cada memoria y anota sus cifras. Después se comprueba de forma automática que cada importe aparece escrito tal cual en la memoria: los que no aparecen no se publican. El desglose «€ cada vez × veces × afectados» solo se enseña cuando la multiplicación da el total que dice la memoria. {totales.sinMemoria} normas no tienen memoria publicada y {totales.ilegibles} memorias son documentos escaneados que no se pueden leer automáticamente.</p>
        </div>
      </details>
    </div>
  );
}
