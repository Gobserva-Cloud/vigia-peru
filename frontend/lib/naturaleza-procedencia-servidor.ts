/**
 * La procedencia de cada cifra, ya leída de los archivos de data/naturaleza (lib/naturaleza-procedencia.ts tiene la
 * definición y las reglas). Sólo servidor: importa los datos.
 */
import "server-only";
import alertas from "@/data/naturaleza/alertas.json";
import anp from "@/data/naturaleza/anp.json";
import caminos from "@/data/naturaleza/caminos.json";
import especies from "@/data/naturaleza/especies.json";
import incendios from "@/data/naturaleza/incendios.json";
import mar from "@/data/naturaleza/mar.json";
import mar_barcos from "@/data/naturaleza/mar_barcos.json";
import metas from "@/data/naturaleza/metas.json";
import mineria from "@/data/naturaleza/mineria.json";
import normas from "@/data/naturaleza/normas.json";
import perdida_ha from "@/data/naturaleza/perdida_ha.json";
import sanciones from "@/data/naturaleza/sanciones.json";
import territoriosJson from "@/data/naturaleza/territorios.json";
import votaciones from "@/data/naturaleza/votaciones.json";
import { frescura, procedencias, type ClaveProcedencia, type Procedencia } from "./naturaleza-procedencia";

export const PROCEDENCIAS: Procedencia[] = procedencias({ alertas, anp, caminos, especies, incendios, mar, mar_barcos, metas, mineria, normas, perdida_ha, sanciones, territorios: { consultado: territoriosJson.consultado, fuente: territoriosJson.fuente }, votaciones });
const POR_CLAVE = new Map(PROCEDENCIAS.map((p) => [p.clave, p]));

/** Hoy en Lima (UTC−5), AAAA-MM-DD. */
export const hoyLima = () => new Date(Date.now() - 5 * 3600_000).toISOString().slice(0, 10);

/** La procedencia de una clave. Si le falta la fuente, el enlace o la fecha de corte, falla: una cifra sin eso no se publica. */
export function procedencia(clave: ClaveProcedencia): Procedencia {
  const p = POR_CLAVE.get(clave);
  if (!p || !p.fuente || !/^https?:\/\//.test(p.url) || !/^\d{4}-\d{2}-\d{2}$/.test(p.corte)) {
    throw new Error(`Cifra sin procedencia completa: «${clave}» (falta la fuente, su enlace o la fecha de corte)`);
  }
  return p;
}

export const frescuraDe = (clave: ClaveProcedencia) => frescura(procedencia(clave), hoyLima());
