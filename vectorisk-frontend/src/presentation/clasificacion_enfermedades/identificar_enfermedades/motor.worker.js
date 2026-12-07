/**
 * Corre el motor (motor.js) fuera del hilo principal: elegir cada pregunta simula SÍ y NO de
 * todas las preguntas con los 100 árboles (unos 40–60 ms), y así la esfera nunca se traba.
 * El modelo (JSON de ~100 KB comprimido) se descarga solo aquí, al entrar a la página.
 */
import datos from './modelo_enfermedades.json';
import { crearMotor, siguientePaso } from './motor';

const motor = crearMotor(datos);

self.onmessage = ({ data: { id, respuestas, orden } }) => {
  try {
    const paso = siguientePaso(motor, respuestas, orden);
    self.postMessage({ id, paso, clases: motor.clases });
  } catch (e) {
    self.postMessage({ id, error: String(e?.message || e) });
  }
};
