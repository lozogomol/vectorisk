/**
 * CATÁLOGO DE ENFERMEDADES TRANSMITIDAS POR VECTORES
 * La base de datos no tiene una tabla de enfermedades: cada vector guarda sus enfermedades
 * como texto (explorar_vectores.enfermedades + tipo_enfermedad). Este catálogo completa lo que
 * falta para /explorar-enfermedades: agente causal, transmisión, síntomas, ciclo, fases y
 * presencia por departamento. Si la enfermedad está en la base, el nombre y el tipo salen de ahí.
 *
 * Fuentes (cada dato lleva la suya en un comentario):
 *   OMS   = Organización Mundial de la Salud, notas descriptivas (who.int/es/news-room/fact-sheets)
 *   OPS   = Organización Panamericana de la Salud (paho.org/es/temas)
 *   MSyD  = Ministerio de Salud y Deportes de Bolivia (programas nacionales de Chagas,
 *           Leishmaniasis y Dengue/Arbovirosis)
 * "// VERIFICAR" = dato que no pude confirmar en esas fuentes; revisarlo antes de publicar.
 *
 * Niveles por departamento: 'endemico' | 'presencia' | 'sin-registro'.
 * Íconos del ciclo: claves de ICONOS_CICLO en explorar_enfermedades/vista_ciclo.jsx.
 */

export const DEPARTAMENTOS = ['Beni', 'Chuquisaca', 'Cochabamba', 'La Paz', 'Oruro', 'Pando', 'Potosí', 'Santa Cruz', 'Tarija'];

