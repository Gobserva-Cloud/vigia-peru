/**
 * El detalle de las leyes clave de Gobserva Naturaleza (la página /normas/ley/[clave]): qué dice cada una en puntos, su
 * línea de tiempo (qué había antes, qué la reglamentó, qué la cambió) y con qué normas y entidades se conecta. Hechos
 * públicos y fechados; lo que dice cada artículo se resume en sencillo y manda siempre el texto oficial, que se enlaza.
 * Las fechas de las votaciones de la Ley 31973 salen de las actas del Pleno (data/naturaleza/votaciones.json).
 */
export interface Hito {
  fecha: string; // «1997», «2001-06-26»
  titulo: string;
  texto: string;
  /** «antes» (lo que había), «ley» (esta norma), «despues» (reglamentos y cambios), «conflicto». */
  tipo: "antes" | "ley" | "despues" | "conflicto";
}
export interface Nodo {
  nombre: string;
  /** «norma» u «entidad». */
  clase: "norma" | "entidad";
  /** Cómo se relaciona con la ley: «la reglamenta», «crea». */
  relacion: string;
  /** Si es otra ley clave con página propia, su clave. */
  clave?: string;
}
export interface DetalleLey {
  clave: string;
  /** El número tal como está en metas.json («Ley 26834»). */
  numero: string;
  en_breve: string;
  claves: { titulo: string; texto: string }[];
  hitos: Hito[];
  red: Nodo[];
  /** Qué sección del sitio muestra hoy lo que esta ley regula. */
  en_los_datos: { ruta: string; texto: string }[];
}

