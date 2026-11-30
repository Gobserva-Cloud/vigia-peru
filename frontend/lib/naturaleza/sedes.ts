/**
 * A quién acudir en cada región (Gobserva Naturaleza v2, Fase 3): las sedes del OEFA, el SERFOR y el SERNANP que el portal
 * del Estado publica, por departamento. Lo genera scripts/naturaleza/sedes.py. Sólo datos de la oficina: nunca nombres de
 * responsables, y el correo sólo el buzón general de la sede principal.
 */
import sedesJson from "@/data/naturaleza/sedes.json";

export interface Sede {
  sede: string | null;
  departamento: string;
  ubigeo: string;
  direccion_sede: string | null;
  telefono_sede: string | null;
  correo_sede: string | null;
  horario: string | null;
  principal: boolean;
  punto: [number, number] | null;
  actualizado: string | null;
}

export interface EntidadSedes {
  clave: string;
  sigla: string;
  nombre: string;
  para: string;
  url: string;
  total: number;
  sedes: Sede[];
}

export const sedes = sedesJson as unknown as { consultado: string; fuente: { nombre: string; url: string }; nota: string; entidades: EntidadSedes[] };

/** Por entidad: sus sedes en el departamento (hasta dos) o, si la lista no trae ninguna, su sede principal. */
export function sedesDe(ubigeo: string): { entidad: EntidadSedes; sedes: Sede[]; enRegion: boolean }[] {
  return sedes.entidades.map((e) => {
    const aqui = e.sedes.filter((s) => s.departamento === ubigeo);
    if (aqui.length) return { entidad: e, sedes: aqui.slice(0, 2), enRegion: true };
    const central = e.sedes.find((s) => s.principal) ?? e.sedes[0];
    return { entidad: e, sedes: central ? [central] : [], enRegion: false };
  });
}
