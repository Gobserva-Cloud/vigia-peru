/**
 * La minería en la Amazonía peruana para Gobserva Naturaleza (Amazon Mining Watch, SERNANP, REINFO). Sólo servidor. Lo arma
 * frontend/scripts/naturaleza/mineria.py.
 */
import "server-only";
import mineriaJson from "@/data/naturaleza/mineria.json";
import type { Fuente, ImagenSatelite } from "./naturaleza-datos";

export interface LugarMinero {
  provincia: string | null;
  departamento: string | null;
  centro: [number, number];
  ha: number;
  desde: number;
  imagen: ImagenSatelite | null;
}

export interface Mineria {
  consultado: string;
  amw: {
    fuente: Fuente;
    nota: string;
    ha: number;
    anios: { anio: number; ha_nuevas: number; ha_acumuladas: number }[];
    por_departamento: { ubigeo: string; nombre: string; ha: number }[];
    capas: { anio: number; capa: string }[];
    lugares: LugarMinero[];
  };
  sernanp: {
    fuente: Fuente;
    actualizado: string;
    sitios: number;
    dentro: number;
    activos: number;
    por_area: { codigo: string; nombre: string; sitios: number; activos: number; tipos: Record<string, number> }[];
  };
  reinfo: {
    fuente: Fuente;
    actualizado: string | null;
    total: number;
    por_departamento: { nombre: string; n: number }[];
    por_actividad: { tipo: string; n: number }[];
    por_persona: { tipo: string; n: number }[];
  };
  /**
   * Aportes a la política (2026-11-28, scripts/naturaleza/mineria_financia.py): personas del REINFO que aparecen como
   * aportantes en ONPE Claridad. SOLO totales: ni nombres, ni DNI, ni RUC. Una organización o un departamento sólo se
   * desglosa con `minimo` aportantes o más (con menos, la lista pública de la ONPE dejaría reconocer a la persona).
   */
  financia?: {
    fuentes: Fuente[];
    consultado: string;
    minimo: number;
    inscritos_personas: number;
    inscritos_empresas: number;
    procesos: string[];
    /** Todo lo declarado a la ONPE en esos procesos (sin repetidos), para saber qué parte es del REINFO. */
    contexto: { aportes: number; monto: number; aportantes: number; organizaciones: number };
    aportantes: number;
    aportes: number;
    monto: number;
    aporte_mayor: number;
    organizaciones_total: number;
    organizaciones: { organizacion: string; procesos: string[]; aportantes: number; aportes: number; monto: number }[];
    otras: { organizaciones: number; monto: number };
    por_departamento: { nombre: string; aportantes: number; monto: number }[];
    por_anio: { anio: number; aportantes: number; aportes: number; monto: number }[];
    otros_anios: { aportes: number; monto: number };
    por_proceso: { proceso: string; aportantes: number; aportes: number; monto: number }[];
    otros_procesos: { aportes: number; monto: number };
    por_tipo: { tipo: string; aportantes: number; aportes: number; monto: number }[];
    por_rango: { rango: string; aportantes: number; aportes: number; monto: number }[];
    /** Personas del REINFO que fueron candidatas. */
    candidatos: {
      total: number;
      candidaturas: number;
      /** Cuántos candidatos hay en total en lo declarado a la ONPE. */
      de: number;
      tambien_aportaron: number;
      organizaciones_total: number;
      organizaciones: { organizacion: string; candidatos: number }[];
      otras: { organizaciones: number; candidaturas: number };
      por_departamento: { nombre: string; candidatos: number }[];
      por_proceso: { proceso: string; candidatos: number }[];
    };
    /** Cada aporte, con la persona como en Vigía: apellido paterno, el materno tapado («•••») y los nombres. Sin documento. */
    lista_aportes: { persona: string; organizacion: string; fecha: string; monto: number; tipo: string; proceso: string; region: string }[];
    /** Cada candidatura, igual. `aporto`: si esa persona también figura como aportante. */
    lista_candidatos: { persona: string; organizacion: string; proceso: string; region: string; ingresos: number; aporto: boolean }[];
    /** Empresas del REINFO que figuran como aportantes (personas jurídicas, con su RUC 20). */
    empresas: { razon_social: string; ruc: string; organizacion: string; fecha: string; monto: number; tipo: string; procesos: string[]; departamento: string }[];
  };
}

export const mineria = mineriaJson as unknown as Mineria;

const DEPARTAMENTOS = [
  "Amazonas", "Áncash", "Apurímac", "Arequipa", "Ayacucho", "Cajamarca", "Callao", "Cusco", "Huancavelica", "Huánuco", "Ica", "Junín", "La Libertad",
  "Lambayeque", "Lima", "Loreto", "Madre de Dios", "Moquegua", "Pasco", "Piura", "Puno", "San Martín", "Tacna", "Tumbes", "Ucayali",
];
const sinTilde = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
const PORNOMBRE = new Map(DEPARTAMENTOS.map((d) => [sinTilde(d), d]));

/**
 * Un nombre de lugar como se escribe: «MADRE DE DIOS» o «Madre De Dios» (como vienen en el REINFO y en la geometría) →
 * «Madre de Dios»; los departamentos, con sus tildes («Huanuco» → «Huánuco»).
 */
export function nombreLugar(s: string | null): string {
  if (!s) return "";
  const dep = PORNOMBRE.get(sinTilde(s));
  if (dep) return dep;
  return s
    .toLowerCase()
    .split(" ")
    .map((p, i) => (i > 0 && ["de", "del", "la", "las", "los", "y"].includes(p) ? p : p.charAt(0).toUpperCase() + p.slice(1)))
    .join(" ");
}