export const claveDeLey = (numero: string) =>
  numero
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export const LEYES_DETALLE: DetalleLey[] = [
  {
    clave: "ley-26834",
    numero: "Ley 26834",
    en_breve: "Es la ley que dice qué es un área natural protegida en el Perú, qué categorías hay, quién las administra y qué se puede hacer dentro de cada una.",
    claves: [
      { titulo: "Patrimonio de la Nación", texto: "Las áreas protegidas son de todos los peruanos y su condición natural se mantiene a perpetuidad (artículo 1)." },
      { titulo: "Tres niveles", texto: "Hay áreas de administración nacional (el SINANPE), áreas de conservación regional y áreas de conservación privada (artículo 3)." },
      { titulo: "Uso indirecto o directo", texto: "En parques y santuarios no se extrae nada; en reservas, refugios, bosques de protección y cotos se puede aprovechar con reglas (artículos 21 y 22)." },
      { titulo: "Plan maestro y zonificación", texto: "Cada área tiene un plan maestro que la divide en zonas, desde la de protección estricta hasta la de uso especial (artículos 20 y 23)." },
      { titulo: "Zona de amortiguamiento", texto: "La franja que rodea al área: lo que se haga ahí no debe poner en riesgo lo protegido (artículo 25)." },
      { titulo: "Participación", texto: "Cada área puede tener un comité de gestión con vecinos, comunidades y autoridades locales (artículo 15)." },
    ],
    hitos: [
      { fecha: "1961", titulo: "Primer parque nacional", texto: "Se crea el Parque Nacional de Cutervo, en Cajamarca, el primero del país.", tipo: "antes" },
      { fecha: "1990", titulo: "Nace el SINANPE", texto: "El Decreto Supremo 010-90-AG reúne las áreas en un solo sistema nacional.", tipo: "antes" },
      { fecha: "1993", titulo: "La Constitución", texto: "El artículo 68 obliga al Estado a promover la conservación de la diversidad biológica y de las áreas naturales protegidas.", tipo: "antes" },
      { fecha: "1997-07-04", titulo: "Se publica la Ley 26834", texto: "Fija las categorías, los niveles de administración y los instrumentos de gestión.", tipo: "ley" },
      { fecha: "2001", titulo: "Su reglamento", texto: "El Decreto Supremo 038-2001-AG detalla cómo se crean, zonifican y manejan las áreas.", tipo: "despues" },
      { fecha: "2008", titulo: "Se crea el SERNANP", texto: "El Decreto Legislativo 1013 crea el Ministerio del Ambiente y, dentro de él, el servicio que hoy administra las áreas nacionales.", tipo: "despues" },
      { fecha: "2009", titulo: "Plan Director", texto: "El Decreto Supremo 016-2009-MINAM actualiza el plan que orienta todo el sistema.", tipo: "despues" },
    ],
    red: [
      { nombre: "Constitución, artículo 68", clase: "norma", relacion: "le da sustento" },
      { nombre: "D.S. 038-2001-AG", clase: "norma", relacion: "la reglamenta" },
      { nombre: "D.L. 1013", clase: "norma", relacion: "crea al SERNANP" },
      { nombre: "Ley 29763, Forestal", clase: "norma", relacion: "rige el bosque fuera de las áreas", clave: "ley-29763" },
      { nombre: "SERNANP", clase: "entidad", relacion: "administra las áreas nacionales" },
      { nombre: "Gobiernos regionales", clase: "entidad", relacion: "administran las áreas regionales" },
      { nombre: "Comités de gestión", clase: "entidad", relacion: "participan en cada área" },
    ],
    en_los_datos: [
      { ruta: "/areas-protegidas", texto: "Las áreas protegidas en el mapa, con lo que pasa dentro de cada una" },
      { ruta: "/mineria-ilegal", texto: "Los sitios de minería ilegal dentro de áreas protegidas" },
    ],
  },
  {
    clave: "ley-29763",
    numero: "Ley 29763",
    en_breve: "Es la ley que ordena cómo se usan y se protegen los bosques y la fauna silvestre del Perú: quién manda, qué permisos existen y qué está prohibido.",
    claves: [
      { titulo: "Crea el SERFOR", texto: "Una autoridad nacional forestal y de fauna silvestre, y un sistema que reúne a las entidades del sector (SINAFOR)." },
      { titulo: "Zonificación forestal", texto: "Antes de dar permisos, hay que definir qué tierras son bosque de producción, de protección o de otro tipo." },
      { titulo: "Títulos habilitantes", texto: "Nadie aprovecha el bosque sin una concesión, un permiso o una autorización, y con un plan de manejo." },
      { titulo: "No al cambio de uso", texto: "En tierras de aptitud forestal o de protección, con bosque o sin él, está prohibido cambiar el uso a agricultura (artículo 37)." },
      { titulo: "Comunidades", texto: "Reconoce el manejo forestal comunitario y exige respetar los derechos de los pueblos indígenas." },
      { titulo: "Quién supervisa", texto: "El OSINFOR supervisa los títulos habilitantes; los gobiernos regionales los otorgan y controlan en su territorio." },
    ],
    hitos: [
      { fecha: "1975", titulo: "Primera ley forestal moderna", texto: "El Decreto Ley 21147 regula los bosques y la fauna silvestre.", tipo: "antes" },
      { fecha: "2000", titulo: "Ley 27308", texto: "Introduce las concesiones forestales por concurso público.", tipo: "antes" },
      { fecha: "2008", titulo: "Decreto Legislativo 1090", texto: "Una nueva ley forestal dictada sin consultar a los pueblos indígenas.", tipo: "conflicto" },
      { fecha: "2009", titulo: "Bagua y la derogatoria", texto: "Tras las protestas amazónicas y los hechos de Bagua, el Congreso deroga el Decreto Legislativo 1090.", tipo: "conflicto" },
      { fecha: "2011-07-21", titulo: "Se aprueba la Ley 29763", texto: "Es la primera ley forestal que pasó por un proceso de consulta con organizaciones indígenas.", tipo: "ley" },
      { fecha: "2015", titulo: "Sus cuatro reglamentos", texto: "Los Decretos Supremos 018, 019, 020 y 021-2015-MINAGRI la ponen en vigor por completo.", tipo: "despues" },
      { fecha: "2024-01-11", titulo: "La Ley 31973 la modifica", texto: "Cambia las reglas de zonificación y de cambio de uso para predios con actividad agropecuaria.", tipo: "conflicto" },
    ],
    red: [
      { nombre: "Ley 27308", clase: "norma", relacion: "la reemplazó" },
      { nombre: "Reglamentos de 2015", clase: "norma", relacion: "la reglamentan" },
      { nombre: "Ley 31973", clase: "norma", relacion: "la modifica", clave: "ley-31973" },
      { nombre: "Ley 26834, Áreas protegidas", clase: "norma", relacion: "rige dentro de las áreas", clave: "ley-26834" },
      { nombre: "SERFOR", clase: "entidad", relacion: "autoridad nacional, la crea" },
      { nombre: "OSINFOR", clase: "entidad", relacion: "supervisa los permisos" },
      { nombre: "Gobiernos regionales", clase: "entidad", relacion: "otorgan los permisos" },
    ],
    en_los_datos: [
      { ruta: "/deforestacion", texto: "Dónde se pierde bosque hoy, por región y distrito" },
      { ruta: "/quien-incumple", texto: "Las sanciones del OSINFOR y el registro de infractores del SERFOR" },
    ],
  },
  {
    clave: "ley-30754",
    numero: "Ley 30754",
    en_breve: "Es la ley que obliga al Estado, en todos sus niveles, a planificar, ejecutar y reportar lo que hace frente al cambio climático.",
    claves: [
      { titulo: "El MINAM es la autoridad", texto: "El Ministerio del Ambiente conduce la política de cambio climático y coordina con los demás sectores." },
      { titulo: "Todos los niveles", texto: "Ministerios, gobiernos regionales y municipios deben incluir el cambio climático en sus planes y presupuestos." },
      { titulo: "Las NDC", texto: "Las metas que el Perú presenta a la ONU son obligatorias para el Estado y se deben medir y reportar." },
      { titulo: "Mitigar y adaptarse", texto: "Hay que reducir emisiones y, a la vez, preparar al país para los efectos que ya llegan." },
      { titulo: "Participación", texto: "Reconoce el aporte de los pueblos indígenas y pide enfoques de género, intercultural e intergeneracional." },
    ],
    hitos: [
      { fecha: "2015-12-12", titulo: "Acuerdo de París", texto: "Casi todos los países acuerdan limitar el calentamiento y presentar metas propias.", tipo: "antes" },
      { fecha: "2016", titulo: "El Perú lo ratifica", texto: "El Decreto Supremo 058-2016-RE ratifica el Acuerdo de París.", tipo: "antes" },
      { fecha: "2018-04-18", titulo: "Se publica la Ley 30754", texto: "Una ley marco: obliga a todo el Estado a planificar y reportar frente al cambio climático.", tipo: "ley" },
      { fecha: "2019-12-31", titulo: "Su reglamento", texto: "El Decreto Supremo 013-2019-MINAM, elaborado con consulta previa a los pueblos indígenas.", tipo: "despues" },
      { fecha: "2020-12-18", titulo: "NDC actualizada", texto: "El Perú sube su meta: no pasar de 208,8 millones de toneladas en 2030, o 179 con apoyo internacional.", tipo: "despues" },
      { fecha: "2025-11-06", titulo: "NDC 3.0", texto: "La meta de 179 millones de toneladas se vuelve incondicional y pasa a 2035.", tipo: "despues" },
    ],
    red: [
      { nombre: "Acuerdo de París", clase: "norma", relacion: "le da el marco" },
      { nombre: "D.S. 013-2019-MINAM", clase: "norma", relacion: "la reglamenta", clave: "decreto-supremo-013-2019-minam" },
      { nombre: "NDC del Perú", clase: "norma", relacion: "las metas que ordena cumplir" },
      { nombre: "MINAM", clase: "entidad", relacion: "autoridad nacional" },
      { nombre: "Comisión de Alto Nivel", clase: "entidad", relacion: "propone las medidas" },
      { nombre: "Gobiernos regionales y locales", clase: "entidad", relacion: "deben aplicarla" },
    ],
    en_los_datos: [
      { ruta: "/normas", texto: "La meta del Perú frente a lo que emite hoy" },
      { ruta: "/deforestacion", texto: "El uso de la tierra, la mayor fuente de emisiones del país" },
    ],
  },
  {
    clave: "decreto-supremo-013-2019-minam",
    numero: "Decreto Supremo 013-2019-MINAM",
    en_breve: "Es el reglamento que baja a tierra la Ley Marco sobre Cambio Climático: dice qué debe hacer cada entidad y cómo se mide y se reporta.",
    claves: [
      { titulo: "Tareas por entidad", texto: "Detalla las funciones del MINAM, de los ministerios y de los gobiernos regionales y locales." },
      { titulo: "Medir y reportar", texto: "Organiza el monitoreo de las medidas de mitigación y adaptación y el reporte de las emisiones." },
      { titulo: "Plataforma indígena", texto: "Crea la Plataforma de los Pueblos Indígenas para enfrentar el Cambio Climático." },
      { titulo: "Con consulta previa", texto: "Fue consultado con las organizaciones indígenas nacionales antes de aprobarse." },
    ],
    hitos: [
      { fecha: "2018-04-18", titulo: "La ley que reglamenta", texto: "Se publica la Ley 30754, Ley Marco sobre Cambio Climático.", tipo: "antes" },
      { fecha: "2019", titulo: "Consulta previa", texto: "El reglamento se consulta con las organizaciones indígenas nacionales.", tipo: "antes" },
      { fecha: "2019-12-31", titulo: "Se publica el reglamento", texto: "El Decreto Supremo 013-2019-MINAM entra en vigor.", tipo: "ley" },
      { fecha: "2020-12-18", titulo: "NDC actualizada", texto: "La primera actualización de metas ya con el reglamento vigente.", tipo: "despues" },
    ],
    red: [
      { nombre: "Ley 30754", clase: "norma", relacion: "la ley que reglamenta", clave: "ley-30754" },
      { nombre: "NDC del Perú", clase: "norma", relacion: "organiza su seguimiento" },
      { nombre: "MINAM", clase: "entidad", relacion: "lo conduce" },
      { nombre: "Plataforma de Pueblos Indígenas", clase: "entidad", relacion: "la crea" },
    ],
    en_los_datos: [{ ruta: "/normas", texto: "La meta del Perú frente a lo que emite hoy" }],
  },
  {
    clave: "ley-31973",
    numero: "Ley 31973",
    en_breve: "Es la ley que cambió la Ley Forestal en 2024: permite reconocer como zonas agrarias a predios que ya tenían cultivos o ganado, sin exigirles el estudio de suelos ni la autorización de cambio de uso.",
    claves: [
      { titulo: "Áreas de exclusión para fines agrarios", texto: "Los predios privados sin bosque que ya tenían actividad agropecuaria, con título o constancia de posesión, quedan fuera de las reglas de cambio de uso." },
      { titulo: "Zonificación en manos del MIDAGRI", texto: "La aprobación de la zonificación forestal pasa del Ministerio del Ambiente al Ministerio de Desarrollo Agrario y Riego." },
      { titulo: "Se suspende un requisito", texto: "Mientras no haya zonificación forestal, deja de exigirse para otorgar títulos habilitantes." },
      { titulo: "Por qué se discute", texto: "Quienes la apoyan dicen que da seguridad a pequeños agricultores; quienes la critican, que perdona deforestación pasada y abre la puerta a más. No fue consultada con los pueblos indígenas." },
    ],
    hitos: [
      { fecha: "2011-07-21", titulo: "La ley que modifica", texto: "Se aprueba la Ley 29763, Forestal y de Fauna Silvestre.", tipo: "antes" },
      { fecha: "2022-07-07", titulo: "El Pleno la aprueba", texto: "Primera votación: 105 a favor, 5 en contra y 1 abstención. Se exonera de segunda votación.", tipo: "ley" },
      { fecha: "2022", titulo: "El Ejecutivo la observa", texto: "El Gobierno devuelve la ley al Congreso con observaciones, en lugar de promulgarla.", tipo: "conflicto" },
      { fecha: "2023-03-23", titulo: "La insistencia no alcanza", texto: "El Pleno vota insistir: 50 a favor, 52 en contra y 12 abstenciones. No se aprueba.", tipo: "conflicto" },
      { fecha: "2023-12-14", titulo: "Reconsideración e insistencia", texto: "El Pleno vuelve a votar y aprueba la insistencia: 70 a favor, 35 en contra y 5 abstenciones.", tipo: "ley" },
      { fecha: "2024-01-11", titulo: "Se publica", texto: "La Ley 31973 sale en El Peruano, promulgada por el propio Congreso.", tipo: "ley" },
    ],
    red: [
      { nombre: "Ley 29763, Forestal", clase: "norma", relacion: "la ley que modifica", clave: "ley-29763" },
      { nombre: "Congreso", clase: "entidad", relacion: "la aprobó por insistencia" },
      { nombre: "Poder Ejecutivo", clase: "entidad", relacion: "la observó" },
      { nombre: "MIDAGRI", clase: "entidad", relacion: "recibe la zonificación" },
      { nombre: "SERFOR", clase: "entidad", relacion: "debe aplicarla" },
    ],
    en_los_datos: [
      { ruta: "/normas?ver=votos", texto: "Cómo votó cada bancada y cada congresista" },
      { ruta: "/deforestacion", texto: "Dónde se pierde bosque desde que rige" },
    ],
  },
];
