/**
 * Cómo se lee cada cifra de Gobserva Naturaleza: qué mide, con qué detalle y cuál es su límite. Lo usan la página
 * «Cómo leer los datos» y la ventana que se abre desde cada cifra. Sin dependencias de servidor.
 */
import type { ClaveProcedencia } from "./naturaleza-procedencia";

/** Qué mide cada cifra, con qué detalle, y qué no dice. Una entrada por clave de procedencia. */
export const LECTURA: Partial<Record<ClaveProcedencia, { mide: string; detalle: string; limite: string }>> = {
  alertas: { mide: "Puntos donde el satélite vio desaparecer bosque en el año en curso.", detalle: "Imágenes Landsat de 30 m. Geobosques las publica cada dos a cuatro semanas.", limite: "Una alerta es un punto, no una medida de hectáreas. Avisa pronto, pero no es la cifra anual definitiva." },
  "bosque-ha": { mide: "Las hectáreas de bosque húmedo amazónico perdidas cada año.", detalle: "Tabla oficial por departamento, de 2001 al último año cerrado.", limite: "No cuenta el bosque seco de la costa norte ni los bosques andinos. Un claro más chico que 30 m puede no contarse." },
  caminos: { mide: "Kilómetros de caminos nuevos abiertos dentro del bosque.", detalle: "Detectados por satélite, por año.", limite: "Un camino no es un delito: puede ser legal. Importa porque por ahí suelen entrar la tala y los cultivos." },
  focos: { mide: "Puntos calientes que ve el satélite: fuego o una superficie muy caliente.", detalle: "Sensor VIIRS, de 375 m, varias pasadas al día. La serie por años usa un solo satélite.", limite: "Un foco no es un incendio confirmado: muchas son quemas agrícolas. Con nubes, el satélite no ve." },
  "mineria-satelite": { mide: "Suelo removido por minería en la Amazonía, visto por un modelo en imágenes de satélite.", detalle: "Sentinel-2, de 10 m, por año desde 2018.", limite: "El satélite ve minería, no si es legal o ilegal." },
  "mineria-sitios": { mide: "Sitios de minería ilegal que el SERNANP registra en áreas protegidas y sus alrededores.", detalle: "Un punto por sitio, con su estado.", limite: "Es un registro de campo, no una detección por satélite: fuera de las áreas protegidas no hay." },
  reinfo: { mide: "Personas y empresas inscritas para formalizar su actividad minera.", detalle: "Registro del INGEMMET y el MINEM, por departamento.", limite: "Estar inscrito no prueba minería ilegal, ni da permiso para minar en cualquier lugar." },
  aportes: { mide: "Inscritos del REINFO que figuran como aportantes o candidatos en lo declarado a la ONPE.", detalle: "Cruce por número de documento, que nunca se publica. Las personas salen con un apellido tapado.", limite: "Sólo ve lo que los partidos declararon. El dinero no declarado no aparece." },
  areas: { mide: "Las áreas naturales protegidas y el bosque que el SERNANP ve perderse adentro.", detalle: "Límites oficiales; aquí, simplificados a unos 220 m para ubicar un punto.", limite: "El bosque perdido sólo se mide en las áreas que el SERNANP monitorea. Muy cerca del borde, «estás adentro» puede fallar." },
  especies: { mide: "Especies registradas por la gente, con foto y lugar.", detalle: "Observaciones confirmadas de iNaturalist. Las amenazadas llevan el lugar oscurecido a propósito.", limite: "Dice dónde hay gente mirando, no dónde vive la especie: un lugar sin registros no es un lugar sin animales." },
  "especies-oficial": { mide: "Cuántas especies de cada grupo se conocen en el país.", detalle: "Cifras del Ministerio del Ambiente, de 2019.", limite: "Es un inventario fechado: desde entonces se han descrito más especies." },
  sanciones: { mide: "Sanciones a empresas y organizaciones por faltas ambientales o forestales.", detalle: "Registros del OSINFOR, el SERFOR y el OEFA.", limite: "Sólo se nombran personas jurídicas. Una sanción puede estar apelada; el registro no siempre lo dice." },
  normas: { mide: "Normas del sector ambiente publicadas en El Peruano.", detalle: "Las de los últimos meses, con su enlace al diario.", limite: "No es todo el marco legal: es lo publicado recientemente." },
  metas: { mide: "Lo que el Perú prometió reducir de sus emisiones y cuánto emite.", detalle: "Compromisos ante la ONU y estimaciones internacionales.", limite: "Las emisiones son estimaciones con varios años de retraso." },
  votaciones: { mide: "Cómo votó cada congresista las leyes forestales y mineras.", detalle: "Tomado del acta de cada sesión del Pleno.", limite: "Sólo las leyes cargadas; un voto no explica sus razones." },
  territorios: { mide: "Las comunidades nativas y campesinas y las reservas para pueblos en aislamiento.", detalle: "Polígonos del registro del Ministerio de Cultura; las hectáreas se calculan de ese polígono.", limite: "Es un registro referencial y no constituye derechos. Sólo incluye las comunidades con polígono publicado." },
  "mar-manchas": { mide: "Posibles manchas de petróleo en el mar, vistas por un modelo en imágenes de radar.", detalle: "Radar Sentinel-1; sólo las de confianza alta con un posible origen cerca.", limite: "No son derrames confirmados. Si hay más cada año puede ser porque hay más satélites mirando." },
  "mar-barcos": { mide: "Horas de pesca estimadas por bandera, dentro y junto a las 200 millas.", detalle: "Un modelo lee la señal de posición de cada barco (AIS). Celdas de unos 11 km.", limite: "Un barco puede apagar su señal. La flota peruana usa sobre todo otro sistema y aquí se ve poco. Pescar fuera de las 200 millas es legal." },
  "mar-anchoveta": { mide: "Toneladas de anchoveta descargadas en cada puerto.", detalle: "Datos del Ministerio de la Producción, por puerto.", limite: "Es lo declarado en la descarga, no lo que hay en el mar." },
  "mar-temperatura": { mide: "La temperatura del agua en la orilla.", detalle: "Medida cada día en ocho laboratorios del IMARPE; aquí, el promedio de cada año.", limite: "Son pocos puntos de la costa, no todo el mar. Los años a medias no se muestran." },
};