export const CATALOGO_ENFERMEDADES = [
  // ---------------------------------------------------------------------------------------
  {
    id: 'chagas',
    nombre: 'Chagas',
    tipo: 'Parasitaria', // OMS
    agente: 'Trypanosoma cruzi', // OMS
    transmision: 'Heces de vinchuca', // OMS: vectorial por heces/orina de triatominos; también transfusión, congénita, oral
    sintomas: [ // OMS: fase aguda casi siempre leve o sin síntomas
      'Fiebre',
      'Hinchazón del párpado (signo de Romaña)',
      'Lesión en la piel donde entró el parásito (chagoma)',
      'Ganglios inflamados',
      'Dolor de cabeza y muscular',
    ],
    ciclo: [ // OMS
      { icono: 'insecto', texto: 'La vinchuca\npica', detalle: 'La vinchuca se alimenta de sangre, por lo general de noche, mientras la persona duerme.' },
      { icono: 'gota', texto: 'Deja el parásito\nen sus heces', detalle: 'Al picar, defeca cerca de la herida. Sus heces llevan el parásito Trypanosoma cruzi.' },
      { icono: 'persona', texto: 'Entra al\nhumano', detalle: 'Al rascarse, la persona arrastra las heces a la herida, los ojos o la boca y el parásito entra al cuerpo.' },
      { icono: 'agudo', texto: 'Fase\naguda', detalle: 'El parásito se multiplica en las células. La fase aguda dura unos 2 meses y suele dar síntomas leves o ninguno.' },
      { icono: 'cronico', texto: 'Fase\ncrónica', detalle: 'El parásito queda en el corazón y el aparato digestivo. Hasta un 30 % desarrolla daño cardíaco y hasta un 10 % daño digestivo.' },
      { icono: 'ciclo', texto: 'La vinchuca\nse infecta', detalle: 'Una vinchuca sana se infecta al picar a una persona o un animal con el parásito, y el ciclo vuelve a empezar.' },
    ],
    fases: [ // OMS
      { nombre: 'Incubación', duracion: '1–2 SEMANAS', dias: 10, sintomas: ['Sin síntomas'] }, // VERIFICAR rango exacto de incubación vectorial
      { nombre: 'Fase aguda', duracion: '≈ 2 MESES', dias: 60, sintomas: ['Fiebre', 'Signo de Romaña', 'Chagoma', 'Ganglios inflamados'] },
      { nombre: 'Crónica indeterminada', duracion: 'AÑOS A DÉCADAS', dias: 3650, sintomas: ['Sin síntomas', 'El parásito sigue en el cuerpo'] },
      { nombre: 'Crónica sintomática', duracion: '10–30 AÑOS DESPUÉS', dias: 7300, sintomas: ['Arritmias e insuficiencia cardíaca', 'Megaesófago', 'Megacolon'] },
    ],
    departamentos: { // MSyD, Programa Nacional de Chagas: 6 departamentos endémicos
      Chuquisaca: { nivel: 'endemico', nota: 'Área endémica de Triatoma infestans.' },
      Cochabamba: { nivel: 'endemico', nota: 'Valles con presencia domiciliaria de vinchuca.' },
      'La Paz': { nivel: 'endemico', nota: 'Valles y provincias del sur del departamento.' },
      Potosí: { nivel: 'endemico', nota: 'Valles del norte y del sur del departamento.' },
      'Santa Cruz': { nivel: 'endemico', nota: 'Valles y Chaco cruceño.' },
      Tarija: { nivel: 'endemico', nota: 'Valles y Chaco tarijeño.' },
      Beni: { nivel: 'presencia', nota: 'Triatominos silvestres; transmisión domiciliaria baja.' }, // VERIFICAR
      Pando: { nivel: 'presencia', nota: 'Triatominos silvestres; transmisión domiciliaria baja.' }, // VERIFICAR
      Oruro: { nivel: 'sin-registro', nota: 'Altiplano sin transmisión vectorial establecida.' },
    },
  },
  // ---------------------------------------------------------------------------------------
  {
    id: 'dengue',
    nombre: 'Dengue',
    tipo: 'Viral', // OMS
    agente: 'Virus del dengue (DENV 1–4)', // OMS: flavivirus, 4 serotipos
    transmision: 'Picadura de Aedes', // OMS: Aedes aegypti (principal) y Aedes albopictus
    sintomas: [ // OMS
      'Fiebre alta (40 °C)',
      'Dolor de cabeza intenso',
      'Dolor detrás de los ojos',
      'Dolor muscular y articular',
      'Náuseas, vómitos y sarpullido',
    ],
    ciclo: [ // OMS / OPS
      { icono: 'insecto', texto: 'Pica a una persona\ncon el virus', detalle: 'La hembra de Aedes aegypti pica a una persona que tiene el virus en la sangre.' },
      { icono: 'microbio', texto: 'El virus se multiplica\nen el mosquito', detalle: 'El virus se replica en el mosquito durante unos 8 a 12 días. Después, el mosquito transmite el virus el resto de su vida.' },
      { icono: 'gota', texto: 'Pica a una\npersona sana', detalle: 'El mosquito infectado pica, sobre todo de día, e inyecta el virus con su saliva.' },
      { icono: 'persona', texto: 'Incubación', detalle: 'Pasan de 4 a 10 días sin síntomas mientras el virus se multiplica.' },
      { icono: 'agudo', texto: 'Fiebre y\nsíntomas', detalle: 'Fiebre alta de 2 a 7 días. Durante la fiebre, la persona puede infectar a otros mosquitos.' },
    ],
    fases: [ // OPS, guía de atención del dengue
      { nombre: 'Incubación', duracion: '4–10 DÍAS', dias: 7, sintomas: ['Sin síntomas'] },
      { nombre: 'Fase febril', duracion: '2–7 DÍAS', dias: 5, sintomas: ['Fiebre alta', 'Dolor de cabeza y detrás de los ojos', 'Dolor muscular', 'Sarpullido'] },
      { nombre: 'Fase crítica', duracion: '24–48 HORAS', dias: 2, sintomas: ['Dolor abdominal intenso', 'Vómitos persistentes', 'Sangrado de encías', 'Cansancio o inquietud'] },
      { nombre: 'Recuperación', duracion: '2–3 DÍAS', dias: 3, sintomas: ['Mejora del estado general', 'Vuelve el apetito', 'Puede haber picazón en la piel'] },
    ],
    departamentos: { // MSyD, Programa Nacional de Dengue: transmisión en tierras bajas
      'Santa Cruz': { nivel: 'endemico', nota: 'Concentra la mayor parte de los casos del país.' },
      Beni: { nivel: 'endemico', nota: 'Transmisión todos los años en época de lluvias.' },
      Pando: { nivel: 'endemico', nota: 'Transmisión todos los años en época de lluvias.' },
      Cochabamba: { nivel: 'presencia', nota: 'Trópico de Cochabamba.' },
      'La Paz': { nivel: 'presencia', nota: 'Yungas y norte de La Paz.' },
      Tarija: { nivel: 'presencia', nota: 'Chaco tarijeño (Yacuiba, Bermejo).' }, // VERIFICAR
      Chuquisaca: { nivel: 'presencia', nota: 'Chaco chuquisaqueño.' }, // VERIFICAR
      Oruro: { nivel: 'sin-registro', nota: 'Altura sin Aedes aegypti.' },
      Potosí: { nivel: 'sin-registro', nota: 'Altura sin Aedes aegypti.' },
    },
  },
  // ---------------------------------------------------------------------------------------
  {
    id: 'zika',
    nombre: 'Zika',
    tipo: 'Viral', // OMS
    agente: 'Virus del Zika', // OMS: flavivirus
    transmision: 'Picadura de Aedes', // OMS: también sexual, de madre a hijo y por transfusión
    sintomas: [ // OMS: la mayoría no tiene síntomas
      'Fiebre leve',
      'Sarpullido',
      'Conjuntivitis',
      'Dolor muscular y articular',
      'Malestar y dolor de cabeza',
    ],
    ciclo: [ // OMS
      { icono: 'insecto', texto: 'Pica a una persona\ncon el virus', detalle: 'El mosquito Aedes pica a una persona que tiene el virus en la sangre.' },
      { icono: 'microbio', texto: 'El virus se multiplica\nen el mosquito', detalle: 'El virus se replica en el mosquito durante unos días hasta llegar a su saliva.' }, // VERIFICAR duración
      { icono: 'gota', texto: 'Pica a una\npersona sana', detalle: 'El mosquito infectado pica, sobre todo de día, e inyecta el virus.' },
      { icono: 'persona', texto: 'Incubación', detalle: 'Pasan de 3 a 14 días sin síntomas.' },
      { icono: 'bebe', texto: 'Otras vías', detalle: 'También se transmite por vía sexual y de la madre al bebé durante el embarazo, con riesgo de microcefalia.' },
    ],
    fases: [ // OMS
      { nombre: 'Incubación', duracion: '3–14 DÍAS', dias: 8, sintomas: ['Sin síntomas'] },
      { nombre: 'Enfermedad', duracion: '2–7 DÍAS', dias: 5, sintomas: ['Fiebre leve', 'Sarpullido', 'Conjuntivitis', 'Dolor articular'] },
      { nombre: 'Recuperación', duracion: '≈ 1 SEMANA', dias: 7, sintomas: ['Desaparecen los síntomas'] }, // VERIFICAR
    ],
    departamentos: { // OPS / MSyD: mismas zonas que el dengue
      'Santa Cruz': { nivel: 'endemico', nota: 'Casos desde la epidemia de 2016.' }, // VERIFICAR
      Beni: { nivel: 'presencia', nota: 'Zona con Aedes aegypti.' }, // VERIFICAR
      Pando: { nivel: 'presencia', nota: 'Zona con Aedes aegypti.' }, // VERIFICAR
      Cochabamba: { nivel: 'presencia', nota: 'Trópico de Cochabamba.' }, // VERIFICAR
      'La Paz': { nivel: 'presencia', nota: 'Yungas y norte de La Paz.' }, // VERIFICAR
      Tarija: { nivel: 'sin-registro', nota: 'Sin casos confirmados conocidos.' }, // VERIFICAR
      Chuquisaca: { nivel: 'sin-registro', nota: 'Sin casos confirmados conocidos.' }, // VERIFICAR
      Oruro: { nivel: 'sin-registro', nota: 'Altura sin Aedes aegypti.' },
      Potosí: { nivel: 'sin-registro', nota: 'Altura sin Aedes aegypti.' },
    },
  },
  // ---------------------------------------------------------------------------------------
  {
    id: 'chikungunya',
    nombre: 'Chikungunya',
    tipo: 'Viral', // OMS
    agente: 'Virus chikungunya (CHIKV)', // OMS: alfavirus
    transmision: 'Picadura de Aedes', // OMS
    sintomas: [ // OMS
      'Fiebre alta repentina',
      'Dolor intenso en las articulaciones',
      'Hinchazón de articulaciones',
      'Dolor muscular y de cabeza',
      'Sarpullido',
    ],
    ciclo: [ // OMS
      { icono: 'insecto', texto: 'Pica a una persona\ncon el virus', detalle: 'El mosquito Aedes pica a una persona que tiene el virus en la sangre.' },
      { icono: 'microbio', texto: 'El virus se multiplica\nen el mosquito', detalle: 'El virus se replica en el mosquito hasta llegar a sus glándulas salivales.' },
      { icono: 'gota', texto: 'Pica a una\npersona sana', detalle: 'El mosquito infectado pica, sobre todo de día, e inyecta el virus.' },
      { icono: 'persona', texto: 'Incubación', detalle: 'Los síntomas aparecen de 4 a 8 días después de la picadura (de 2 a 12 días).' },
      { icono: 'hueso', texto: 'Dolor\narticular', detalle: 'El dolor de las articulaciones puede durar semanas, meses o incluso años.' },
    ],
    fases: [ // OMS
      { nombre: 'Incubación', duracion: '4–8 DÍAS', dias: 6, sintomas: ['Sin síntomas'] },
      { nombre: 'Fase aguda', duracion: '≈ 1 SEMANA', dias: 7, sintomas: ['Fiebre alta', 'Dolor articular intenso', 'Sarpullido'] }, // VERIFICAR duración
      { nombre: 'Fase crónica', duracion: 'MESES A AÑOS', dias: 365, sintomas: ['Dolor e hinchazón articular persistente', 'Cansancio'] },
    ],
    departamentos: { // OPS / MSyD
      'Santa Cruz': { nivel: 'endemico', nota: 'Brotes desde 2015.' }, // VERIFICAR
      Beni: { nivel: 'presencia', nota: 'Zona con Aedes aegypti.' }, // VERIFICAR
      Pando: { nivel: 'presencia', nota: 'Zona con Aedes aegypti.' }, // VERIFICAR
      Cochabamba: { nivel: 'presencia', nota: 'Trópico de Cochabamba.' }, // VERIFICAR
      'La Paz': { nivel: 'presencia', nota: 'Yungas y norte de La Paz.' }, // VERIFICAR
      Tarija: { nivel: 'presencia', nota: 'Chaco tarijeño.' }, // VERIFICAR
      Chuquisaca: { nivel: 'sin-registro', nota: 'Sin casos confirmados conocidos.' }, // VERIFICAR
      Oruro: { nivel: 'sin-registro', nota: 'Altura sin Aedes aegypti.' },
      Potosí: { nivel: 'sin-registro', nota: 'Altura sin Aedes aegypti.' },
    },
  },
  // ---------------------------------------------------------------------------------------
  {
    id: 'fiebre-amarilla',
    nombre: 'Fiebre amarilla',
    tipo: 'Viral', // OMS
    agente: 'Virus de la fiebre amarilla', // OMS: flavivirus
    transmision: 'Picadura de mosquito', // OMS: Aedes (urbano), Haemagogus y Sabethes (selvático)
    sintomas: [ // OMS
      'Fiebre',
      'Dolor muscular, sobre todo de espalda',
      'Dolor de cabeza',
      'Náuseas y vómitos',
      'Color amarillo de piel y ojos (fase tóxica)',
    ],
    ciclo: [ // OMS: ciclos selvático, intermedio y urbano
      { icono: 'arbol', texto: 'Ciclo en\nla selva', detalle: 'El virus circula entre monos y mosquitos de la selva (Haemagogus y Sabethes).' },
      { icono: 'insecto', texto: 'Pica a\nuna persona', detalle: 'Una persona que entra a la selva es picada por un mosquito infectado.' },
      { icono: 'persona', texto: 'Incubación', detalle: 'Pasan de 3 a 6 días sin síntomas.' },
      { icono: 'agudo', texto: 'Fase\naguda', detalle: 'Fiebre, dolor muscular y de cabeza. La mayoría mejora en 3 o 4 días.' },
      { icono: 'casa', texto: 'Ciclo\nurbano', detalle: 'Si la persona llega a una ciudad, Aedes aegypti puede picarla y transmitir el virus de persona a persona.' },
    ],
    fases: [ // OMS
      { nombre: 'Incubación', duracion: '3–6 DÍAS', dias: 5, sintomas: ['Sin síntomas'] },
      { nombre: 'Fase aguda', duracion: '3–4 DÍAS', dias: 4, sintomas: ['Fiebre', 'Dolor muscular', 'Dolor de cabeza', 'Náuseas'] },
      { nombre: 'Fase tóxica', duracion: '7–10 DÍAS', dias: 8, sintomas: ['Ictericia', 'Dolor abdominal', 'Sangrados', 'Falla renal'] }, // OMS: afecta a una pequeña parte; la mitad fallece
    ],
    departamentos: { // OMS / OPS: zona enzoótica amazónica de Bolivia (mapa de riesgo de vacunación)
      'La Paz': { nivel: 'endemico', nota: 'Yungas y norte de La Paz (zona enzoótica).' },
      Cochabamba: { nivel: 'endemico', nota: 'Trópico de Cochabamba (zona enzoótica).' },
      'Santa Cruz': { nivel: 'endemico', nota: 'Zona enzoótica del norte y oeste.' },
      Beni: { nivel: 'endemico', nota: 'Zona enzoótica amazónica.' },
      Pando: { nivel: 'endemico', nota: 'Zona enzoótica amazónica.' },
      Chuquisaca: { nivel: 'presencia', nota: 'Zonas bajas con recomendación de vacuna.' }, // VERIFICAR
      Tarija: { nivel: 'presencia', nota: 'Zonas bajas con recomendación de vacuna.' }, // VERIFICAR
      Oruro: { nivel: 'sin-registro', nota: 'Altura sin transmisión.' },
      Potosí: { nivel: 'sin-registro', nota: 'Altura sin transmisión.' },
    },
  },
  // ---------------------------------------------------------------------------------------
  {
    id: 'leishmaniasis',
    nombre: 'Leishmaniasis',
    tipo: 'Parasitaria', // OMS
    agente: 'Leishmania spp.', // OMS; en Bolivia predomina L. braziliensis (cutánea y mucosa) — VERIFICAR especie
    transmision: 'Picadura de flebótomo', // OMS: hembra de flebótomo (Lutzomyia en América)
    sintomas: [ // OMS: en Bolivia predominan las formas cutánea y mucosa
      'Úlcera en la piel que no duele',
      'Bordes elevados en la lesión',
      'Ganglios inflamados cerca de la úlcera',
      'Lesiones en nariz y boca (forma mucosa)',
      'Cicatriz al curar',
    ],
    ciclo: [ // OMS
      { icono: 'insecto', texto: 'El flebótomo\npica', detalle: 'La hembra del flebótomo pica al atardecer o de noche e inyecta el parásito en su forma promastigote.' },
      { icono: 'microbio', texto: 'Entra en las\ncélulas', detalle: 'Las células de defensa (macrófagos) atrapan al parásito, que se transforma en amastigote y se multiplica dentro de ellas.' },
      { icono: 'persona', texto: 'Lesión en\nla piel', detalle: 'Semanas o meses después aparece una úlcera en la zona de la picadura.' },
      { icono: 'animal', texto: 'Reservorios', detalle: 'Animales silvestres y domésticos (roedores, perros) también llevan el parásito.' }, // VERIFICAR reservorios en Bolivia
      { icono: 'ciclo', texto: 'El flebótomo\nse infecta', detalle: 'Un flebótomo sano se infecta al picar a una persona o un animal con el parásito, y el ciclo vuelve a empezar.' },
    ],
    fases: [ // OMS
      { nombre: 'Incubación', duracion: 'SEMANAS A MESES', dias: 60, sintomas: ['Sin síntomas'] }, // VERIFICAR rango (2 semanas a 6 meses)
      { nombre: 'Lesión cutánea', duracion: 'MESES', dias: 180, sintomas: ['Pápula que se convierte en úlcera', 'Bordes elevados', 'No duele'] },
      { nombre: 'Forma mucosa', duracion: 'AÑOS DESPUÉS', dias: 1825, sintomas: ['Congestión y sangrado nasal', 'Destrucción del tabique', 'Lesiones en boca y garganta'] }, // VERIFICAR tiempo
    ],
    departamentos: { // MSyD, Programa Nacional de Leishmaniasis — VERIFICAR niveles por departamento
      'La Paz': { nivel: 'endemico', nota: 'Yungas y norte de La Paz, con el mayor número de casos.' },
      Beni: { nivel: 'endemico', nota: 'Zona amazónica.' },
      Pando: { nivel: 'endemico', nota: 'Zona amazónica.' },
      'Santa Cruz': { nivel: 'presencia', nota: 'Zonas boscosas del norte.' }, // VERIFICAR
      Cochabamba: { nivel: 'presencia', nota: 'Trópico de Cochabamba (Chapare).' }, // VERIFICAR
      Tarija: { nivel: 'presencia', nota: 'Casos esporádicos en zonas bajas.' }, // VERIFICAR
      Chuquisaca: { nivel: 'sin-registro', nota: 'Sin casos frecuentes conocidos.' }, // VERIFICAR
      Oruro: { nivel: 'sin-registro', nota: 'Altiplano sin flebótomos.' },
      Potosí: { nivel: 'sin-registro', nota: 'Altiplano sin flebótomos.' },
    },
  },
  // ---------------------------------------------------------------------------------------
  {
    id: 'fiebre-manchada',
    nombre: 'Fiebre manchada',
    tipo: 'Bacteriana', // OPS
    agente: 'Rickettsia rickettsii', // OPS (fiebre manchada de las Montañas Rocosas / brasileña)
    transmision: 'Picadura de garrapata', // OPS: Amblyomma y Rhipicephalus
    sintomas: [ // OPS
      'Fiebre alta',
      'Dolor de cabeza intenso',
      'Manchas rojas en la piel (muñecas y tobillos)',
      'Dolor muscular',
      'Náuseas y vómitos',
    ],
    ciclo: [ // OPS — VERIFICAR detalles del ciclo
      { icono: 'insecto', texto: 'La garrapata\nse fija', detalle: 'La garrapata infectada se fija a la piel y se alimenta durante horas.' },
      { icono: 'gota', texto: 'Pasa la\nbacteria', detalle: 'La bacteria pasa a la sangre con la saliva de la garrapata.' },
      { icono: 'persona', texto: 'Incubación', detalle: 'Los síntomas aparecen de 2 a 14 días después.' }, // VERIFICAR
      { icono: 'agudo', texto: 'Fiebre y\nmanchas', detalle: 'La bacteria daña los vasos sanguíneos: fiebre alta y manchas en la piel. Sin tratamiento puede ser mortal.' },
      { icono: 'animal', texto: 'Animales y\ngarrapatas', detalle: 'Perros, caballos y capibaras mantienen garrapatas infectadas. La garrapata pasa la bacteria a sus huevos.' }, // VERIFICAR
    ],
    fases: [ // OPS — VERIFICAR
      { nombre: 'Incubación', duracion: '2–14 DÍAS', dias: 7, sintomas: ['Sin síntomas'] }, // VERIFICAR
      { nombre: 'Fase febril', duracion: '3–5 DÍAS', dias: 4, sintomas: ['Fiebre alta', 'Dolor de cabeza', 'Dolor muscular'] }, // VERIFICAR
      { nombre: 'Exantema y complicaciones', duracion: '1–2 SEMANAS', dias: 10, sintomas: ['Manchas rojas en la piel', 'Daño en órganos sin tratamiento'] }, // VERIFICAR
    ],
    departamentos: Object.fromEntries(DEPARTAMENTOS.map((d) => [d, { nivel: 'sin-registro', nota: 'Sin registro oficial de casos humanos.' }])), // VERIFICAR
  },
  // ---------------------------------------------------------------------------------------
  {
    id: 'fiebre-recurrente',
    nombre: 'Fiebre recurrente',
    tipo: 'Bacteriana', // OMS
    agente: 'Borrelia spp.', // OMS: la forma por garrapatas Ornithodoros
    transmision: 'Picadura de garrapata blanda', // OMS
    sintomas: [ // OMS — VERIFICAR
      'Fiebre que va y vuelve',
      'Dolor de cabeza',
      'Dolor muscular y articular',
      'Escalofríos',
      'Náuseas',
    ],
    ciclo: [ // VERIFICAR todo el ciclo
      { icono: 'insecto', texto: 'La garrapata\npica de noche', detalle: 'La garrapata blanda pica de noche durante pocos minutos; muchas veces la picadura pasa desapercibida.' },
      { icono: 'gota', texto: 'Pasa la\nbacteria', detalle: 'La bacteria Borrelia pasa a la sangre con la saliva de la garrapata.' },
      { icono: 'agudo', texto: 'Episodio de\nfiebre', detalle: 'Fiebre alta de unos 3 días que termina de golpe.' },
      { icono: 'ciclo', texto: 'Recaídas', detalle: 'La bacteria cambia sus proteínas de superficie y la fiebre vuelve varias veces.' },
      { icono: 'rata', texto: 'Roedores', detalle: 'Los roedores mantienen la bacteria, y la garrapata la pasa a sus huevos.' },
    ],
    fases: [ // VERIFICAR
      { nombre: 'Incubación', duracion: '≈ 7 DÍAS', dias: 7, sintomas: ['Sin síntomas'] },
      { nombre: 'Episodio febril', duracion: '≈ 3 DÍAS', dias: 3, sintomas: ['Fiebre alta', 'Dolor de cabeza', 'Escalofríos'] },
      { nombre: 'Recaídas', duracion: 'SEMANAS', dias: 30, sintomas: ['Nuevos episodios de fiebre', 'Períodos sin fiebre entre ellos'] },
    ],
    departamentos: Object.fromEntries(DEPARTAMENTOS.map((d) => [d, { nivel: 'sin-registro', nota: 'Sin registro oficial de casos recientes.' }])), // VERIFICAR
  },
  // ---------------------------------------------------------------------------------------
  {
    id: 'peste',
    nombre: 'Peste',
    tipo: 'Bacteriana', // OMS
    agente: 'Yersinia pestis', // OMS
    transmision: 'Picadura de pulga', // OMS: también contacto con animales y, la neumónica, por el aire
    sintomas: [ // OMS
      'Fiebre repentina y escalofríos',
      'Ganglios inflamados y dolorosos (bubones)',
      'Dolor de cabeza y del cuerpo',
      'Debilidad',
      'Tos con sangre (forma neumónica)',
    ],
    ciclo: [ // OMS
      { icono: 'rata', texto: 'Roedores\nsilvestres', detalle: 'La bacteria circula entre roedores silvestres y sus pulgas.' },
      { icono: 'insecto', texto: 'La pulga\nse infecta', detalle: 'La pulga se infecta al picar a un roedor enfermo.' },
      { icono: 'gota', texto: 'Pica a\nuna persona', detalle: 'La pulga infectada pica a una persona y le pasa la bacteria.' },
      { icono: 'agudo', texto: 'Peste\nbubónica', detalle: 'De 1 a 7 días después: fiebre y ganglios inflamados y dolorosos (bubones).' },
      { icono: 'persona', texto: 'Peste\nneumónica', detalle: 'Si llega a los pulmones, se contagia de persona a persona por el aire. Es la forma más grave.' },
    ],
    fases: [ // OMS
      { nombre: 'Incubación', duracion: '1–7 DÍAS', dias: 4, sintomas: ['Sin síntomas'] },
      { nombre: 'Fase bubónica', duracion: 'DÍAS', dias: 5, sintomas: ['Fiebre', 'Bubones', 'Escalofríos', 'Debilidad'] },
      { nombre: 'Septicémica o neumónica', duracion: '1–3 DÍAS', dias: 2, sintomas: ['Tos con sangre', 'Dificultad para respirar', 'Choque'] }, // OMS: neumónica mortal en 18–24 h sin tratamiento
    ],
    departamentos: {
      ...Object.fromEntries(DEPARTAMENTOS.map((d) => [d, { nivel: 'sin-registro', nota: 'Sin focos naturales conocidos.' }])), // VERIFICAR
      'La Paz': { nivel: 'presencia', nota: 'Foco natural en Apolo (provincia Franz Tamayo); brote en 2010.' }, // OPS
    },
  },
  // ---------------------------------------------------------------------------------------
  {
    id: 'ehrlichiosis',
    nombre: 'Ehrlichiosis',
    tipo: 'Bacteriana', // OPS
    agente: 'Ehrlichia spp.', // VERIFICAR especie en humanos (E. chaffeensis, E. canis)
    transmision: 'Picadura de garrapata', // OPS
    sintomas: [ // VERIFICAR
      'Fiebre',
      'Dolor de cabeza',
      'Dolor muscular',
      'Cansancio',
      'Náuseas',
    ],
    ciclo: [ // VERIFICAR todo el ciclo
      { icono: 'animal', texto: 'Perros\ninfectados', detalle: 'Los perros son el principal reservorio de Ehrlichia canis.' },
      { icono: 'insecto', texto: 'La garrapata\nse infecta', detalle: 'La garrapata marrón del perro se infecta al alimentarse de un perro enfermo.' },
      { icono: 'gota', texto: 'Pica a\nuna persona', detalle: 'La garrapata infectada puede picar a una persona y pasarle la bacteria.' },
      { icono: 'microbio', texto: 'Infecta los\nglóbulos blancos', detalle: 'La bacteria vive dentro de los glóbulos blancos.' },
      { icono: 'agudo', texto: 'Fiebre', detalle: 'Fiebre y malestar de 1 a 2 semanas después de la picadura.' },
    ],
    fases: [ // VERIFICAR
      { nombre: 'Incubación', duracion: '1–2 SEMANAS', dias: 10, sintomas: ['Sin síntomas'] },
      { nombre: 'Fase febril', duracion: '1–2 SEMANAS', dias: 10, sintomas: ['Fiebre', 'Dolor de cabeza', 'Dolor muscular', 'Cansancio'] },
    ],
    departamentos: Object.fromEntries(DEPARTAMENTOS.map((d) => [d, { nivel: 'sin-registro', nota: 'Sin registro oficial de casos humanos.' }])), // VERIFICAR
  },
  // ---------------------------------------------------------------------------------------
  {
    id: 'oncocercosis',
    nombre: 'Oncocercosis',
    tipo: 'Parasitaria', // OMS
    agente: 'Onchocerca volvulus', // OMS
    transmision: 'Picadura de mosca negra', // OMS: Simulium
    sintomas: [ // OMS
      'Picazón intensa',
      'Nódulos bajo la piel',
      'Cambios en la piel',
      'Lesiones en los ojos',
      'Ceguera (ceguera de los ríos)',
    ],
    ciclo: [ // OMS
      { icono: 'insecto', texto: 'La mosca negra\npica', detalle: 'La mosca negra, que se cría en ríos de corriente rápida, pica e inyecta larvas del gusano.' },
      { icono: 'gusano', texto: 'Gusanos\nadultos', detalle: 'Las larvas se convierten en gusanos adultos dentro de nódulos bajo la piel, donde viven hasta 15 años.' },
      { icono: 'microbio', texto: 'Microfilarias', detalle: 'Las hembras liberan millones de microfilarias que se mueven por la piel y los ojos.' },
      { icono: 'ojo', texto: 'Piel y\nojos', detalle: 'Las microfilarias causan picazón intensa, daño en la piel y, con los años, ceguera.' },
      { icono: 'ciclo', texto: 'La mosca\nse infecta', detalle: 'Una mosca sana se infecta al picar a una persona con microfilarias, y el ciclo vuelve a empezar.' },
    ],
    fases: [ // OMS — VERIFICAR duraciones
      { nombre: 'Período prepatente', duracion: '1–2 AÑOS', dias: 450, sintomas: ['Sin síntomas', 'Los gusanos maduran'] }, // VERIFICAR
      { nombre: 'Afección de la piel', duracion: 'AÑOS', dias: 1825, sintomas: ['Picazón intensa', 'Nódulos', 'Dermatitis'] },
      { nombre: 'Afección ocular', duracion: 'AÑOS A DÉCADAS', dias: 5475, sintomas: ['Lesiones en los ojos', 'Pérdida de visión', 'Ceguera'] },
    ],
    departamentos: Object.fromEntries(DEPARTAMENTOS.map((d) => [d, { nivel: 'sin-registro', nota: 'Bolivia no tiene focos; en América solo persiste en la zona yanomami de Venezuela y Brasil.' }])), // OPS
  },
];

