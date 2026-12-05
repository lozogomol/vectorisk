import { useNavigate, useLocation } from 'react-router-dom';
import { useEffect, useState, useRef } from 'react';

import SharedDashboardBar from '../../../shared/SharedDashboardBar';
import SpaceGL from '../../welcome/fondo/SpaceGL';
import Spinner from '../../../shared/Spinner';
import IconoImagen from '../../../shared/IconoImagen';
import { useAuth } from '../../../contexts/AuthContext';
import { obtenerVectores, crearVector, actualizarVector, eliminarVector } from './explorarVectoresService';
import { API_URL } from '../../../shared/config';
import '../../dashboard/Dashboard.css';
import './explorar_vectores.css';

const stopPropagation = (e) => {
  e.stopPropagation();
};

export default function ExplorarVectores() {
  const navigate = useNavigate();
  const location = useLocation();
  const { canEditCreateDelete } = useAuth();

  // Estados del catálogo de vectores
  const [vectores, setVectores] = useState([]);
  const [indiceActual, setIndiceActual] = useState(0);
  const [cargando, setCargando] = useState(true);

  // Modo de visualización / ABM ('ver', 'crear', 'editar')
  const [modoABM, setModoABM] = useState('ver');

  // Campos principales
  const [formData, setFormData] = useState({
    nombre_cientifico: '',
    nombre_comun: '',
    orden: '',
    familia: '',
    tipo_metamorfosis: '',
    imagen: null
  });

  // Filas para Enfermedades y sus Tipos (en crear inicia con solo 1 opción)
  const [enfRows, setEnfRows] = useState([
    { enfermedad: '', tipo: '' }
  ]);

  // Filas para Etapas y Días de Metamorfosis (en crear inicia con solo 1 opción)
  const [metaRows, setMetaRows] = useState([
    { etapa: '', dias: '' }
  ]);

  const [nombreArchivoSeleccionado, setNombreArchivoSeleccionado] = useState('');
  const [previewUrl, setPreviewUrl] = useState(null);

  const stackRef = useRef(null);
  const fileInputRef = useRef(null);

  const cargarDatos = async () => {
    setCargando(true);
    try {
      const data = await obtenerVectores();
      setVectores(data);
      // ?vector=<id> (p. ej. desde Identificar vectores): abre directamente esa ficha
      const idPedido = new URLSearchParams(location.search).get('vector');
      const indicePedido = idPedido ? data.findIndex((v) => String(v.id) === idPedido) : -1;
      if (indicePedido >= 0) {
        setIndiceActual(indicePedido);
      } else if (data.length === 0) {
        setIndiceActual(0);
      } else if (indiceActual >= data.length) {
        setIndiceActual(0);
      }
    } catch (error) {
      console.error('Error cargando vectores:', error);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarDatos();
  }, []);

  const vectorActual = vectores.length > 0 ? vectores[indiceActual] : null;

  // Carga de la foto del marco: mientras carga se ve el spinner sobre la galaxia; si falla, solo la galaxia
  const [imagenCargada, setImagenCargada] = useState(null);
  const [imagenFallida, setImagenFallida] = useState(null);

  // Navegación: Botón Arriba (anterior) y Botón Abajo (siguiente)
  const handleAnterior = () => {
    if (vectores.length <= 1) return;
    setIndiceActual((prev) => (prev > 0 ? prev - 1 : vectores.length - 1));
  };

  const handleSiguiente = () => {
    if (vectores.length <= 1) return;
    setIndiceActual((prev) => (prev < vectores.length - 1 ? prev + 1 : 0));
  };

  const handleChange = (e) => {
    const { name, value, files } = e.target;
    if (name === 'imagen' && files && files.length > 0) {
      setFormData((prev) => ({ ...prev, imagen: files[0] }));
      setNombreArchivoSeleccionado(files[0].name);
      setPreviewUrl(URL.createObjectURL(files[0]));
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }
  };

  const handleEnfRowChange = (index, field, value) => {
    setEnfRows(prev => {
      const updated = prev.map((row, i) => (i === index ? { ...row, [field]: value } : row));
      const last = updated[updated.length - 1];
      if (last && (last.enfermedad.trim() !== '' || last.tipo.trim() !== '')) {
        updated.push({ enfermedad: '', tipo: '' });
      } else {
        while (
          updated.length > 1 &&
          updated[updated.length - 1].enfermedad.trim() === '' &&
          updated[updated.length - 1].tipo.trim() === '' &&
          updated[updated.length - 2].enfermedad.trim() === '' &&
          updated[updated.length - 2].tipo.trim() === ''
        ) {
          updated.pop();
        }
      }
      return updated;
    });
  };

  const handleMetaRowChange = (index, field, value) => {
    setMetaRows(prev => {
      const updated = prev.map((row, i) => (i === index ? { ...row, [field]: value } : row));
      const last = updated[updated.length - 1];
      if (last && (last.etapa.trim() !== '' || last.dias.trim() !== '')) {
        updated.push({ etapa: '', dias: '' });
      } else {
        while (
          updated.length > 1 &&
          updated[updated.length - 1].etapa.trim() === '' &&
          updated[updated.length - 1].dias.trim() === '' &&
          updated[updated.length - 2].etapa.trim() === '' &&
          updated[updated.length - 2].dias.trim() === ''
        ) {
          updated.pop();
        }
      }
      return updated;
    });
  };

  const abrirFormularioCrear = () => {
    if (!canEditCreateDelete) {
      alert('Acceso no permitido: Esta acción solo está disponible para el rol Administrador.');
      return;
    }
    setFormData({
      nombre_cientifico: '',
      nombre_comun: '',
      orden: '',
      familia: '',
      tipo_metamorfosis: '',
      imagen: null
    });
    setEnfRows([
      { enfermedad: '', tipo: '' }
    ]);
    setMetaRows([
      { etapa: '', dias: '' }
    ]);
    setPreviewUrl(null);
    setNombreArchivoSeleccionado('');
    setModoABM('crear');
  };

  const abrirFormularioEditar = () => {
    if (!canEditCreateDelete) {
      alert('Acceso no permitido: Esta acción solo está disponible para el rol Administrador.');
      return;
    }
    if (!vectorActual) return;

    // Poblar filas de enfermedades y tipos exactamente con la misma cantidad y dimensiones
    const enfList = (vectorActual.enfermedades || '').split(/[\n,;]+/).map(s => s.trim()).filter(Boolean);
    const tipoList = (vectorActual.tipo_enfermedad || '').split(/[\n,;]+/).map(s => s.trim()).filter(Boolean);
    const newEnfRows = enfList.map((enf, idx) => ({
      enfermedad: enf,
      tipo: tipoList[idx] || ''
    }));
    if (newEnfRows.length === 0) {
      newEnfRows.push({ enfermedad: '', tipo: '' });
    }

    // Poblar filas de metamorfosis exactamente con la misma cantidad y dimensiones
    const etList = (vectorActual.etapas_metamorfosis || '').split(/[\n,]+/).map(s => s.trim()).filter(Boolean);
    const dList = (vectorActual.dias_metamorfosis || '').split(/[\n,]+/).map(s => s.trim()).filter(Boolean);
    const newMetaRows = etList.map((et, idx) => ({
      etapa: et,
      dias: dList[idx] || ''
    }));
    if (newMetaRows.length === 0) {
      newMetaRows.push({ etapa: '', dias: '' });
    }

    setFormData({
      nombre_cientifico: vectorActual.nombre_cientifico || '',
      nombre_comun: vectorActual.nombre_comun || '',
      orden: vectorActual.orden || '',
      familia: vectorActual.familia || '',
      tipo_metamorfosis: vectorActual.tipo_metamorfosis || '',
      imagen: null
    });
    setEnfRows(newEnfRows);
    setMetaRows(newMetaRows);
    setPreviewUrl(vectorActual.imagen ? obtenerUrlImagen(vectorActual.imagen) : null);
    setNombreArchivoSeleccionado(vectorActual.imagen ? 'Imagen actual conservada' : '');
    setModoABM('editar');
  };

  const cancelarABM = () => {
    setModoABM('ver');
    setFormData({
      nombre_cientifico: '',
      nombre_comun: '',
      orden: '',
      familia: '',
      tipo_metamorfosis: '',
      imagen: null
    });
    setEnfRows([
      { enfermedad: '', tipo: '' }
    ]);
    setMetaRows([
      { etapa: '', dias: '' }
    ]);
    setPreviewUrl(null);
    setNombreArchivoSeleccionado('');
  };

  const handleSubmit = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!canEditCreateDelete) {
      alert('Acceso no permitido: Solo el rol Administrador puede registrar o modificar información.');
      return;
    }

    // Construir strings para enfermedades y tipos
    const validEnf = enfRows.filter(r => r.enfermedad && r.enfermedad.trim());
    const enfermedadesStr = validEnf.map(r => r.enfermedad.trim()).join('\n');
    const tipoEnfermedadStr = validEnf.map(r => r.tipo.trim() || 'VIRUS').join('\n');

    // Construir strings para etapas y dias de metamorfosis
    const validMeta = metaRows.filter(r => (r.etapa && r.etapa.trim()) || (r.dias && r.dias.trim()));
    const etapasStr = validMeta.map(r => r.etapa.trim()).join('\n');
    const diasStr = validMeta.map(r => r.dias.trim()).join('\n');

    if (!formData.nombre_cientifico || !formData.orden || !formData.familia || !enfermedadesStr) {
      alert('Por favor complete los campos requeridos: Nombre Científico, Orden, Familia y al menos una Enfermedad.');
      return;
    }

    const data = new FormData();
    data.append('nombre_cientifico', formData.nombre_cientifico);
    data.append('nombre_comun', formData.nombre_comun || '');
    data.append('orden', formData.orden);
    data.append('familia', formData.familia);
    data.append('enfermedades', enfermedadesStr);
    data.append('tipo_enfermedad', tipoEnfermedadStr);
    data.append('tipo_metamorfosis', formData.tipo_metamorfosis || '');
    data.append('etapas_metamorfosis', etapasStr);
    data.append('dias_metamorfosis', diasStr);
    if (formData.imagen) {
      data.append('imagen', formData.imagen);
    }

    try {
      if (modoABM === 'crear') {
        await crearVector(data);
        alert('Vector registrado exitosamente.');
      } else if (modoABM === 'editar' && vectorActual) {
        await actualizarVector(vectorActual.id, data);
        alert('Vector actualizado exitosamente.');
      }
      cancelarABM();
      await cargarDatos();
    } catch (error) {
      console.error('Error al procesar vector:', error);
      alert(error.message || 'Ocurrió un error al procesar la solicitud.');
    }
  };

  const handleEliminar = async () => {
    if (!canEditCreateDelete) {
      alert('Acceso no permitido: Solo el rol Administrador puede eliminar registros.');
      return;
    }
    if (!vectorActual) return;
    const confirmacion = window.confirm(
      `¿Deseas eliminar a "${vectorActual.nombre_comun || vectorActual.nombre_cientifico}" del catálogo?`
    );
    if (confirmacion) {
      try {
        await eliminarVector(vectorActual.id);
        alert('Vector eliminado.');
        setIndiceActual(0);
        await cargarDatos();
      } catch (error) {
        alert('Error al eliminar el vector.');
        console.error(error);
      }
    }
  };

  // Enlace con el campo imagen del modelo
  const obtenerUrlImagen = (imgUrl) => {
    if (!imgUrl) return null;
    if (typeof imgUrl !== 'string') return null;
    if (imgUrl.startsWith('http://') || imgUrl.startsWith('https://')) return imgUrl;
    const cleanPath = imgUrl.startsWith('/') ? imgUrl : `/${imgUrl}`;
    return `${API_URL}${cleanPath}`;
  };

  // Helper para combinar enfermedades y sus tipos correspondientes
  const obtenerListaEnfermedadesCombinadas = (enfermedadesStr, tipoEnfermedadStr) => {
    if (!enfermedadesStr) return [];
    const enfList = enfermedadesStr.split(/[\n,;]+/).map(s => s.trim()).filter(Boolean);
    const tipoList = (tipoEnfermedadStr || '').split(/[\n,;]+/).map(s => s.trim()).filter(Boolean);
    
    return enfList.map((enf, idx) => ({
      enfermedad: enf,
      tipo: tipoList[idx] || tipoList[0] || 'VIRUS'
    }));
  };

  // Helper para etapas y días de metamorfosis
  const obtenerListaMetamorfosis = (etapasStr, diasStr) => {
    const etapas = (etapasStr || '').split(/[\n,]+/).map(s => s.trim()).filter(Boolean);
    const dias = (diasStr || '').split(/[\n,]+/).map(s => s.trim()).filter(Boolean);
    const maxLen = Math.max(etapas.length, dias.length);
    const rows = [];
    for (let i = 0; i < maxLen; i++) {
      const et = etapas[i] || '';
      const d = dias[i] || '';
      if (et || d) {
        rows.push({ etapa: et, dias: d });
      }
    }
    return rows;
  };

  const enfermedadesVisual = vectorActual ? obtenerListaEnfermedadesCombinadas(vectorActual.enfermedades, vectorActual.tipo_enfermedad) : [];
  const metamorfosisVisual = vectorActual ? obtenerListaMetamorfosis(vectorActual.etapas_metamorfosis, vectorActual.dias_metamorfosis) : [];

  return (
    <div className="dashboard-page explorar-vectores-root">
      {/* 1. BARRA SUPERIOR GLOBAL */}
      <SharedDashboardBar />

      {/* 2. ÁREA DE EXPLORACIÓN DE VECTORES */}
      <main className="dashboard-content">
        <div className="dashboard-frame" style={{ padding: 0, position: 'relative', overflow: 'hidden', borderRadius: '8px', border: '2px solid var(--azul-noche)' }}>
          <div className="explorar-frame-container">
            
            {/* BOTONES INDEPENDIENTES VERTICALES A LA DERECHA */}
            <div ref={stackRef} className="top-right-stack" onPointerDown={stopPropagation} onClick={stopPropagation}>
              <SpaceGL seed={0.67} />
              
              {/* EN MODO VISUALIZACIÓN */}
              {modoABM === 'ver' && (
                <>
                  {/* Botón 1: Navegar Arriba (anterior espécimen) */}
                  <button
                    className="rect-btn"
                    type="button"
                    onClick={handleAnterior}
                    aria-label="Espécimen anterior"
                    title="Espécimen Anterior (Arriba)"
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="18 15 12 9 6 15" />
                    </svg>
                  </button>

                  {/* Botón 2: Navegar Abajo (siguiente espécimen) */}
                  <button
                    className="rect-btn"
                    type="button"
                    onClick={handleSiguiente}
                    aria-label="Espécimen siguiente"
                    title="Espécimen Siguiente (Abajo)"
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                  </button>

                  {/* ACCIONES EXCLUSIVAS DEL ROL ADMINISTRADOR (CREAR, EDITAR, ELIMINAR) */}
                  {canEditCreateDelete && (
                    <>
                      {/* Botón 3: Registrar Nuevo Vector (Crear) */}
                      <button
                        className="rect-btn"
                        type="button"
                        onClick={abrirFormularioCrear}
                        aria-label="Registrar nuevo vector"
                        title="Registrar Nuevo Vector (Solo Administrador)"
                      >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <line x1="12" y1="5" x2="12" y2="19" />
                          <line x1="5" y1="12" x2="19" y2="12" />
                        </svg>
                      </button>

                      {/* Botón 4: Modificar Vector Actual (Editar) */}
                      <button
                        className="rect-btn"
                        type="button"
                        onClick={abrirFormularioEditar}
                        aria-label="Modificar vector actual"
                        title="Modificar Vector Actual (Solo Administrador)"
                        disabled={!vectorActual}
                      >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                          <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                        </svg>
                      </button>

                      {/* Botón 5: Eliminar Vector Actual */}
                      <button
                        className="rect-btn"
                        type="button"
                        onClick={handleEliminar}
                        aria-label="Eliminar vector actual"
                        title="Eliminar Vector Actual (Solo Administrador)"
                        disabled={!vectorActual}
                      >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="3 6 5 6 21 6" />
                          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                        </svg>
                      </button>
                    </>
                  )}

                  {/* Botón 6: Generar Reporte */}
                  <button
                    className="rect-btn"
                    type="button"
                    onClick={() => alert('Generar reporte PDF...')}
                    aria-label="Generar reporte"
                    title="Generar Reporte"
                    disabled={!vectorActual}
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                      <polyline points="14 2 14 8 20 8"></polyline>
                      <line x1="16" y1="13" x2="8" y2="13"></line>
                      <line x1="16" y1="17" x2="8" y2="17"></line>
                      <polyline points="10 9 9 9 8 9"></polyline>
                    </svg>
                  </button>
                </>
              )}

              {/* EN MODO CREAR O EDITAR: BOTONES DE GUARDAR Y CANCELAR EN EL MISMO LUGAR */}
              {modoABM !== 'ver' && (
                <>
                  <button
                    className="rect-btn abm-action-btn"
                    type="button"
                    onClick={handleSubmit}
                    onMouseUp={(e) => e.currentTarget.blur()}
                    onPointerUp={(e) => e.currentTarget.blur()}
                    aria-label="Guardar"
                    title={modoABM === 'crear' ? 'Guardar Nuevo Vector' : 'Guardar Cambios'}
                    style={{ position: 'relative' }}
                  >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  </button>

                  <button
                    className="rect-btn abm-action-btn"
                    type="button"
                    onClick={cancelarABM}
                    onMouseUp={(e) => e.currentTarget.blur()}
                    onPointerUp={(e) => e.currentTarget.blur()}
                    aria-label="Cancelar"
                    title="Cancelar y Volver a la Vista"
                    style={{ position: 'relative' }}
                  >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="18" y1="6" x2="6" y2="18" />
                      <line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                  </button>
                </>
              )}

            </div>

            {/* CONTENIDO PRINCIPAL: FOTOGRAFÍA A LA IZQUIERDA Y FICHAS A LA DERECHA */}
            <div className="editorial-body-content">
              {cargando ? (
                <Spinner capa claro />
              ) : (vectores.length === 0 && modoABM === 'ver') ? (
                <div className="editorial-empty-state fade-in">
                  <div className="placeholder-icon-wrap" style={{ width: 56, height: 56 }}>
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                      <rect x="3" y="3" width="18" height="18" />
                      <line x1="9" y1="9" x2="15" y2="15" />
                      <line x1="15" y1="9" x2="9" y2="15" />
                    </svg>
                  </div>
                  <h3 className="empty-state-title">NO HAY VECTORES EN EL CATÁLOGO</h3>
                  <p className="empty-state-sub">
                    Comienza registrando un vector para visualizar su fotografía y ficha de clasificación biológica.
                  </p>
                  {canEditCreateDelete && (
                    <button
                      type="button"
                      className="rect-btn submit-btn"
                      style={{ width: 'auto', padding: '0 24px' }}
                      onClick={abrirFormularioCrear}
                    >
                      REGISTRAR NUEVO VECTOR
                    </button>
                  )}
                </div>
              ) : (
                /* DISEÑO 100% IDÉNTICO EN POSICIONES: VER, CREAR Y EDITAR COMPARTEN LA MISMA ESTRUCTURA EXACTA */
                <form onSubmit={handleSubmit} className="magazine-spread fade-in" style={{ height: '100%' }}>
                  
                  {/* Input invisible para selección de foto */}
                  <input
                    ref={fileInputRef}
                    type="file"
                    name="imagen"
                    accept="image/*"
                    onChange={handleChange}
                    style={{ display: 'none' }}
                  />

                  {/* COLUMNA IZQUIERDA: MARCO DE IMAGEN */}
                  <div className="specimen-stage-frame">
                    <SpaceGL seed={0.82} />
                    <div className="specimen-image-container">
                      {/* Imagen activa o previsualización */}
                      {(previewUrl || (modoABM === 'ver' && vectorActual?.imagen)) ? (() => {
                        const srcImagen = previewUrl || obtenerUrlImagen(vectorActual.imagen);
                        return (
                        <>
                        {imagenCargada !== srcImagen && imagenFallida !== srcImagen && (
                          <Spinner capa />
                        )}
                        <img
                          key={srcImagen}
                          src={srcImagen}
                          alt={formData.nombre_comun || formData.nombre_cientifico || 'Vector'}
                          className={`specimen-hero-image${imagenCargada === srcImagen ? ' is-cargada' : ''}`}
                          onLoad={() => setImagenCargada(srcImagen)}
                          onError={(e) => {
                            setImagenFallida(srcImagen);
                            e.currentTarget.style.display = 'none';
                            if (e.currentTarget.nextElementSibling) {
                              e.currentTarget.nextElementSibling.style.display = 'flex';
                            }
                          }}
                        />
                        </>
                        );
                      })() : null}

                      {/* Sin foto: ícono de imagen compartido, del tamaño de un botón cuadrado.
                          En crear/editar es un botón que abre el selector de fotografía */}
                      {!previewUrl && modoABM === 'ver' && !vectorActual?.imagen && <IconoImagen />}
                      {!previewUrl && modoABM !== 'ver' && (
                        <button
                          type="button"
                          className="vk-icono-imagen-boton"
                          onClick={() => fileInputRef.current?.click()}
                          title="Seleccionar fotografía"
                          aria-label="Seleccionar fotografía"
                        >
                          <IconoImagen />
                        </button>
                      )}

                      {/* Con foto, en creación o edición: botón chico arriba a la derecha para cambiarla */}
                      {modoABM !== 'ver' && previewUrl && (
                        <div
                          style={{
                            position: previewUrl ? 'absolute' : 'static',
                            top: previewUrl ? '12px' : 'auto',
                            right: previewUrl ? '12px' : 'auto',
                            zIndex: 10,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            title="Seleccionar fotografía"
                            aria-label="Seleccionar fotografía"
                            className="rect-btn"
                            style={{
                              width: '44px',
                              height: '40px',
                              borderRadius: '8px',
                              border: '2px solid var(--azul-noche)',
                              backgroundColor: '#ffffff',
                              color: 'var(--azul-noche)',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              boxShadow: 'none'
                            }}
                          >
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                              <circle cx="8.5" cy="8.5" r="1.5" />
                              <polyline points="21 15 16 10 5 21" />
                            </svg>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* COLUMNA DERECHA: DOSSIER */}
                  <div className="editorial-dossier">
                    
                    {/* 1. SECCIÓN SUPERIOR: 3 TARJETAS EN EXACTAMENTE LA MISMA POSICIÓN */}
                    <div className="dossier-top-cards" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
                      
                      {/* CARD 1: ORDEN */}
                      <div className="spec-editorial-card dossier-stat-card" style={{ padding: '12px', height: '56px', minHeight: '56px', maxHeight: '56px', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', gap: '4px' }}>
                        <span style={{ fontFamily: 'Calibri, sans-serif', fontSize: '14px', fontWeight: 600, color: 'var(--titulo-sobre-blanco)', textDecoration: 'underline', textUnderlineOffset: '1px', textDecorationThickness: '1.5px', borderBottom: 'none', paddingBottom: 0, display: 'inline-block', lineHeight: 1, margin: '0 auto', textAlign: 'center', alignSelf: 'center', textTransform: 'uppercase' }}>
                          <SpaceGL seed={0.52} />
                          ORDEN
                        </span>
                        {modoABM === 'ver' ? (
                          <strong style={{ fontSize: '14px', height: '14px', lineHeight: '14px', width: '100%', textAlign: 'center', color: 'var(--azul-noche)', fontWeight: 400, display: 'block', textTransform: 'uppercase', fontFamily: 'Calibri, sans-serif' }}>
                            {vectorActual?.orden || 'SIN ASIGNAR'}
                          </strong>
                        ) : (
                          <input
                            type="text"
                            name="orden"
                            value={formData.orden}
                            onChange={handleChange}
                            placeholder=""
                            required
                            style={{
                              border: 'none',
                              borderBottom: '2px dotted var(--azul-noche)',
                              background: 'transparent',
                              fontFamily: 'Calibri, sans-serif',
                              color: 'var(--texto-escrito)',
                              fontSize: '14px',
                              height: '14px',
                              lineHeight: '14px',
                              fontWeight: 400,
                              textAlign: 'center',
                              width: '100%',
                              padding: 0,
                              margin: 0,
                              boxSizing: 'content-box',
                              textTransform: 'uppercase',
                              outline: 'none'
                            }}
                          />
                        )}
                      </div>

                      {/* CARD 2: FAMILIA */}
                      <div className="spec-editorial-card dossier-stat-card" style={{ padding: '12px', height: '56px', minHeight: '56px', maxHeight: '56px', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', gap: '4px' }}>
                        <span style={{ fontFamily: 'Calibri, sans-serif', fontSize: '14px', fontWeight: 600, color: 'var(--titulo-sobre-blanco)', textDecoration: 'underline', textUnderlineOffset: '1px', textDecorationThickness: '1.5px', borderBottom: 'none', paddingBottom: 0, display: 'inline-block', lineHeight: 1, margin: '0 auto', textAlign: 'center', alignSelf: 'center', textTransform: 'uppercase' }}>
                          <SpaceGL seed={0.67} />
                          FAMILIA
                        </span>
                        {modoABM === 'ver' ? (
                          <strong style={{ fontSize: '14px', height: '14px', lineHeight: '14px', width: '100%', textAlign: 'center', color: 'var(--azul-noche)', fontWeight: 400, display: 'block', textTransform: 'uppercase', fontFamily: 'Calibri, sans-serif' }}>
                            {vectorActual?.familia || 'SIN ASIGNAR'}
                          </strong>
                        ) : (
                          <input
                            type="text"
                            name="familia"
                            value={formData.familia}
                            onChange={handleChange}
                            placeholder=""
                            required
                            style={{
                              border: 'none',
                              borderBottom: '2px dotted var(--azul-noche)',
                              background: 'transparent',
                              fontFamily: 'Calibri, sans-serif',
                              color: 'var(--texto-escrito)',
                              fontSize: '14px',
                              height: '14px',
                              lineHeight: '14px',
                              fontWeight: 400,
                              textAlign: 'center',
                              width: '100%',
                              padding: 0,
                              margin: 0,
                              boxSizing: 'content-box',
                              textTransform: 'uppercase',
                              outline: 'none'
                            }}
                          />
                        )}
                      </div>

                      {/* CARD 3: CANTIDAD (EN VER) / MODO (EN CREAR / EDITAR) */}
                      <div className="spec-editorial-card dossier-stat-card" style={{ padding: '12px', height: '56px', minHeight: '56px', maxHeight: '56px', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', gap: '4px' }}>
                        <span style={{ fontFamily: 'Calibri, sans-serif', fontSize: '14px', fontWeight: 600, color: 'var(--titulo-sobre-blanco)', textDecoration: 'underline', textUnderlineOffset: '1px', textDecorationThickness: '1.5px', borderBottom: 'none', paddingBottom: 0, display: 'inline-block', lineHeight: 1, margin: '0 auto', textAlign: 'center', alignSelf: 'center', textTransform: 'uppercase' }}>
                          <SpaceGL seed={0.82} />
                          {modoABM === 'ver' ? 'CANTIDAD' : 'MODO'}
                        </span>
                        <strong style={{ fontSize: '14px', height: '14px', lineHeight: '14px', color: 'var(--azul-noche)', width: '100%', textAlign: 'center', fontWeight: 400, display: 'block', textTransform: 'uppercase', fontFamily: 'Calibri, sans-serif' }}>
                          {modoABM === 'ver' ? `${indiceActual + 1}/${vectores.length}` : (modoABM === 'crear' ? 'CREAR' : 'EDITAR')}
                        </strong>
                      </div>

                    </div>

                    {/* 2. NOMBRES (COMÚN Y CIENTÍFICO) - EXACTAMENTE 12PX ARRIBA Y 12PX ABAJO */}
                    <div
                      className="editorial-header-group"
                      style={{
                        margin: 0,
                        marginTop: 0,
                        marginBottom: 0,
                        padding: 0,
                        textAlign: 'center',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '4px',
                        width: '100%'
                      }}
                    >
                      {modoABM === 'ver' ? (
                        <>
                          <h1 className="editorial-common-name" style={{ fontSize: '28px', height: '28px', lineHeight: '28px', fontWeight: 400, textTransform: 'uppercase', color: 'var(--titulo-sobre-blanco)', textDecoration: 'underline', textUnderlineOffset: '1px', textDecorationThickness: '1.5px', borderBottom: 'none', paddingBottom: 0, display: 'inline-block', margin: '0 auto', textAlign: 'center' }}>
                            {vectorActual?.nombre_comun || vectorActual?.nombre_cientifico}
                          </h1>
                          <h2 className="editorial-scientific-name" style={{ fontSize: '16px', height: '16px', lineHeight: '16px', fontWeight: 400, fontStyle: 'italic', color: 'var(--azul-noche)', margin: 0, textAlign: 'center', width: '100%' }}>
                            {vectorActual?.nombre_cientifico}
                          </h2>
                        </>
                      ) : (
                        <>
                          <input
                            type="text"
                            name="nombre_comun"
                            value={formData.nombre_comun}
                            onChange={handleChange}
                            placeholder="NOMBRE COMÚN"
                            required
                            style={{
                              fontSize: '28px',
                              height: '28px',
                              lineHeight: '28px',
                              fontWeight: 400,
                              textTransform: 'uppercase',
                              color: 'var(--texto-escrito)',
                              textAlign: 'center',
                              border: 'none',
                              borderBottom: '2px dotted var(--azul-noche)',
                              background: 'transparent',
                              outline: 'none',
                              width: '70%',
                              fontFamily: 'Calibri, sans-serif',
                              padding: 0,
                              margin: '0 auto',
                              boxSizing: 'content-box'
                            }}
                          />
                          <input
                            type="text"
                            name="nombre_cientifico"
                            value={formData.nombre_cientifico}
                            onChange={handleChange}
                            placeholder="NOMBRE CIENTÍFICO"
                            required
                            style={{
                              fontSize: '16px',
                              height: '16px',
                              lineHeight: '16px',
                              fontWeight: 400,
                              fontStyle: 'italic',
                              color: 'var(--texto-escrito)',
                              textAlign: 'center',
                              border: 'none',
                              borderBottom: '2px dotted var(--azul-noche)',
                              background: 'transparent',
                              outline: 'none',
                              width: '55%',
                              fontFamily: 'Calibri, sans-serif',
                              padding: 0,
                              margin: '0 auto',
                              boxSizing: 'content-box'
                            }}
                          />
                        </>
                      )}
                    </div>

                    {/* 3. SECCIÓN INFERIOR: 2 TARJETAS (ENFERMEDADES Y METAMORFOSIS) EN POSICIÓN IDÉNTICA */}
                    <div className="dossier-bottom-cards" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', flex: 1, minHeight: 0, marginTop: '0px' }}>
                      
                      {/* TARJETA 1: ENFERMEDADES */}
                      <div className="spec-editorial-card enfermedades-card" style={{ display: 'flex', flexDirection: 'column', gap: '4px', alignItems: 'center', textAlign: 'center', padding: '12px' }}>
                        <span style={{ fontFamily: 'Calibri, sans-serif', fontSize: '14px', fontWeight: 600, color: 'var(--titulo-sobre-blanco)', textDecoration: 'underline', textUnderlineOffset: '1px', textDecorationThickness: '1.5px', borderBottom: 'none', paddingBottom: 0, display: 'inline-block', lineHeight: 1, margin: '0 auto', textAlign: 'center', alignSelf: 'center', textTransform: 'uppercase' }}>
                          <SpaceGL seed={0.41} />
                          ENFERMEDADES
                        </span>

                        {modoABM === 'ver' ? (
                          <div style={{ marginTop: '0px', fontSize: '14px', display: 'flex', flexDirection: 'column', gap: '4px', width: '100%', flex: 1 }}>
                            {enfermedadesVisual.length > 0 ? (
                              enfermedadesVisual.map((item, idx) => (
                                <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '14px', color: 'var(--azul-noche)', fontWeight: 400, lineHeight: 1, width: '100%', textTransform: 'uppercase', fontFamily: 'Calibri, sans-serif' }}>
                                  <span>{item.enfermedad}</span>
                                  <span>{item.tipo || 'VIRUS'}</span>
                                </div>
                              ))
                            ) : (
                              <div style={{ opacity: 0.7, textAlign: 'center', fontSize: '14px', color: 'var(--azul-noche)', fontWeight: 400, textTransform: 'uppercase', fontFamily: 'Calibri, sans-serif', flex: 1 }}>
                                NINGUNA ENFERMEDAD REGISTRADA
                              </div>
                            )}
                          </div>
                        ) : (
                          /* EN MODO EDITAR / CREAR: FILAS DINÁMICAS CON DIMENSIÓN IDÉNTICA A LA VISTA */
                          <div style={{ marginTop: '0px', display: 'flex', flexDirection: 'column', gap: '4px', width: '100%', flex: 1 }}>
                            {enfRows.map((row, idx) => (
                              <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', width: '100%', alignItems: 'center', height: '14px' }}>
                                <input
                                  type="text"
                                  placeholder="ENFERMEDAD"
                                  value={row.enfermedad}
                                  onChange={(e) => handleEnfRowChange(idx, 'enfermedad', e.target.value)}
                                  required={idx === 0}
                                  style={{
                                    border: 'none',
                                    borderBottom: '2px dotted var(--azul-noche)',
                                    background: 'transparent',
                                    fontSize: '14px',
                                    height: '14px',
                                    lineHeight: '14px',
                                    fontWeight: 400,
                                    color: 'var(--texto-escrito)',
                                    textTransform: 'uppercase',
                                    fontFamily: 'Calibri, sans-serif',
                                    width: '45%',
                                    outline: 'none',
                                    padding: 0,
                                    margin: 0,
                                    boxSizing: 'content-box'
                                  }}
                                />
                                <input
                                  type="text"
                                  placeholder="TIPO ENFERMEDAD"
                                  value={row.tipo}
                                  onChange={(e) => handleEnfRowChange(idx, 'tipo', e.target.value)}
                                  style={{
                                    border: 'none',
                                    borderBottom: '2px dotted var(--azul-noche)',
                                    background: 'transparent',
                                    fontSize: '14px',
                                    height: '14px',
                                    lineHeight: '14px',
                                    fontWeight: 400,
                                    color: 'var(--texto-escrito)',
                                    textTransform: 'uppercase',
                                    fontFamily: 'Calibri, sans-serif',
                                    width: '55%',
                                    textAlign: 'right',
                                    outline: 'none',
                                    padding: 0,
                                    margin: 0,
                                    boxSizing: 'content-box'
                                  }}
                                />
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* TARJETA 2: METAMORFOSIS (TIPO HEMIMETÁBOLA ABAJO DE TODO) */}
                      <div className="spec-editorial-card metamorfosis-card" style={{ display: 'flex', flexDirection: 'column', gap: '4px', alignItems: 'center', textAlign: 'center', padding: '12px' }}>
                        <span style={{ fontFamily: 'Calibri, sans-serif', fontSize: '14px', fontWeight: 600, color: 'var(--titulo-sobre-blanco)', textDecoration: 'underline', textUnderlineOffset: '1px', textDecorationThickness: '1.5px', borderBottom: 'none', paddingBottom: 0, display: 'inline-block', lineHeight: 1, margin: '0 auto', textAlign: 'center', alignSelf: 'center', textTransform: 'uppercase' }}>
                          <SpaceGL seed={0.37} />
                          METAMORFOSIS
                        </span>

                        {modoABM === 'ver' ? (
                          <div style={{ marginTop: '0px', fontSize: '14px', display: 'flex', flexDirection: 'column', gap: '4px', width: '100%', flex: 1 }}>
                            {/* 1. Etapas y días arriba */}
                            {metamorfosisVisual.length > 0 ? (
                              <div style={{ margin: 0, display: 'flex', flexDirection: 'column', gap: '4px', width: '100%', flex: 1 }}>
                                {metamorfosisVisual.map((row, i) => (
                                  <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', color: 'var(--azul-noche)', fontWeight: 400, lineHeight: 1, width: '100%', textTransform: 'uppercase', fontFamily: 'Calibri, sans-serif' }}>
                                    <span>{row.etapa}</span>
                                    <span>{row.dias}</span>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <div style={{ opacity: 0.7, textAlign: 'center', fontSize: '14px', color: 'var(--azul-noche)', fontWeight: 400, textTransform: 'uppercase', fontFamily: 'Calibri, sans-serif', flex: 1 }}>
                                SIN ETAPAS REGISTRADAS
                              </div>
                            )}

                            {/* 2. Tipo de Metamorfosis (Hemimetábola) ABAJO DE TODO */}
                            {vectorActual?.tipo_metamorfosis ? (
                              <strong style={{ marginTop: 'auto', textAlign: 'center', fontSize: '14px', color: 'var(--azul-noche)', fontWeight: 400, lineHeight: 1, display: 'block', width: '100%', textTransform: 'uppercase', fontFamily: 'Calibri, sans-serif' }}>
                                {vectorActual.tipo_metamorfosis}
                              </strong>
                            ) : (
                              <div style={{ marginTop: 'auto', opacity: 0.7, textAlign: 'center', fontSize: '14px', color: 'var(--azul-noche)', fontWeight: 400, textTransform: 'uppercase', fontFamily: 'Calibri, sans-serif' }}>
                                SIN ASIGNAR
                              </div>
                            )}
                          </div>
                        ) : (
                          /* EN MODO EDITAR / CREAR: ETAPAS/DÍAS CON DIMENSIÓN IDÉNTICA A LA VISTA */
                          <div style={{ marginTop: '0px', display: 'flex', flexDirection: 'column', gap: '4px', width: '100%', flex: 1 }}>
                            {metaRows.map((row, idx) => (
                              <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', width: '100%', alignItems: 'center', height: '14px' }}>
                                <input
                                  type="text"
                                  placeholder="ETAPA"
                                  value={row.etapa}
                                  onChange={(e) => handleMetaRowChange(idx, 'etapa', e.target.value)}
                                  style={{
                                    border: 'none',
                                    borderBottom: '2px dotted var(--azul-noche)',
                                    background: 'transparent',
                                    fontSize: '14px',
                                    height: '14px',
                                    lineHeight: '14px',
                                    fontWeight: 400,
                                    color: 'var(--texto-escrito)',
                                    textTransform: 'uppercase',
                                    fontFamily: 'Calibri, sans-serif',
                                    width: '55%',
                                    outline: 'none',
                                    padding: 0,
                                    margin: 0,
                                    boxSizing: 'content-box'
                                  }}
                                />
                                <input
                                  type="text"
                                  placeholder="DÍAS"
                                  value={row.dias}
                                  onChange={(e) => handleMetaRowChange(idx, 'dias', e.target.value)}
                                  style={{
                                    border: 'none',
                                    borderBottom: '2px dotted var(--azul-noche)',
                                    background: 'transparent',
                                    fontSize: '14px',
                                    height: '14px',
                                    lineHeight: '14px',
                                    fontWeight: 400,
                                    color: 'var(--texto-escrito)',
                                    textTransform: 'uppercase',
                                    fontFamily: 'Calibri, sans-serif',
                                    width: '45%',
                                    textAlign: 'right',
                                    outline: 'none',
                                    padding: 0,
                                    margin: 0,
                                    boxSizing: 'content-box'
                                  }}
                                />
                              </div>
                            ))}

                            {/* TIPO DE METAMORFOSIS ABAJO DE TODO CON DIMENSIÓN IDÉNTICA */}
                            <div style={{ marginTop: 'auto', width: '100%', textAlign: 'center', height: '14px' }}>
                              <input
                                type="text"
                                name="tipo_metamorfosis"
                                value={formData.tipo_metamorfosis}
                                onChange={handleChange}
                                placeholder="TIPO METAMORFOSIS"
                                style={{
                                  border: 'none',
                                  borderBottom: '2px dotted var(--azul-noche)',
                                  background: 'transparent',
                                  fontFamily: 'Calibri, sans-serif',
                                  color: 'var(--texto-escrito)',
                                  fontSize: '14px',
                                  height: '14px',
                                  lineHeight: '14px',
                                  fontWeight: 400,
                                  textAlign: 'center',
                                  width: '85%',
                                  padding: 0,
                                  margin: '0 auto',
                                  textTransform: 'uppercase',
                                  outline: 'none',
                                  display: 'block',
                                  boxSizing: 'content-box'
                                }}
                              />
                            </div>
                          </div>
                        )}

                      </div>

                    </div>

                  </div>
                </form>
              )}
            
            </div>

          </div>
        </div>
      </main>
    </div>
  );
}
