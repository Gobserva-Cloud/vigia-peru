/**
 * Los sancionados de Gobserva Naturaleza, uno por uno: las sanciones del OSINFOR, el SERFOR y el OEFA a la misma persona
 * jurídica, juntas (2026-11-28: las tarjetas de «Quién incumple» no llevaban a ninguna parte). Se emparejan por el nombre
 * sin tildes ni signos; la clave de la ficha es el RUC si alguna de sus sanciones lo trae, y si no, el nombre hecho ruta.
 * Sólo servidor.
 *
 * Privacidad: aquí sólo entran personas jurídicas (las naturales ya vienen fuera de los datos, sanciones.py) y un RUC que
 * no empiece por 20 no se usa ni se muestra.
 */
import "server-only";
import { sanciones } from "./resumen";

export type FuenteSancion = "osinfor" | "serfor" | "oefa";

export interface Hecho {
  fuente: FuenteSancion;
  /** «2026-07-10» o sólo el año («2026»): el OSINFOR no publica el día. */
  fecha: string | null;
  medida: string | null;
  multaUit: number | null;
  infraccion: string | null;
  resolucion: string | null;
  departamento: string | null;
  /** El permiso (OSINFOR), el sector y la unidad (OEFA) o el órgano que sancionó (SERFOR). */
  detalle: string[];
  infracciones: number;
  /** Provincia y distrito (OSINFOR) y el ubigeo del distrito. */
  lugar?: { provincia: string | null; distrito: string | null; ubigeo: string | null };
  /** El permiso o la concesión sancionada (OSINFOR): su modalidad, su código y su área. */
  permiso?: { modalidad: string | null; codigo: string | null; areaHa: number | null };
  /** El año de la supervisión que la detectó (OSINFOR). */
  supervision?: number | null;
  /** Lo que pasó después: reconsideración y apelación (OSINFOR). Las del OEFA vienen con su detalle (sancion.ts). */
  recursos?: { reconsideracion: string | null; apelacion: string | null };
  /** El órgano que la impuso y su ámbito (SERFOR), o el sector y la unidad (OEFA). */
  organo?: string | null;
  ambito?: string | null;
  sector?: string | null;
  unidad?: string | null;
}

export interface Sancionado {
  clave: string;
  nombre: string;
  /** Todos los nombres con que figura en las sanciones (S.A.C., SAC…), para cruzarlo con otros registros. */
  nombres: string[];
  ruc: string | null;
  /** «Comunidad nativa», «Municipalidad», «Asociación» o «Empresa», por cómo se llama. */
  tipo: string;
  hechos: Hecho[];
  porFuente: Record<FuenteSancion, number>;
  multaUit: number;
  departamentos: string[];
  primera: string | null;
  ultima: string | null;
  /** Su total en todo el registro (no sólo en las más recientes), si está entre los que más se repiten. */
  enRegistro: { osinfor: number; serfor: number; oefa: number; total: number } | null;
}

export const FUENTES_SANCION: Record<FuenteSancion, { sigla: string; nombre: string; que: string }> = {
  osinfor: { sigla: "OSINFOR", nombre: "Organismo de Supervisión de los Recursos Forestales y de Fauna Silvestre", que: "Supervisa en el campo las concesiones y los permisos para sacar madera. Sanciona a quien tala fuera de su plan o no puede probar de dónde salió la madera." },
  serfor: { sigla: "SERFOR", nombre: "Servicio Nacional Forestal y de Fauna Silvestre", que: "Lleva el registro nacional de infractores forestales y de fauna, con las sanciones de los gobiernos regionales y de sus propias oficinas." },
  oefa: { sigla: "OEFA", nombre: "Organismo de Evaluación y Fiscalización Ambiental", que: "Fiscaliza a las empresas de minería, hidrocarburos, electricidad, pesca e industria. Sanciona a quien contamina o no cumple lo que prometió en su estudio ambiental." },
};

const llave = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const ruta = (s: string) => llave(s).replace(/ /g, "-").slice(0, 80);
const ruc20 = (r?: string | null) => (r && /^20\d{9}$/.test(r) ? r : null);

function tipoDe(nombre: string): string {
  const n = llave(nombre);
  if (/^(comunidad|cc nn|cc cc|c n |c c )/.test(n)) return /campesina/.test(n) ? "Comunidad campesina" : "Comunidad nativa";
  if (/^municipalidad/.test(n)) return "Municipalidad";
  if (/^gobierno regional/.test(n)) return "Gobierno regional";
  if (/^(asociacion|asoc )/.test(n)) return "Asociación";
  if (/^(cooperativa|coop )/.test(n)) return "Cooperativa";
  return "Empresa";
}

let memoria: { lista: Sancionado[]; porClave: Map<string, Sancionado>; porNombre: Map<string, Sancionado> } | null = null;

