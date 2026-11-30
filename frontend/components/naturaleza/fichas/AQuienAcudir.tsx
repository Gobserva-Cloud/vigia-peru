import Link from "next/link";
import { rutaEn } from "@/lib/gobserva";
import { fechaCorta } from "@/lib/naturaleza/datos";
import { sedes, sedesDe } from "@/lib/naturaleza/sedes";
import { IconoPixel } from "../pixel/IconoPixel";
import { Caja, Chip } from "../piezas/ui";

/**
 * «A quién acudir aquí» (v2, Fase 3): la oficina del OEFA, del SERFOR y del SERNANP de una región, con su dirección, su
 * teléfono y su horario, tal como los publica gob.pe. Si la lista del portal no trae una sede en la región, va la sede
 * central y se dice. Sólo datos de la oficina. Server-safe.
 */
export function AQuienAcudir({ ubigeo, region, base, className }: { ubigeo: string; region: string; base: string; className?: string }) {
  const lista = sedesDe(ubigeo);
  return (
    <Caja className={className} icono="quien" titulo={`A quién acudir en ${region}`} meta="Tres entidades reciben avisos y denuncias. Estas son sus oficinas, según el portal del Estado.">
      <ul className="grid gap-3 lg:grid-cols-3">
        {lista.map(({ entidad: e, sedes: ss, enRegion }) => (
          <li key={e.clave} className="flex min-w-0 flex-col rounded-2xl border border-line bg-paperSoft p-4">
            <div className="flex flex-wrap items-center gap-2">
              <Chip tono="acento">{e.sigla}</Chip>
              {enRegion ? null : <Chip tono="oro">Sede central</Chip>}
            </div>
            <p className="mt-2 text-meta leading-relaxed text-inkSoft">{e.para}</p>
            {enRegion ? null : <p className="mt-2 text-micro leading-relaxed text-inkSoft">La lista del portal no trae una sede en {region}: la sede central orienta.</p>}
            <ul className="mt-3 grid gap-2">
              {ss.map((s) => (
                <li key={`${s.sede}-${s.ubigeo}`} className="rounded-xl border border-line bg-paper p-3">
                  <p className="text-dato font-semibold leading-snug text-ink">{s.sede ?? e.nombre}</p>
                  {s.direccion_sede ? <p className="mt-1 text-micro leading-relaxed text-inkSoft">{s.direccion_sede}</p> : null}
                  {s.telefono_sede ? (
                    <a href={`tel:${s.telefono_sede.replace(/[^\d+]/g, "")}`} className="mt-2 inline-flex min-h-9 items-center gap-1.5 font-mono text-meta font-semibold text-granate hover:underline">
                      {s.telefono_sede}
                    </a>
                  ) : null}
                  {s.correo_sede ? (
                    <a href={`mailto:${s.correo_sede}`} className="block min-h-8 break-all text-micro font-semibold text-granate hover:underline">
                      {s.correo_sede}
                    </a>
                  ) : null}
                  {s.horario ? <p className="mt-1 text-micro leading-relaxed text-mute">{s.horario}</p> : null}
                </li>
              ))}
            </ul>
            <a href={e.url} target="_blank" rel="noopener noreferrer" className="mt-auto inline-flex min-h-10 items-center gap-1.5 pt-3 text-micro font-semibold text-granate hover:underline">
              Todas las sedes del {e.sigla} en gob.pe <IconoPixel nombre="flecha" tamano={10} />
            </a>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-paperSoft p-3">
        <p className="min-w-0 flex-1 text-micro leading-relaxed text-inkSoft">Una sede no es una jurisdicción, y la lista puede estar incompleta. Datos de gob.pe, consultados el {fechaCorta(sedes.consultado)}.</p>
        <Link href={rutaEn(base, "/que-hacer")} className="nat-boton inline-flex min-h-10 items-center gap-2 rounded-lg bg-granate px-3 text-meta font-semibold text-paper">
          Qué hacer si ves algo <IconoPixel nombre="flecha" tamano={11} />
        </Link>
      </div>
    </Caja>
  );
}
