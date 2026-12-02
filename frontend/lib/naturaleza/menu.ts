/**
 * La navegación de Gobserva Naturaleza (v2, Fase 2): cinco grupos. Ninguna dirección cambió; sólo cambia dónde aparece
 * cada página. La usan la cabecera, el pie y el buscador. Sin «server-only»: la cabecera es de cliente.
 */
import type { NombreIconoPixel } from "@/components/naturaleza/pixel/iconosPixel";

export interface EntradaMenu {
  ruta: string;
  etiqueta: string;
  icono: NombreIconoPixel;
  /** Qué hay adentro, en una línea. */
  texto: string;
}

export interface GrupoMenu {
  clave: "mapa" | "temas" | "lugares" | "quien" | "datos";
  titulo: string;
  icono: NombreIconoPixel;
  /** Para qué sirve el grupo, en una línea. */
  texto: string;
  entradas: EntradaMenu[];
}

export const GRUPOS_MENU: GrupoMenu[] = [
  {
    clave: "mapa",
    titulo: "Mapa",
    icono: "satelite",
    texto: "El Perú desde el satélite.",
    entradas: [
      { ruta: "/satelite", etiqueta: "Satélite", icono: "satelite", texto: "Cualquier lugar del Perú, de 1985 a hoy" },
      { ruta: "/", etiqueta: "Qué hay donde estoy", icono: "lugar", texto: "Busca tu lugar o usa tu ubicación, en la portada" },
    ],
  },
  {
    clave: "temas",
    titulo: "Temas",
    icono: "explorar",
    texto: "Lo que le pasa al territorio.",
    entradas: [
      { ruta: "/deforestacion", etiqueta: "Bosque", icono: "deforestacion", texto: "Las alertas del año, en el mapa" },
      { ruta: "/deforestacion/hectareas", etiqueta: "Bosque en hectáreas", icono: "deforestacion", texto: "Lo perdido cada año, de 2001 a 2024" },
      { ruta: "/mineria-ilegal", etiqueta: "Minería", icono: "mineria", texto: "El mapa de la minería, año por año" },
      { ruta: "/concesiones-mineras", etiqueta: "Concesiones mineras", icono: "mineria", texto: "Cada derecho minero con su ficha, distrito por distrito" },
      { ruta: "/reinfo", etiqueta: "REINFO", icono: "mineria", texto: "Los mineros en formalización, sus prórrogas y quién las votó" },
      { ruta: "/incendios", etiqueta: "Fuego", icono: "incendios", texto: "Los focos de calor de los últimos días" },
      { ruta: "/petroleo", etiqueta: "Petróleo y gas", icono: "mineria", texto: "Los lotes, el oleoducto y los territorios que cruzan" },
      { ruta: "/concesiones-forestales", etiqueta: "Concesiones forestales", icono: "deforestacion", texto: "El bosque público dado en concesión, por tipo" },
      { ruta: "/mar", etiqueta: "Mar", icono: "satelite", texto: "Quién pesca mes a mes, barco por barco y con qué permiso" },
      { ruta: "/flora-y-fauna", etiqueta: "Vida silvestre", icono: "flora", texto: "Sus especies y las que están en peligro" },
    ],
  },
  {
    clave: "lugares",
    titulo: "Lugares",
    icono: "lugar",
    texto: "Todo de un lugar, en una ficha.",
    entradas: [
      { ruta: "/regiones", etiqueta: "Regiones", icono: "lugar", texto: "Las 25, cada una con su ficha" },
      { ruta: "/provincias", etiqueta: "Provincias", icono: "lugar", texto: "La suma de sus distritos" },
      { ruta: "/distritos", etiqueta: "Distritos", icono: "lugar", texto: "Busca el tuyo y mira qué hay alrededor" },
      { ruta: "/areas-protegidas", etiqueta: "Áreas protegidas", icono: "areas", texto: "Lo que pasa dentro de cada una" },
      { ruta: "/areas-protegidas/ramsar", etiqueta: "Humedales Ramsar", icono: "hoja", texto: "Los 14 de importancia internacional, con su límite" },
      { ruta: "/territorios-indigenas", etiqueta: "Territorios indígenas", icono: "lugar", texto: "Comunidades nativas y campesinas, y reservas" },
      { ruta: "/regiones/comparar", etiqueta: "Comparar", icono: "explorar", texto: "Dos regiones, dos distritos o dos áreas, lado a lado" },
    ],
  },
  {
    clave: "quien",
    titulo: "Quién responde",
    icono: "quien",
    texto: "Quién debe actuar y qué ha hecho.",
    entradas: [
      { ruta: "/quien-responde", etiqueta: "Quién responde", icono: "quien", texto: "Qué le toca a cada entidad del Estado" },
      { ruta: "/que-hacer", etiqueta: "Qué hacer si ves algo", icono: "alerta", texto: "Qué anotar y a qué canal oficial acudir" },
      { ruta: "/quien-incumple", etiqueta: "Sanciones", icono: "quien", texto: "Las empresas sancionadas, con su resolución" },
      { ruta: "/normas", etiqueta: "Normas y metas", icono: "normas", texto: "Lo que el país prometió y lo que publica" },
      { ruta: "/normas?ver=votos", etiqueta: "Congreso", icono: "normas", texto: "Cómo se votó cada ley, voto por voto" },
      { ruta: "/aportes", etiqueta: "Aportes políticos", icono: "mineria", texto: "Mineros en formalización que aportan a partidos" },
    ],
  },
  {
    clave: "datos",
    titulo: "Usar los datos",
    icono: "fuentes",
    texto: "Para llevarte las cifras y entenderlas.",
    entradas: [
      { ruta: "/hoy", etiqueta: "Lo último", icono: "alerta", texto: "Lo más reciente de cada fuente, con su fecha" },
      { ruta: "/novedades", etiqueta: "Qué hay de nuevo", icono: "play", texto: "Lo que el sitio sumó: mapas, datos y herramientas" },
      { ruta: "/datos", etiqueta: "Descargas, API y MCP", icono: "fuentes", texto: "Tablas en CSV y JSON, y cómo conectar un asistente" },
      { ruta: "/como-leer", etiqueta: "Cómo leer los datos", icono: "fuentes", texto: "Qué mide cada cifra y qué no puede decir" },
      { ruta: "/aprende", etiqueta: "Para el aula", icono: "play", texto: "Actividades paso a paso y glosario" },
      { ruta: "/fuentes", etiqueta: "Fuentes", icono: "normas", texto: "De dónde sale cada dato y qué tan al día está" },
    ],
  },
];

/** Los enlaces del pie de página. */
export const PIE_MENU: { ruta: string; etiqueta: string }[] = [
  { ruta: "/que-hacer", etiqueta: "Qué hacer si ves algo" },
  { ruta: "/como-leer", etiqueta: "Cómo leer los datos" },
  { ruta: "/quien-responde", etiqueta: "Quién responde" },
  { ruta: "/fuentes", etiqueta: "Fuentes" },
  { ruta: "/fuentes#frescura", etiqueta: "Qué tan al día está cada dato" },
  { ruta: "/datos", etiqueta: "Descargas, API y MCP" },
  { ruta: "/aprende", etiqueta: "Para el aula" },
];