function armar() {
  if (memoria) return memoria;
  const grupos = new Map<string, { nombre: string; nombres: Set<string>; ruc: string | null; hechos: Hecho[] }>();
  const tomar = (nombre: string, ruc: string | null | undefined, h: Hecho) => {
    const k = llave(nombre);
    if (!k) return;
    const g = grupos.get(k) ?? { nombre, nombres: new Set<string>(), ruc: null, hechos: [] };
    g.nombres.add(nombre);
    g.ruc ??= ruc20(ruc);
    g.hechos.push(h);
    grupos.set(k, g);
  };
  for (const x of sanciones.osinfor.empresas)
    tomar(x.nombre, x.ruc, {
      fuente: "osinfor",
      fecha: x.anio ? String(x.anio) : null,
      medida: x.medida,
      multaUit: x.multa_uit,
      infraccion: x.infraccion,
      resolucion: x.resolucion,
      departamento: x.departamento,
      detalle: x.titulo ? [x.titulo] : [],
      infracciones: 1,
      lugar: { provincia: x.provincia ?? null, distrito: x.distrito ?? null, ubigeo: x.ubigeo ?? null },
      permiso: { modalidad: x.titulo, codigo: x.titulo_hab ?? null, areaHa: x.area_ha ?? null },
      supervision: x.supervision ?? null,
      recursos: x.reconsideracion || x.apelacion ? { reconsideracion: x.reconsideracion ?? null, apelacion: x.apelacion ?? null } : undefined,
    });
  for (const x of sanciones.serfor.empresas)
    tomar(x.nombre, x.ruc, { fuente: "serfor", fecha: x.fecha, medida: null, multaUit: null, infraccion: null, resolucion: x.resolucion, departamento: null, detalle: [x.organo, x.ambito].filter((v): v is string => !!v), infracciones: 1, organo: x.organo, ambito: x.ambito });
  for (const x of sanciones.oefa.empresas)
    tomar(x.nombre, x.ruc, { fuente: "oefa", fecha: x.fecha, medida: x.medida, multaUit: x.multa_uit, infraccion: x.infraccion, resolucion: x.resolucion, departamento: x.departamento, detalle: [x.sector, x.unidad].filter((v): v is string => !!v), infracciones: x.infracciones || 1, sector: x.sector, unidad: x.unidad });

  const repiten = new Map<string, Sancionado["enRegistro"]>();
  for (const r of [...sanciones.ranking, ...sanciones.ranking_forestal]) repiten.set(llave(r.nombre), { osinfor: r.osinfor, serfor: r.serfor, oefa: r.oefa, total: r.total });

  const lista: Sancionado[] = [];
  const claves = new Set<string>();
  for (const [k, g] of grupos) {
    let clave = g.ruc ?? ruta(g.nombre);
    // Dos nombres distintos que den la misma ruta: se distinguen con un número.
    for (let n = 2; claves.has(clave); n++) clave = `${g.ruc ?? ruta(g.nombre)}-${n}`;
    claves.add(clave);
    // El SERFOR repite en su registro sanciones del OSINFOR (misma resolución): se deja una sola, la del OSINFOR, con el
    // día que sí publica el SERFOR.
    const delOsinfor = new Map(g.hechos.filter((h) => h.fuente === "osinfor" && h.resolucion).map((h) => [h.resolucion!, h]));
    g.hechos = g.hechos.filter((h) => {
      const par = h.fuente === "serfor" && h.resolucion ? delOsinfor.get(h.resolucion) : undefined;
      if (!par) return true;
      if (h.fecha) par.fecha = h.fecha;
      return false;
    });
    const hechos = [...g.hechos].sort((a, b) => (b.fecha ?? "").localeCompare(a.fecha ?? ""));
    const fechas = hechos.map((h) => h.fecha).filter((f): f is string => !!f);
    lista.push({
      clave,
      nombre: g.nombre,
      nombres: [...g.nombres],
      ruc: g.ruc,
      tipo: tipoDe(g.nombre),
      hechos,
      porFuente: { osinfor: hechos.filter((h) => h.fuente === "osinfor").length, serfor: hechos.filter((h) => h.fuente === "serfor").length, oefa: hechos.filter((h) => h.fuente === "oefa").length },
      multaUit: hechos.reduce((s, h) => s + (h.multaUit ?? 0), 0),
      // El OEFA anota a veces varias regiones en un campo («Pasco, Lima»): se separan para no repetir.
      departamentos: [...new Set(hechos.flatMap((h) => (h.departamento ?? "").split(",").map((d) => d.trim())).filter((d) => !!d))],
      primera: fechas.length ? fechas[fechas.length - 1] : null,
      ultima: fechas[0] ?? null,
      enRegistro: repiten.get(k) ?? null,
    });
  }
  lista.sort((a, b) => b.hechos.length - a.hechos.length || a.nombre.localeCompare(b.nombre));
  memoria = { lista, porClave: new Map(lista.map((s) => [s.clave, s])), porNombre: new Map(lista.map((s) => [llave(s.nombre), s])) };
  return memoria;
}

/** Todos los sancionados con nombre, del que más sanciones tiene al que menos. */
export const sancionados = () => armar().lista;
/** Uno, por su clave (RUC o nombre hecho ruta). */
export const sancionado = (clave: string) => armar().porClave.get(clave) ?? null;
/** La clave de la ficha de un nombre, tal como viene en una sanción. */
export const claveSancionado = (nombre: string) => armar().porNombre.get(llave(nombre))?.clave ?? null;
