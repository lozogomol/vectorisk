"""
SEMILLA DE ENFERMEDADES: datos iniciales que la migración 0002 carga en la base.
(Antes vivían en el frontend, en src/shared/catalogoEnfermedades.js.)

Fuentes (cada dato lleva la suya en un comentario):
  OMS   = Organización Mundial de la Salud, notas descriptivas (who.int/es/news-room/fact-sheets)
  OPS   = Organización Panamericana de la Salud (paho.org/es/temas)
  MSyD  = Ministerio de Salud y Deportes de Bolivia (programas nacionales de Chagas,
          Leishmaniasis y Dengue/Arbovirosis)
"# VERIFICAR" = dato que no se pudo confirmar en esas fuentes; revisarlo antes de publicar.

vacuna: 'SI' | 'NO' | 'EN_DESARROLLO'
tratamiento: 'SI' | 'SINTOMATICO' | 'NO'
tipo: 'VIRAL' | 'PARASITARIA' | 'BACTERIANA'
agente_causal: nombre científico actual (ICTV para virus), sin paréntesis
fases: nombre, duración (texto), días aproximados (ancho en la línea de tiempo), síntomas y,
       si no tiene síntomas, una frase corta ("descripcion") para el PERIODO SILENCIOSO.
vectores: nombre científico, nombre común y cómo transmite. Si el vector existe en
          /explorar-vectores (mismo nombre científico), la migración lo enlaza.
"""

