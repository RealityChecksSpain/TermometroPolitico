import React, { useEffect, useMemo, useState } from 'react';
import { PALETAS, Marco } from './Bauhaus.jsx';
import { traerCargasNormas } from '../lib/cliente.js';
import { tituloCorto, resumenNorma, euros, partesNueva } from '../lib/cargas.js';
import { useTelefono } from '../lib/pantalla.js';

const P = PALETAS.espana;

export default function CargasPortada({ onIr }) {
  const estrecho = useTelefono();
  const [filas, setFilas] = useState(null);

  useEffect(() => {
    traerCargasNormas().then(setFilas).catch(() => setFilas([]));
  }, []);

  const datos = useMemo(() => {
    const l = (filas ?? []).filter(f => f.estado === 'leida').map(f => ({ f, r: resumenNorma(f), t: tituloCorto(f.titulo) }));
    return {
      leidas: l.length,
      mayores: l.filter(d => d.r.nueva > 0).sort((a, b) => b.r.nueva - a.r.nueva).slice(0, 3),
      ahorro: l.filter(d => d.r.ahorro > 0).sort((a, b) => b.r.ahorro - a.r.ahorro)[0] ?? null
    };
  }, [filas]);

  if (!filas || datos.mayores.length === 0) return null;

  return (
    <Marco p={P} estrecho={estrecho} antetitulo="Trámites de las normas del Gobierno" titulo="Lo que cuesta cumplirlas"
      accion={onIr && <button className="bh-chip" data-on="0" onClick={() => onIr('cargas')}>Ver las {datos.leidas.toLocaleString('es')} normas →</button>}>
      <div className="bh-cuerpo">
        <p style={{ margin: '0 0 12px', fontSize: 13.5, lineHeight: 1.55, maxWidth: '70ch' }}>
          Lo que cada ministerio calcula en su propia memoria que cuestan a ciudadanos y empresas los trámites que impone una norma.
        </p>
        <div className="bh-lista">
          {datos.mayores.map(({ f, r, t }) => (
            <button key={f.id_portal} onClick={() => onIr?.('cargas')} style={{
              display: 'grid', gridTemplateColumns: estrecho ? '1fr' : 'minmax(0,1fr) auto', gap: 10, width: '100%', textAlign: 'left',
              background: 'transparent', border: 'none', padding: '11px 0', cursor: 'pointer', color: P.negro
            }}>
              <span style={{ minWidth: 0 }}>
                <span className="bh-mono" style={{ fontSize: 10.5, fontWeight: 700 }}>{t.norma}</span>
                <span style={{ display: 'block', fontSize: 14, lineHeight: 1.4, marginTop: 2 }}>{t.asunto || f.titulo}</span>
              </span>
              <span style={{ textAlign: estrecho ? 'left' : 'right' }}>
                <span className="bh-titulo" style={{ fontSize: 19, color: P.a }}>{partesNueva(r)[0]}</span>
                {partesNueva(r).slice(1).map(x => <span key={x} style={{ display: 'block', fontSize: 11.5, color: P.gris, marginTop: 3 }}>+ {x}</span>)}
                {r.porAfectado != null && <span style={{ display: 'block', fontSize: 11.5, color: P.gris, marginTop: 3 }}>{euros(r.porAfectado)} por cada afectado</span>}
              </span>
            </button>
          ))}
        </div>
        {datos.ahorro && (
          <div style={{ marginTop: 12, fontSize: 13, lineHeight: 1.5 }}>
            <strong style={{ color: P.d }}>La que más trámites quita:</strong> {datos.ahorro.t.norma}, {datos.ahorro.t.asunto.charAt(0).toLowerCase() + datos.ahorro.t.asunto.slice(1)} ({euros(datos.ahorro.r.ahorro)}).
          </div>
        )}
      </div>
    </Marco>
  );
}
