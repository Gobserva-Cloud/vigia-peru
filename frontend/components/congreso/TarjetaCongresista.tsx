import Link from "next/link";
import { Briefcase, DoorOpen, FileText, Flag, ScrollText } from "lucide-react";
import { chipPeriodo, porDistrito, rutaCongresista, type PersonaIndice } from "@/lib/congreso";
import { numero, plural } from "@/lib/formato";
import { SEVERIDAD } from "@/lib/severidad";
import { cn } from "@/lib/utils";

/** Las iniciales para cuando no hay foto oficial (2026-2031 todavía no la tiene en el portal). */
export function Iniciales({ nombre, className }: { nombre: string; className?: string }) {
  const ws = nombre.split(" ").filter(Boolean);
  const ini = `${ws[0]?.[0] ?? ""}${ws[ws.length - 2]?.[0] ?? ""}`.toUpperCase();
  return (
    <span aria-hidden className={cn("flex items-center justify-center rounded-xl bg-paperDeep font-display font-bold text-inkSoft", className)}>
      {ini}
    </span>
  );
}

/** La foto oficial del portal del Congreso: se enlaza, no se copia. */
export function FotoOficial({ src, nombre, className }: { src: string | null; nombre: string; className?: string }) {
  if (!src) return <Iniciales nombre={nombre} className={className} />;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- la foto vive en el portal del Congreso; no pasa por el optimizador.
    <img src={src} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" className={cn("rounded-xl bg-paperDeep object-cover object-top", className)} />
  );
}

/** Los colores de las señales de Vigía (lib/severidad): rojo la alta, ámbar la media, gris la baja. */
const TONO_SEV: Record<number, string> = {
  3: cn(SEVERIDAD.alta.borde, SEVERIDAD.alta.fondo, SEVERIDAD.alta.texto),
  2: cn(SEVERIDAD.media.borde, SEVERIDAD.media.fondo, SEVERIDAD.media.texto),
  1: cn(SEVERIDAD.baja.borde, SEVERIDAD.baja.fondo, SEVERIDAD.baja.texto),
};

/**
 * Una persona en la lista del Congreso: su foto, su nombre, el periodo que se mira (partido y distrito), todos sus
 * periodos y lo que Vigía encontró (proyectos, visitas, cruces, declaración jurada). Toda la tarjeta lleva a su ficha.
 */
export function TarjetaCongresista({ p, periodo }: { p: PersonaIndice; periodo?: string }) {
  const paso = p.p.find((x) => x.clave === periodo) ?? p.p[0];
  const lugar = [paso?.partido ?? paso?.bancada, paso?.distrito ? porDistrito(paso.distrito) : null].filter(Boolean).join(", ");
  return (
    <li>
      <Link
        href={rutaCongresista(p.id)}
        prefetch={false}
        className="cg-tarjeta group grid grid-cols-[3rem_minmax(0,1fr)] gap-3 rounded-2xl border border-line bg-paper p-3 hover:border-granate/50 focus-visible:border-granate sm:grid-cols-[3.5rem_minmax(0,1fr)_auto] sm:p-4"
      >
        <FotoOficial src={p.foto} nombre={p.nombre} className="h-[3.75rem] w-12 text-meta sm:h-[4.5rem] sm:w-14" />
        <span className="min-w-0 space-y-1">
          <span className="block font-display text-dato font-bold leading-snug text-ink group-hover:text-granate">{p.nombre}</span>
          {lugar ? <span className="block text-meta leading-snug text-inkSoft">{lugar}</span> : null}
          <span className="flex flex-wrap gap-1 pt-0.5">
            {p.p.map((x) => (
              <span
                key={x.clave}
                className={cn(
                  "rounded-md border px-1.5 py-0.5 font-mono text-micro tabular-nums",
                  x.clave === paso?.clave ? "border-ink bg-ink text-paper" : "border-line text-inkSoft",
                )}
              >
                {chipPeriodo(x.clave)}
              </span>
            ))}
          </span>
        </span>
        <span className="col-span-2 flex flex-wrap items-center gap-1.5 sm:col-span-1 sm:max-w-[16rem] sm:justify-end sm:self-center">
          {p.senales.length ? (
            <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-micro font-semibold", TONO_SEV[p.sev] ?? TONO_SEV[1])}>
              <Flag size={12} aria-hidden />
              {plural(p.senales.length, "cruce", "cruces")}
            </span>
          ) : null}
          {p.proyectos ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-line px-2 py-0.5 text-micro text-inkSoft">
              <FileText size={12} aria-hidden />
              {plural(p.proyectos, "proyecto", "proyectos")}
            </span>
          ) : null}
          {p.empresas ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-line px-2 py-0.5 text-micro text-inkSoft">
              <Briefcase size={12} aria-hidden />
              {plural(p.empresas, "empresa", "empresas")}
            </span>
          ) : null}
          {p.visitas ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-line px-2 py-0.5 text-micro text-inkSoft">
              <DoorOpen size={12} aria-hidden />
              {p.visitas === 1 ? "1 visita" : `${numero(p.visitas)} visitas`}
            </span>
          ) : null}
          {p.dj ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-line px-2 py-0.5 text-micro text-inkSoft">
              <ScrollText size={12} aria-hidden />
              Declaración jurada
            </span>
          ) : null}
        </span>
      </Link>
    </li>
  );
}