ENFERMEDADES = [
  # ---------------------------------------------------------------------------------------
  {
    'nombre': 'Chagas',
    'tipo': 'PARASITARIA', # OMS
    'agente_causal': 'Trypanosoma cruzi', # OMS
    'vacuna': 'NO', # OMS: no existe vacuna
    'tratamiento': 'SI', # OMS: benznidazol o nifurtimox, casi 100 % eficaces en la fase aguda
    'fases': [ # OMS
      { 'nombre': 'Incubación', 'duracion': '1–2 SEMANAS', 'dias': 10, 'sintomas': [], 'descripcion': 'El parásito se multiplica en el cuerpo sin causar molestias.' }, # VERIFICAR rango exacto de incubación vectorial
      { 'nombre': 'Fase aguda', 'duracion': '≈ 2 MESES', 'dias': 60, 'sintomas': ['Fiebre', 'Signo de Romaña', 'Chagoma', 'Ganglios inflamados'] },
      { 'nombre': 'Crónica indeterminada', 'duracion': 'AÑOS A DÉCADAS', 'dias': 3650, 'sintomas': [], 'descripcion': 'El parásito sigue en el corazón y el intestino sin causar molestias.' },
      { 'nombre': 'Crónica sintomática', 'duracion': '10–30 AÑOS DESPUÉS', 'dias': 7300, 'sintomas': ['Arritmias e insuficiencia cardíaca', 'Megaesófago', 'Megacolon'] },
    ],
    'vectores': [
      {'nombre_cientifico': 'Triatoma infestans', 'nombre_comun': 'Vinchuca', 'transmision': 'HECES AL PICAR'},  # OMS/MSyD: principal vector domiciliario en Bolivia
      {'nombre_cientifico': 'Triatoma sordida', 'nombre_comun': 'Vinchuca', 'transmision': 'HECES AL PICAR'},  # OPS: peridomiciliario en el Chaco — VERIFICAR importancia en Bolivia
      {'nombre_cientifico': 'Panstrongylus geniculatus', 'nombre_comun': 'Chinche', 'transmision': 'HECES AL PICAR'},  # OPS: silvestre, entra a las casas
      {'nombre_cientifico': 'Rhodnius stali', 'nombre_comun': 'Chinche besucona', 'transmision': 'HECES AL PICAR'},  # OPS: silvestre de tierras bajas — VERIFICAR
    ],
  },
  # ---------------------------------------------------------------------------------------
  {
    'nombre': 'Dengue',
    'tipo': 'VIRAL', # OMS
    'agente_causal': 'Orthoflavivirus denguei', # ICTV 2023 (antes "virus del dengue", 4 serotipos)
    'vacuna': 'SI', # OMS: TAK-003 (Qdenga) recomendada por la OMS en 2023 — VERIFICAR disponibilidad en Bolivia
    'tratamiento': 'SINTOMATICO', # OMS: no hay antiviral; hidratación y paracetamol
    'fases': [ # OPS, guía de atención del dengue
      { 'nombre': 'Incubación', 'duracion': '4–10 DÍAS', 'dias': 7, 'sintomas': [], 'descripcion': 'El virus se multiplica en la sangre sin causar molestias.' },
      { 'nombre': 'Fase febril', 'duracion': '2–7 DÍAS', 'dias': 5, 'sintomas': ['Fiebre alta', 'Dolor de cabeza y detrás de los ojos', 'Dolor muscular', 'Sarpullido'] },
      { 'nombre': 'Fase crítica', 'duracion': '24–48 HORAS', 'dias': 2, 'sintomas': ['Dolor abdominal intenso', 'Vómitos persistentes', 'Sangrado de encías', 'Cansancio o inquietud'] },
      { 'nombre': 'Recuperación', 'duracion': '2–3 DÍAS', 'dias': 3, 'sintomas': ['Mejora del estado general', 'Vuelve el apetito', 'Puede haber picazón en la piel'] },
    ],
    'vectores': [
      {'nombre_cientifico': 'Aedes aegypti', 'nombre_comun': 'Mosquito del dengue', 'transmision': 'PICADURA'},  # OMS: vector principal
      {'nombre_cientifico': 'Aedes albopictus', 'nombre_comun': 'Mosquito tigre', 'transmision': 'PICADURA'},  # OMS: vector secundario
    ],
  },
  # ---------------------------------------------------------------------------------------
  {
    'nombre': 'Zika',
    'tipo': 'VIRAL', # OMS
    'agente_causal': 'Orthoflavivirus zikaense', # ICTV 2023 (antes "virus del Zika")
    'vacuna': 'EN_DESARROLLO', # OMS: no hay vacuna aprobada; varias en ensayos
    'tratamiento': 'SINTOMATICO', # OMS
    'fases': [ # OMS
      { 'nombre': 'Incubación', 'duracion': '3–14 DÍAS', 'dias': 8, 'sintomas': [], 'descripcion': 'El virus se multiplica en la sangre sin causar molestias.' },
      { 'nombre': 'Enfermedad', 'duracion': '2–7 DÍAS', 'dias': 5, 'sintomas': ['Fiebre leve', 'Sarpullido', 'Conjuntivitis', 'Dolor articular'] },
      { 'nombre': 'Recuperación', 'duracion': '≈ 1 SEMANA', 'dias': 7, 'sintomas': ['Desaparecen los síntomas'] }, # VERIFICAR
    ],
    'vectores': [
      {'nombre_cientifico': 'Aedes aegypti', 'nombre_comun': 'Mosquito del dengue', 'transmision': 'PICADURA'},  # OMS
      {'nombre_cientifico': 'Aedes albopictus', 'nombre_comun': 'Mosquito tigre', 'transmision': 'PICADURA'},  # OMS
    ],
  },
  # ---------------------------------------------------------------------------------------
  {
    'nombre': 'Chikungunya',
    'tipo': 'VIRAL', # OMS
    'agente_causal': 'Alphavirus chikungunya', # ICTV 2023 (antes "virus chikungunya")
    'vacuna': 'SI', # OMS: vacunas aprobadas desde 2023 (Ixchiq) — VERIFICAR disponibilidad en Bolivia
    'tratamiento': 'SINTOMATICO', # OMS: no hay antiviral
    'fases': [ # OMS
      { 'nombre': 'Incubación', 'duracion': '4–8 DÍAS', 'dias': 6, 'sintomas': [], 'descripcion': 'El virus se multiplica en la sangre sin causar molestias.' },
      { 'nombre': 'Fase aguda', 'duracion': '≈ 1 SEMANA', 'dias': 7, 'sintomas': ['Fiebre alta', 'Dolor articular intenso', 'Sarpullido'] }, # VERIFICAR duración
      { 'nombre': 'Fase crónica', 'duracion': 'MESES A AÑOS', 'dias': 365, 'sintomas': ['Dolor e hinchazón articular persistente', 'Cansancio'] },
    ],
    'vectores': [
      {'nombre_cientifico': 'Aedes aegypti', 'nombre_comun': 'Mosquito del dengue', 'transmision': 'PICADURA'},  # OMS
      {'nombre_cientifico': 'Aedes albopictus', 'nombre_comun': 'Mosquito tigre', 'transmision': 'PICADURA'},  # OMS
    ],
  },
  # ---------------------------------------------------------------------------------------
  {
    'nombre': 'Fiebre amarilla',
    'tipo': 'VIRAL', # OMS
    'agente_causal': 'Orthoflavivirus flavi', # ICTV 2023 (antes "virus de la fiebre amarilla")
    'vacuna': 'SI', # OMS: una dosis protege de por vida; en el esquema de Bolivia
    'tratamiento': 'SINTOMATICO', # OMS: no hay antiviral
    'fases': [ # OMS
      { 'nombre': 'Incubación', 'duracion': '3–6 DÍAS', 'dias': 5, 'sintomas': [], 'descripcion': 'El virus se multiplica en la sangre sin causar molestias.' },
      { 'nombre': 'Fase aguda', 'duracion': '3–4 DÍAS', 'dias': 4, 'sintomas': ['Fiebre', 'Dolor muscular', 'Dolor de cabeza', 'Náuseas'] },
      { 'nombre': 'Fase tóxica', 'duracion': '7–10 DÍAS', 'dias': 8, 'sintomas': ['Ictericia', 'Dolor abdominal', 'Sangrados', 'Falla renal'] }, # OMS: afecta a una pequeña parte; la mitad fallece
    ],
    'vectores': [
      {'nombre_cientifico': 'Haemagogus janthinomys', 'nombre_comun': 'Mosquito de la selva', 'transmision': 'PICADURA'},  # OMS/OPS: ciclo selvático
      {'nombre_cientifico': 'Sabethes chloropterus', 'nombre_comun': 'Mosquito Sabethes', 'transmision': 'PICADURA'},  # OPS: ciclo selvático
      {'nombre_cientifico': 'Aedes aegypti', 'nombre_comun': 'Mosquito del dengue', 'transmision': 'PICADURA'},  # OMS: ciclo urbano
    ],
  },
  # ---------------------------------------------------------------------------------------
  {
    'nombre': 'Leishmaniasis',
    'tipo': 'PARASITARIA', # OMS
    'agente_causal': 'Leishmania spp.', # OMS; en Bolivia predomina L. braziliensis (cutánea y mucosa) — VERIFICAR especie
    'vacuna': 'NO', # OMS: no hay vacuna para personas
    'tratamiento': 'SI', # OMS: antimoniales, anfotericina B o miltefosina
    'fases': [ # OMS
      { 'nombre': 'Incubación', 'duracion': 'SEMANAS A MESES', 'dias': 60, 'sintomas': [], 'descripcion': 'El parásito se multiplica en la piel sin causar molestias.' }, # VERIFICAR rango (2 semanas a 6 meses)
      { 'nombre': 'Lesión cutánea', 'duracion': 'MESES', 'dias': 180, 'sintomas': ['Pápula que se convierte en úlcera', 'Bordes elevados', 'No duele'] },
      { 'nombre': 'Forma mucosa', 'duracion': 'AÑOS DESPUÉS', 'dias': 1825, 'sintomas': ['Congestión y sangrado nasal', 'Destrucción del tabique', 'Lesiones en boca y garganta'] }, # VERIFICAR tiempo
    ],
    'vectores': [
      {'nombre_cientifico': 'Lutzomyia longipalpis', 'nombre_comun': 'Flebótomo', 'transmision': 'PICADURA'},  # OPS: vector de la forma visceral
      {'nombre_cientifico': 'Lutzomyia neivai', 'nombre_comun': 'Flebótomo', 'transmision': 'PICADURA'},  # OPS: forma cutánea — VERIFICAR en Bolivia
      {'nombre_cientifico': 'Lutzomyia cruzi', 'nombre_comun': 'Flebótomo', 'transmision': 'PICADURA'},  # OPS: forma visceral — VERIFICAR en Bolivia
    ],
  },
  # ---------------------------------------------------------------------------------------
  {
    'nombre': 'Fiebre manchada',
    'tipo': 'BACTERIANA', # OPS
    'agente_causal': 'Rickettsia rickettsii', # OPS: fiebre manchada de las Montañas Rocosas / brasileña
    'vacuna': 'NO', # OPS
    'tratamiento': 'SI', # OPS: doxiciclina
    'fases': [ # OPS — VERIFICAR
      { 'nombre': 'Incubación', 'duracion': '2–14 DÍAS', 'dias': 7, 'sintomas': [], 'descripcion': 'La bacteria se multiplica en el cuerpo sin causar molestias.' }, # VERIFICAR
      { 'nombre': 'Fase febril', 'duracion': '3–5 DÍAS', 'dias': 4, 'sintomas': ['Fiebre alta', 'Dolor de cabeza', 'Dolor muscular'] }, # VERIFICAR
      { 'nombre': 'Exantema y complicaciones', 'duracion': '1–2 SEMANAS', 'dias': 10, 'sintomas': ['Manchas rojas en la piel', 'Daño en órganos sin tratamiento'] }, # VERIFICAR
    ],
    'vectores': [
      {'nombre_cientifico': 'Amblyomma cajennense', 'nombre_comun': 'Garrapata estrella', 'transmision': 'PICADURA'},  # OPS: vector principal en Sudamérica
      {'nombre_cientifico': 'Amblyomma tigrinum', 'nombre_comun': 'Garrapata', 'transmision': 'PICADURA'},  # OPS: transmite Rickettsia parkeri — VERIFICAR
      {'nombre_cientifico': 'Rhipicephalus sanguineus', 'nombre_comun': 'Garrapata café del perro', 'transmision': 'PICADURA'},  # OPS
    ],
  },
  # ---------------------------------------------------------------------------------------
  {
    'nombre': 'Fiebre recurrente',
    'tipo': 'BACTERIANA', # OMS
    'agente_causal': 'Borrelia spp.', # OMS: la forma por garrapatas Ornithodoros
    'vacuna': 'NO', # OMS
    'tratamiento': 'SI', # OMS: antibióticos (doxiciclina, penicilina)
    'fases': [ # VERIFICAR
      { 'nombre': 'Incubación', 'duracion': '≈ 7 DÍAS', 'dias': 7, 'sintomas': [], 'descripcion': 'La bacteria se multiplica en el cuerpo sin causar molestias.' },
      { 'nombre': 'Episodio febril', 'duracion': '≈ 3 DÍAS', 'dias': 3, 'sintomas': ['Fiebre alta', 'Dolor de cabeza', 'Escalofríos'] },
      { 'nombre': 'Recaídas', 'duracion': 'SEMANAS', 'dias': 30, 'sintomas': ['Nuevos episodios de fiebre', 'Períodos sin fiebre entre ellos'] },
    ],
    'vectores': [
      {'nombre_cientifico': 'Ornithodoros sp.', 'nombre_comun': 'Garrapata blanda', 'transmision': 'PICADURA'},  # OMS
    ],
  },
  # ---------------------------------------------------------------------------------------
  {
    'nombre': 'Peste',
    'tipo': 'BACTERIANA', # OMS
    'agente_causal': 'Yersinia pestis', # OMS
    'vacuna': 'NO', # OMS: no hay vacuna de uso general — VERIFICAR
    'tratamiento': 'SI', # OMS: antibióticos (estreptomicina, gentamicina, doxiciclina)
    'fases': [ # OMS
      { 'nombre': 'Incubación', 'duracion': '1–7 DÍAS', 'dias': 4, 'sintomas': [], 'descripcion': 'La bacteria se multiplica en el cuerpo sin causar molestias.' },
      { 'nombre': 'Fase bubónica', 'duracion': 'DÍAS', 'dias': 5, 'sintomas': ['Fiebre', 'Bubones', 'Escalofríos', 'Debilidad'] },
      { 'nombre': 'Septicémica o neumónica', 'duracion': '1–3 DÍAS', 'dias': 2, 'sintomas': ['Tos con sangre', 'Dificultad para respirar', 'Choque'] }, # OMS: neumónica mortal en 18–24 h sin tratamiento
    ],
    'vectores': [
      {'nombre_cientifico': 'Xenopsylla cheopis', 'nombre_comun': 'Pulga de la rata', 'transmision': 'PICADURA'},  # OMS: vector principal
      {'nombre_cientifico': 'Pulex irritans', 'nombre_comun': 'Pulga humana', 'transmision': 'PICADURA'},  # OMS
    ],
  },
  # ---------------------------------------------------------------------------------------
  {
    'nombre': 'Ehrlichiosis',
    'tipo': 'BACTERIANA', # OPS
    'agente_causal': 'Ehrlichia spp.', # VERIFICAR especie en humanos (E. chaffeensis, E. canis)
    'vacuna': 'NO', # OPS
    'tratamiento': 'SI', # OPS: doxiciclina
    'fases': [ # VERIFICAR
      { 'nombre': 'Incubación', 'duracion': '1–2 SEMANAS', 'dias': 10, 'sintomas': [], 'descripcion': 'La bacteria se multiplica en el cuerpo sin causar molestias.' },
      { 'nombre': 'Fase febril', 'duracion': '1–2 SEMANAS', 'dias': 10, 'sintomas': ['Fiebre', 'Dolor de cabeza', 'Dolor muscular', 'Cansancio'] },
    ],
    'vectores': [
      {'nombre_cientifico': 'Rhipicephalus sanguineus', 'nombre_comun': 'Garrapata café del perro', 'transmision': 'PICADURA'},  # OPS — VERIFICAR transmisión a personas en Bolivia
    ],
  },
  # ---------------------------------------------------------------------------------------
  {
    'nombre': 'Oncocercosis',
    'tipo': 'PARASITARIA', # OMS
    'agente_causal': 'Onchocerca volvulus', # OMS
    'vacuna': 'NO', # OMS: en investigación, sin vacuna aprobada
    'tratamiento': 'SI', # OMS: ivermectina
    'fases': [ # OMS — VERIFICAR duraciones
      { 'nombre': 'Período prepatente', 'duracion': '1–2 AÑOS', 'dias': 450, 'sintomas': [], 'descripcion': 'Las larvas maduran bajo la piel hasta volverse gusanos adultos, sin causar molestias.' }, # VERIFICAR
      { 'nombre': 'Afección de la piel', 'duracion': 'AÑOS', 'dias': 1825, 'sintomas': ['Picazón intensa', 'Nódulos', 'Dermatitis'] },
      { 'nombre': 'Afección ocular', 'duracion': 'AÑOS A DÉCADAS', 'dias': 5475, 'sintomas': ['Lesiones en los ojos', 'Pérdida de visión', 'Ceguera'] },
    ],
    'vectores': [
      {'nombre_cientifico': 'Simulium sp.', 'nombre_comun': 'Mosca negra', 'transmision': 'PICADURA'},  # OMS
    ],
  },
]
