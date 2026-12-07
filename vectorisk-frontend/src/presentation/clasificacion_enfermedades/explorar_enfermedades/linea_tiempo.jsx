import { useEffect, useRef } from 'react';

// Días de la fase: solo números ("7 – 14") o "AÑOS"
const textoDias = (duracion) => String(duracion ?? '').trim().toUpperCase();

/**
 * LÍNEA DE TIEMPO de la enfermedad: línea horizontal azul noche con un círculo por fase, el nombre
 * encima y los días debajo. Las fases se reparten a lo ancho por igual y la altura es fija.
 *
 * Ver: clic en una fase → onSeleccionar(i).
 * Editar (editable): nombre y días se escriben sobre la línea; Enter pasa al campo siguiente y
 * Escape deshace el campo. `claveNueva`: fase recién agregada → entra animada y con el cursor en
 * su nombre. `claveSaliendo`: fase que se está quitando (X del encabezado) → se encoge y desaparece.
 */
export default function LineaTiempo({
  fases, seleccion, onSeleccionar, editable = false, onCambiar, claveNueva = null, claveSaliendo = null, errores = {},
}) {
  const campos = useRef({});      // inputs por `${i}-nombre` / `${i}-dias`
  const alEnfocar = useRef('');   // valor del campo al entrar (para Escape)

  // La fase nueva queda lista para escribir su nombre
  const indiceNueva = claveNueva == null ? -1 : fases.findIndex((f) => f.clave === claveNueva);
  useEffect(() => {
    if (indiceNueva >= 0) campos.current[`${indiceNueva}-nombre`]?.focus();
  }, [claveNueva]); // eslint-disable-line react-hooks/exhaustive-deps

  const teclas = (e, i, campo) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const siguiente = campo === 'nombre' ? campos.current[`${i}-dias`] : campos.current[`${i + 1}-nombre`];
      if (siguiente) siguiente.focus(); else e.currentTarget.blur();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onCambiar(i, campo === 'nombre' ? 'nombre' : 'duracion', alEnfocar.current);
      e.currentTarget.blur();
    }
  };

  const campo = (f, i, tipo) => (
    <input
      ref={(el) => { campos.current[`${i}-${tipo}`] = el; }}
      className={`exe-tl-input${errores[`fase-${i}-${tipo}`] ? ' is-error' : ''}`}
      value={tipo === 'nombre' ? f.nombre : f.duracion}
      placeholder={tipo === 'nombre' ? 'FASE' : 'DÍAS'}
      aria-label={`Fase ${i + 1}: ${tipo === 'nombre' ? 'nombre' : 'días (números o AÑOS)'}`}
      onFocus={(e) => { alEnfocar.current = e.target.value; onSeleccionar(i); }}
      onChange={(e) => onCambiar(i, tipo === 'nombre' ? 'nombre' : 'duracion', e.target.value)}
      onKeyDown={(e) => teclas(e, i, tipo)}
    />
  );

  return (
    <div className={`exe-tl${editable ? ' is-editable' : ''}`} role="group" aria-label="Fases de la enfermedad">
      {fases.map((f, i) => {
        const clases = ['exe-tl-fase'];
        if (i === seleccion) clases.push('is-seleccionada');
        if (claveSaliendo != null && f.clave === claveSaliendo) clases.push('is-saliendo');
        if (editable && f.clave === claveNueva) clases.push('is-nueva');
        const elegir = () => onSeleccionar(i);
        return (
          <div
            key={f.clave ?? i}
            className={clases.join(' ')}
            role={editable ? undefined : 'button'}
            tabIndex={editable ? undefined : 0}
            aria-pressed={editable ? undefined : i === seleccion}
            title={editable ? undefined : `${f.nombre} · ${textoDias(f.duracion)}`}
            onClick={elegir}
            onKeyDown={editable ? undefined : (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); elegir(); } }}
          >
            <div className="exe-tl-nombre">{editable ? campo(f, i, 'nombre') : <span>{f.nombre}</span>}</div>
            <div className="exe-tl-eje">
              <svg className="exe-tl-circulo" viewBox="0 0 14 14" aria-hidden="true"><circle cx="7" cy="7" r="5.5" /></svg>
            </div>
            <div className="exe-tl-dias">{editable ? campo(f, i, 'dias') : textoDias(f.duracion)}</div>
          </div>
        );
      })}
    </div>
  );
}
