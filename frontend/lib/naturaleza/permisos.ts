/**
 * Los permisos de pesca de PRODUCE para barcos de bandera extranjera (Gobserva Naturaleza v2): las resoluciones
 * directorales de la DGPCHDI que nombran a cada barco, con qué resuelven y su plazo. Lo genera
 * scripts/naturaleza/mar_permisos.py con la Plataforma del Estado Peruano. Sólo la nave: ni la empresa ni su representante.
 */
import permisosJson from "@/data/naturaleza/mar_permisos.json";

export interface ResolucionPermiso {
  numero: string;
  publicada: string | null;
  tipo: "otorga" | "renueva" | "no procede" | "termina" | "otra";
  /** El plazo que la resolución escribe en su resumen, si lo escribe. */
  desde: string | null;
  hasta: string | null;
  matricula: string | null;
  recurso: string | null;
  url: string;
}

export interface PermisoBarco {
  nombre: string;
  mmsi: string | null;
  bandera: string | null;
  resoluciones: ResolucionPermiso[];
}

export const permisos = permisosJson as unknown as { consultado: string; fuente: { nombre: string; url: string }; nota: string; consultados: number; con_resoluciones: number; barcos: PermisoBarco[] };

export const permisoDe = (mmsi: string | null, nombre: string | null): PermisoBarco | null => permisos.barcos.find((b) => (mmsi && b.mmsi === mmsi) || (!!nombre && b.nombre === nombre)) ?? null;

export interface CrucePermiso {
  /** Si PRODUCE publicó alguna resolución que le otorga o renueva un permiso. */
  tienePermiso: boolean;
  /** Los periodos con permiso que las resoluciones escriben, ordenados. */
  periodos: { desde: string; hasta: string; numero: string; url: string }[];
  /** De los días con pesca dentro de las 200 millas: cuántos caen en un periodo publicado y cuántos no. */
  dias: { total: number; cubiertos: number; sinCubrir: string[] };
  ultima: ResolucionPermiso | null;
}

/**
 * Cruza los días en que el barco pescó dentro de las 200 millas con los periodos de sus permisos publicados. Un día «sin
 * cubrir» no prueba pesca sin permiso: la resolución de ese periodo puede no decir su plazo en el resumen o no estar publicada.
 */
export function cruzar(p: PermisoBarco, diasDentro: string[]): CrucePermiso {
  const validas = p.resoluciones.filter((r) => r.tipo === "otorga" || r.tipo === "renueva");
  const periodos = validas
    .filter((r): r is ResolucionPermiso & { desde: string; hasta: string } => !!r.desde && !!r.hasta)
    .map((r) => ({ desde: r.desde, hasta: r.hasta, numero: r.numero, url: r.url }))
    .sort((a, b) => (a.desde < b.desde ? -1 : 1));
  const dias = [...new Set(diasDentro)].sort();
  const sinCubrir = dias.filter((d) => !periodos.some((x) => d >= x.desde && d <= x.hasta));
  return { tienePermiso: validas.length > 0, periodos, dias: { total: dias.length, cubiertos: dias.length - sinCubrir.length, sinCubrir }, ultima: p.resoluciones[0] ?? null };
}
