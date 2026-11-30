import { fechaCorta } from "@/lib/naturaleza/datos";
import { cruzar, permisoDe, permisos, type ResolucionPermiso } from "@/lib/naturaleza/permisos";
import { IconoPixel } from "../pixel/IconoPixel";
import { Caja, Chip } from "../piezas/ui";
import { FuenteDato } from "../marco/comun";

const TIPO: Record<ResolucionPermiso["tipo"], { texto: string; tono: "acento" | "oro" | "fuego" | "neutro" }> = {
  otorga: { texto: "Otorga el permiso", tono: "acento" },
  renueva: { texto: "Lo renueva", tono: "acento" },
  "no procede": { texto: "No procede", tono: "fuego" },
  termina: { texto: "Lo termina", tono: "oro" },
  otra: { texto: "Otro trámite", tono: "neutro" },
};

/**
 * «¿Tiene permiso para pescar en el Perú?» (v2): cruza los días en que el barco pescó dentro de las 200 millas con las
 * resoluciones de PRODUCE que le otorgan o renuevan un permiso de pesca. Dice lo que está publicado y lo que no se
 * encontró, sin concluir que hubo una falta. Sólo la nave: ni la empresa ni su representante.
 */
export function PermisoPeru({ nombre, mmsi, bandera, diasDentro, className }: { nombre: string | null; mmsi: string | null; bandera: string | null; diasDentro: string[]; className?: string }) {
  const p = permisoDe(mmsi, nombre);
  const peruano = bandera === "PER";
  const pescoDentro = diasDentro.length > 0;

  let veredicto: { tono: "acento" | "oro" | "neutro"; titulo: string; texto: string };
  const cruce = p ? cruzar(p, diasDentro) : null;
  if (peruano) veredicto = { tono: "neutro", titulo: "Lleva bandera peruana", texto: "Su permiso de pesca es el de la flota nacional, que PRODUCE lleva en otro registro. Este cruce es para barcos de otra bandera." };
  else if (!pescoDentro) veredicto = { tono: "neutro", titulo: "No pescó dentro de las 200 millas", texto: "Sus eventos de pesca con posición caen en aguas internacionales, donde no hace falta un permiso del Perú." };
  else if (cruce?.tienePermiso) veredicto = { tono: "acento", titulo: "PRODUCE le dio permiso de pesca", texto: `Hay ${p!.resoluciones.length === 1 ? "una resolución publicada" : `${p!.resoluciones.length} resoluciones publicadas`} con su nombre${p!.resoluciones[0].matricula ? ` y la matrícula ${p!.resoluciones[0].matricula}` : ""}${p!.resoluciones.find((r) => r.recurso)?.recurso ? `, para pescar ${p!.resoluciones.find((r) => r.recurso)!.recurso}` : ""}.` };
  else if (p) veredicto = { tono: "oro", titulo: "No hallamos un permiso publicado con su nombre", texto: "Pescó dentro de las 200 millas y en la Plataforma del Estado no aparece una resolución de PRODUCE que lo nombre. No prueba que pescara sin permiso: mira abajo por qué." };
  else veredicto = { tono: "neutro", titulo: "Todavía no lo cruzamos", texto: "Este barco no estuvo en la última consulta de resoluciones de PRODUCE." };

  const pct = cruce && cruce.dias.total ? Math.round((cruce.dias.cubiertos / cruce.dias.total) * 100) : 0;
  const caja = veredicto.tono === "acento" ? "border-granate/50 bg-granate-50" : veredicto.tono === "oro" ? "border-[rgb(var(--nat-oro)/0.6)] bg-[rgb(var(--nat-oro)/0.12)]" : "border-line bg-paperSoft";

  return (
    <Caja className={className} icono="normas" titulo="¿Tiene permiso para pescar en el Perú?" meta="Un barco de otra bandera necesita un permiso de pesca del Ministerio de la Producción para pescar dentro de las 200 millas.">
      <div className={`flex items-start gap-3 rounded-2xl border p-3.5 ${caja}`}>
        <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-paper text-granate">
          <IconoPixel nombre={veredicto.tono === "oro" ? "alerta" : "normas"} tamano={18} />
        </span>
        <div className="min-w-0">
          <p className="font-display text-bloque font-bold leading-tight text-ink">{veredicto.titulo}</p>
          <p className="mt-1 text-meta leading-relaxed text-inkSoft">{veredicto.texto}</p>
        </div>
      </div>

      {cruce?.tienePermiso && pescoDentro ? (
        <div className="mt-3 rounded-2xl border border-line p-3.5">
          <p className="text-dato font-semibold text-ink">Sus días de pesca dentro, contra los plazos publicados</p>
          <div className="mt-2 flex items-center gap-3">
            <span aria-hidden className="block h-3 min-w-0 flex-1 overflow-hidden rounded-sm bg-[rgb(var(--nat-oro)/0.45)]">
              <span className="block h-full bg-granate" style={{ width: `${pct}%` }} />
            </span>
            <span className="shrink-0 font-display text-bloque font-bold tabular-nums text-ink">
              {cruce.dias.cubiertos} de {cruce.dias.total}
            </span>
          </div>
          <p className="mt-1.5 text-micro leading-relaxed text-inkSoft">
            {cruce.periodos.length
              ? `${cruce.dias.cubiertos} de sus ${cruce.dias.total} días con pesca dentro de las 200 millas caen en un plazo que una resolución escribe.`
              : "Sus resoluciones no escriben el plazo en el resumen publicado: no se puede cruzar día por día."}
          </p>
          {cruce.periodos.length && cruce.dias.sinCubrir.length ? (
            <div className="mt-2 rounded-xl bg-paperSoft p-2.5">
              <p className="text-micro font-semibold text-ink">Días sin un plazo publicado que los cubra</p>
              <ul className="mt-1 flex flex-wrap gap-1">
                {/* recorte: hasta doce días; el resto se cuenta al final. */}
                {cruce.dias.sinCubrir.slice(0, 12).map((d) => (
                  <li key={d} className="rounded-md border border-line bg-paper px-1.5 py-0.5 font-mono text-micro text-inkSoft">
                    {fechaCorta(d)}
                  </li>
                ))}
                {cruce.dias.sinCubrir.length > 12 ? <li className="px-1.5 py-0.5 text-micro text-mute">y {cruce.dias.sinCubrir.length - 12} más</li> : null}
              </ul>
              <p className="mt-1.5 text-micro leading-snug text-mute">No es una infracción probada: la resolución de esos días puede no decir su plazo en el resumen, o no estar entre las que leímos.</p>
            </div>
          ) : null}
        </div>
      ) : null}

      {p?.resoluciones.length ? (
        <div className="mt-3">
          <p className="text-dato font-semibold text-ink">Las resoluciones, de la más reciente a la más antigua</p>
          <ol className="mt-1.5 grid gap-1.5 sm:grid-cols-2">
            {/* recorte: las diez más recientes; el script lee hasta catorce por barco. */}
            {p.resoluciones.slice(0, 10).map((r) => (
              <li key={r.numero}>
                <a href={r.url} target="_blank" rel="noopener noreferrer" className="nat-boton flex items-center gap-3 rounded-xl border border-line bg-paperSoft px-3 py-2 hover:border-granate/50">
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-1.5">
                      <Chip tono={TIPO[r.tipo].tono}>{TIPO[r.tipo].texto}</Chip>
                      <span className="font-mono text-micro text-inkSoft">{r.publicada ? fechaCorta(r.publicada) : "Sin fecha"}</span>
                    </span>
                    <span className="mt-1 block break-words text-dato font-semibold text-ink">R.D. {r.numero}</span>
                    <span className="block text-micro text-inkSoft">{r.desde && r.hasta ? `Plazo: del ${fechaCorta(r.desde)} al ${fechaCorta(r.hasta)}` : "El resumen publicado no escribe el plazo"}</span>
                  </span>
                  <IconoPixel nombre="flecha" tamano={12} className="shrink-0 text-granate" />
                </a>
              </li>
            ))}
          </ol>
        </div>
      ) : null}

      {!peruano ? <p className="mt-3 text-micro leading-relaxed text-inkSoft">{permisos.nota}</p> : null}
      <FuenteDato className="mt-2" nombre={permisos.fuente.nombre} url={permisos.fuente.url} fecha={permisos.consultado} />
    </Caja>
  );
}