const normalizar = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
const aId = (nombre) => normalizar(nombre).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Enfermedad vacía para una que está en la base pero no en el catálogo. */
const enfermedadMinima = (nombre, tipo) => ({
  id: aId(nombre), nombre, tipo: tipo || '', agente: '', transmision: '', sintomas: [], ciclo: [], fases: [], departamentos: {},
});

/**
 * Lista de enfermedades para /explorar-enfermedades: las de la base de datos (texto de cada vector)
 * más las del catálogo. Si está en la base, el nombre y el tipo salen de ahí.
 */
export function listaEnfermedades(vectoresBD = []) {
  const deLaBase = new Map();
  vectoresBD.forEach((v) => {
    const nombres = String(v.enfermedades || '').split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean);
    const tipos = String(v.tipo_enfermedad || '').split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean);
    nombres.forEach((n, i) => {
      if (!deLaBase.has(aId(n))) deLaBase.set(aId(n), { nombre: n, tipo: tipos[i] || tipos[0] || '' });
    });
  });
  const lista = CATALOGO_ENFERMEDADES.map((e) => {
    const bd = deLaBase.get(e.id);
    deLaBase.delete(e.id);
    return bd ? { ...e, nombre: bd.nombre, tipo: bd.tipo || e.tipo, enBase: true } : { ...e, enBase: false };
  });
  deLaBase.forEach((bd) => lista.push({ ...enfermedadMinima(bd.nombre, bd.tipo), enBase: true }));
  return lista;
}

/** ¿El texto de enfermedades de un vector (o del catálogo) menciona esta enfermedad? */
export const mencionaEnfermedad = (texto, enfermedad) => String(texto || '').split(/[\n,;]+/).some((n) => aId(n) === enfermedad.id);
