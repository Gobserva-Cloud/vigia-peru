"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { rutaEn } from "@/lib/gobserva";
import { VISOR_INGEMMET, centroConcesion, consultarConcesion, estadoConcesion, sustanciaTexto, type ConcesionFicha } from "@/lib/naturaleza/catastro-minero";
import { aniosEntre, fechaLarga, hectareas as ha } from "@/lib/naturaleza/formato";
import { crucesConcesion } from "@/lib/naturaleza/cruces-concesion";
import { cn } from "@/lib/utils";
import { EvolucionConcesion } from "../satelite/EvolucionConcesion";
import { IconoPixel } from "../pixel/IconoPixel";
import type { NombreIconoPixel } from "../pixel/iconosPixel";
import { Relacionado, type ItemRelacionado } from "./Relacionado";
import { AccionesFicha } from "../piezas/AccionesFicha";
import { Caja, Chip } from "../piezas/ui";
import { TitularesDeConcesion } from "./DetalleTitular";
import { AlrededorConcesion } from "./AlrededorConcesion";
import { ExpedienteIngemmet } from "./ExpedienteIngemmet";
import { deConcesion, titular } from "@/lib/naturaleza/titulares";
import { precargarExpediente } from "@/lib/naturaleza/sidemcat";
import { ObiBuscando } from "../pixel/ObiBuscando";


/**
 * La ficha de una concesión minera (Gobserva Naturaleza, 2026-11-30), por su código del catastro del INGEMMET: su estado,
 * cuánto mide, desde cuándo existe y cómo cambió el lugar desde el satélite, con qué se cruza y todos sus datos públicos.
 * Si el servidor no pudo preguntarle al catastro, lo pregunta el navegador (como el mapa). Sin titular ni nombre de la
 * concesión (lib/naturaleza/catastro-minero.ts).
 */
export function FichaConcesionMinera({ codigo, inicial, crucesIniciales, base, ayer, hoy }: { codigo: string; inicial: ConcesionFicha | null; crucesIniciales: ItemRelacionado[] | null; base: string; ayer: string; hoy: string }) {
  const [c, setC] = useState<ConcesionFicha | null | "buscando" | "error">(inicial ?? "buscando");
  const [cruces, setCruces] = useState<ItemRelacionado[] | null>(crucesIniciales);

  useEffect(() => {
    // Lo que sólo necesita el código sale ya, en paralelo con el catastro: el expediente del SIDEMCAT y los titulares.
    precargarExpediente(codigo);
    deConcesion(codigo)
      .then((x) => Promise.all(x.ids.map(titular)))
      .catch(() => undefined);
    if (inicial) return;
    let vivo = true;
    consultarConcesion(codigo)
      .then((x) => vivo && setC(x))
      .catch(() => vivo && setC("error"));
    return () => {
      vivo = false;
    };
  }, [codigo, inicial]);

  const ficha = typeof c === "object" ? c : null;
  // Su nombre («PUÑUNCITO 7»), de los archivos de titulares: sólo si no parece el de una persona.
  const [nombre, setNombre] = useState<string | null>(null);
  useEffect(() => {
    let vivo = true;
    deConcesion(codigo)
      .then((x) => vivo && setNombre(x.nombre))
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, [codigo]);
  const centro = ficha ? centroConcesion(ficha) : null;
  useEffect(() => {
    if (cruces || !centro) return;
    let vivo = true;
    fetch(`${rutaEn(base, "/satelite/aqui")}?lon=${centro[0].toFixed(4)}&lat=${centro[1].toFixed(4)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((q) => vivo && setCruces(crucesConcesion(q)))
      .catch(() => vivo && setCruces([]));
    return () => {
      vivo = false;
    };
  }, [base, centro?.[0], centro?.[1]]); // eslint-disable-line react-hooks/exhaustive-deps

  if (c === "buscando") return <ObiBuscando grande className="mt-4 py-12" texto={`Buscando la concesión ${codigo}`} detalle="En el catastro del INGEMMET. Su servidor tarda a veces unos segundos." />;
  if (c === "error" || c === null) {
    return (
      <div className="mt-4 grid place-items-center rounded-2xl border border-line bg-paper px-4 py-14 text-center" aria-live="polite">
        <IconoPixel nombre="alerta" tamano={28} className="text-granate" />
        <p className="mt-3 font-display text-bloque font-bold text-ink">
          {c === "error" ? "El catastro del INGEMMET no respondió" : `No hay una concesión con el código ${codigo}`}
        </p>
        <p className="mt-1 max-w-[52ch] text-meta text-inkSoft">
          {c === "error" ? "Su servidor se cae a ratos. Vuelve a cargar la página en un momento." : "Revisa el código: son nueve a doce cifras. Puedes encontrarla tocando el mapa de minería con las concesiones prendidas."}
        </p>
        <Link href={rutaEn(base, "/mineria-ilegal")} className="nat-boton mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-granate px-4 text-meta font-semibold text-paper">
          Ir al mapa de minería <IconoPixel nombre="flecha" tamano={11} />
        </Link>
      </div>
    );
  }

  const e = estadoConcesion(c.leyenda);
  // «MADRE DE DIOS» → «Madre de Dios»: cada palabra con mayúscula, salvo los artículos y preposiciones.
  const nombrePropio = (s: string) => s.toLowerCase().split(/\s+/).map((w, i) => (i > 0 && /^(de|del|la|las|los|el|y)$/.test(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(" ");
  const lugar = [c.distrito, c.provincia, c.departamento].filter(Boolean).map((x) => nombrePropio(x!));
  const lugarTexto = lugar.length ? `${lugar[0]}${lugar.length > 1 ? ` (${lugar.slice(1).join(", ")})` : ""}` : null;
  const edad = c.pedido ? aniosEntre(c.pedido, c.extincion?.fecha ?? hoy) : null;
  // Menos de un año: en meses («7 meses»), no «0 años».
  const meses = c.pedido ? Math.max(0, Math.floor((Date.parse(c.extincion?.fecha ?? hoy) - Date.parse(c.pedido)) / (30.44 * 864e5))) : null;
  const edadTexto = edad == null ? "Sin dato" : edad >= 1 ? `${edad} ${edad === 1 ? "año" : "años"}` : meses ? `${meses} ${meses === 1 ? "mes" : "meses"}` : "Días";
  const canchas = Math.round(c.ha / 0.714);
  const extinta = /EXTIN/i.test(c.leyenda);
  const frase = `${e.texto === "Petitorio en trámite" ? "Un pedido" : "Un derecho"} de ${ha(c.ha)} para minería ${sustanciaTexto(c.sustancia)}${lugarTexto ? ` en ${lugarTexto}` : ""}${c.pedido ? `, pedido el ${fechaLarga(c.pedido)}` : ""}. ${extinta ? `Se extinguió${c.extincion?.fecha ? ` el ${fechaLarga(c.extincion.fecha)}` : ""}.` : /TR[AÁ]MITE/i.test(c.leyenda) ? "Sigue en trámite: todavía no da derecho a explorar ni explotar." : /TITUL/i.test(c.leyenda) ? "Está titulada: su titular tiene derecho a explorar y explotar, con los permisos ambientales que exige la ley." : `En el catastro figura como «${c.leyenda ? c.leyenda.toLowerCase() : "sin estado"}»: no es una concesión titulada, en trámite ni extinguida.`}`;
  const visor = centro ? `/satelite?c=${centro[0].toFixed(4)},${centro[1].toFixed(4)},14&desde=concesion` : "/satelite";

  // La historia: lo que el catastro fecha, en orden.
  const hitos: { icono: NombreIconoPixel; titulo: string; texto: string; fecha: string | null; tono?: "fuego" }[] = [
    ...(c.pedido ? [{ icono: "normas" as NombreIconoPixel, titulo: "Se pidió la concesión", texto: `Alguien formuló el petitorio ante el INGEMMET${c.hora ? ` a las ${c.hora}` : ""}. El primero que pide un área es quien la obtiene.`, fecha: c.pedido }] : []),
    ...(/TITUL/i.test(c.leyenda) ? [{ icono: "mineria" as NombreIconoPixel, titulo: "Se tituló", texto: "El INGEMMET otorgó el título. El catastro abierto no trae la fecha del título.", fecha: null }] : []),
    ...(c.extincion ? [{ icono: "cerrar" as NombreIconoPixel, titulo: "Se extinguió", texto: `${c.extincion.resolucion ? `Resolución ${c.extincion.resolucion}. ` : ""}El área queda libre para otro pedido.`, fecha: c.extincion.fecha, tono: "fuego" as const }] : []),
    ...(c.actualizado ? [{ icono: "fuentes" as NombreIconoPixel, titulo: "Última actualización del catastro", texto: c.tipoEstado ? `Estado registrado: ${c.tipoEstado}.` : "El INGEMMET revisó este registro.", fecha: c.actualizado }] : []),
  ];

  const datos: [string, string | null][] = [
    ["Código", c.codigo],
    ["Nombre", nombre],
    ["Estado", c.tipoEstado ?? e.texto],
    ["Sustancia", sustanciaTexto(c.sustancia)],
    ["Hectáreas", ha(c.ha)],
    ["Pedida el", c.pedido ? fechaLarga(c.pedido, c.hora) : null],
    ["Departamento", c.departamento],
    ["Provincia", c.provincia],
    ["Distrito", c.distrito],
    ["Ubigeo", c.ubigeo],
    ["Carta nacional", c.carta],
    ["Zona UTM", c.zona],
    // La calificación sólo si viene en palabras: el catastro a veces trae una letra sin leyenda pública.
    ["Calificación del titular", c.calificacion && c.calificacion.length > 2 ? c.calificacion : null],
    ["Resolución de extinción", c.extincion?.resolucion ?? null],
    ["Catastro actualizado el", c.actualizado ? fechaLarga(c.actualizado) : null],
  ];

  return (
    <>
      <header className="mt-4 overflow-hidden rounded-2xl border border-line bg-paper">
        <div className="grid gap-5 p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="min-w-0">
            <div className="flex flex-wrap gap-1.5">
              <Chip tono={e.tono}>{e.texto}</Chip>
              <Chip tono="neutro">Minería {sustanciaTexto(c.sustancia)}</Chip>
              {lugar.length ? <Chip tono="neutro">{lugar[lugar.length - 1]}</Chip> : null}
            </div>
            <h1 className="mt-3 font-display text-cifra font-bold leading-tight tracking-[-0.02em] text-ink sm:text-titulo">
              {nombre ? (
                <>
                  {nombre}
                  <span className="mt-1 block font-mono text-bloque font-semibold tabular-nums text-inkSoft">Concesión minera {c.codigo}</span>
                </>
              ) : (
                <>
                  Concesión minera <span className="font-mono tabular-nums">{c.codigo}</span>
                </>
              )}
            </h1>
            <p className="mt-2 max-w-[68ch] text-cuerpo leading-relaxed text-inkSoft">{frase}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <a href="#evolucion" className="nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl bg-granate px-4 text-meta font-semibold text-paper">
                <IconoPixel nombre="play" tamano={13} /> Verla año por año
              </a>
              <Link href={rutaEn(base, visor)} className="nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 text-meta font-semibold text-ink hover:bg-paperSoft">
                <IconoPixel nombre="satelite" tamano={14} className="text-granate" /> Abrirla en el visor satelital
              </Link>
              <a href={VISOR_INGEMMET} target="_blank" rel="noopener noreferrer" className="nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 text-meta font-semibold text-ink hover:bg-paperSoft">
                En el GEOCATMIN del INGEMMET
              </a>
              <AccionesFicha titulo={`Concesión minera ${c.codigo}`} que={`Concesión minera ${c.codigo}`} fuente="Catastro Minero del INGEMMET" url={VISOR_INGEMMET} corte={hoy} />
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-2 self-start">
            {(
              [
                [ha(c.ha), `unas ${canchas.toLocaleString("es-PE")} canchas de fútbol`, "acento"],
                [edadTexto, extinta ? "duró desde el pedido" : "desde el pedido", "neutro"],
                [c.pedido ? c.pedido.slice(0, 4) : "Sin dato", "año del pedido", "neutro"],
                [/TITUL/i.test(c.leyenda) ? "Titulada" : /TR[AÁ]MITE/i.test(c.leyenda) ? "En trámite" : extinta ? "Extinguida" : e.texto, "estado hoy", e.tono],
              ] as const
            ).map(([v, t, tono]) => (
              <div key={t} className={cn("rounded-xl border p-3", tono === "acento" ? "border-granate/40 bg-granate-50" : tono === "oro" ? "border-[rgb(var(--nat-oro)/0.45)] bg-[rgb(var(--nat-oro)/0.08)]" : "border-line bg-paperSoft")}>
                <dd className="font-display text-bloque font-bold leading-tight tabular-nums text-ink">{v}</dd>
                <dt className="mt-0.5 text-micro leading-snug text-inkSoft">{t}</dt>
              </div>
            ))}
          </dl>
        </div>
      </header>

      <Caja id="evolucion" icono="satelite" titulo="El lugar, año por año" meta="Toca un año o pulsa «Ver la evolución». Lo pintado desde el pedido es la época con la concesión." className="mt-4 scroll-mt-24">
        {c.anillos.length ? (
          <EvolucionConcesion anillos={c.anillos} pedido={c.pedido} extincion={c.extincion?.fecha ?? null} ayer={ayer} codigo={c.codigo} estado={/TITUL/i.test(c.leyenda) ? "titulada" : /TR[AÁ]MITE/i.test(c.leyenda) ? "tramite" : /EXTIN/i.test(c.leyenda) ? "extinguida" : "otra"} />
        ) : (
          <p className="text-meta text-inkSoft">El catastro no trae el límite de esta concesión.</p>
        )}
      </Caja>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Caja icono="quien" titulo="Quién la pidió" meta="El titular según el catastro: una empresa con su nombre; una persona con el apellido materno tapado, como en Vigía." className="lg:col-span-2">
          <TitularesDeConcesion codigo={c.codigo} base={base} />
        </Caja>
        <Caja
          id="expediente"
          icono="normas"
          titulo="El expediente en el INGEMMET"
          meta="Su estado, dónde está el trámite, sus resoluciones y sus pagos, preguntados ahora al SIDEMCAT, el sistema de derechos mineros."
          className="scroll-mt-24 lg:col-span-2"
        >
          <ExpedienteIngemmet codigo={c.codigo} hoy={hoy} />
        </Caja>
        {c.anillos.length ? (
          <Caja icono="explorar" titulo="Alrededor" meta="Las concesiones que tocan su límite y lo que se pidió cerca hace poco, preguntado ahora al catastro." className="lg:col-span-2">
            <AlrededorConcesion anillos={c.anillos} codigo={c.codigo} base={base} hoy={hoy} />
          </Caja>
        ) : null}
        <Caja icono="normas" titulo="Su historia" meta="Lo que el catastro fecha, en orden.">
          <ol className="relative space-y-4">
            <span aria-hidden className="nat-camino-v absolute bottom-3 left-[1.05rem] top-3 w-1 opacity-50" />
            {hitos.map((h) => (
              <li key={h.titulo} className="relative flex gap-3">
                <span aria-hidden className={cn("relative z-[1] grid h-9 w-9 shrink-0 place-items-center rounded-lg", h.tono === "fuego" ? "bg-[rgb(var(--nat-fuego))] text-paper" : "bg-granate text-paper")}>
                  <IconoPixel nombre={h.icono} tamano={16} />
                </span>
                <div className="min-w-0 pt-0.5">
                  <p className="flex flex-wrap items-baseline gap-x-2 text-dato font-semibold text-ink">
                    {h.titulo}
                    {h.fecha ? <span className="font-mono text-micro font-normal text-inkSoft">{fechaLarga(h.fecha)}</span> : null}
                  </p>
                  <p className="mt-0.5 text-meta leading-relaxed text-inkSoft">{h.texto}</p>
                </div>
              </li>
            ))}
            <li className="relative flex gap-3">
              <span aria-hidden className="relative z-[1] grid h-9 w-9 shrink-0 place-items-center rounded-lg border-2 border-granate bg-paper text-granate">
                <IconoPixel nombre="ubicacion" tamano={16} />
              </span>
              <div className="min-w-0 pt-0.5">
                <p className="text-dato font-semibold text-ink">Hoy: {e.texto.toLowerCase()}</p>
                <p className="mt-0.5 text-meta leading-relaxed text-inkSoft">Según el catastro, consultado ahora.</p>
              </div>
            </li>
          </ol>
        </Caja>
        <Caja icono="explorar" titulo="Con qué se cruza y qué tiene cerca" meta="Desde el centro de su límite.">
          {cruces ? (
            cruces.length ? (
              <Relacionado items={cruces} base={base} />
            ) : (
              <p className="text-meta text-inkSoft">No pudimos revisar qué hay alrededor. Ábrela en el visor satelital para verlo en el mapa.</p>
            )
          ) : (
            <p className="text-meta text-inkSoft" aria-live="polite">
              Revisando áreas protegidas, comunidades, lotes y alertas alrededor…
            </p>
          )}
        </Caja>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <Caja icono="fuentes" titulo="Todos sus datos en el catastro" meta="Los campos públicos del INGEMMET. Si el nombre de la concesión parece el de una persona, no se muestra.">
          <dl className="grid gap-x-6 sm:grid-cols-2">
            {datos
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <div key={k} className="flex items-baseline justify-between gap-3 border-b border-line py-2">
                  <dt className="text-meta text-inkSoft">{k}</dt>
                  <dd className="min-w-0 text-right font-mono text-rotulo text-ink [overflow-wrap:anywhere]">{v}</dd>
                </div>
              ))}
          </dl>
        </Caja>
        <Caja icono="alerta" titulo="Antes de sacar conclusiones">
          <ul className="space-y-2.5 text-meta leading-relaxed text-inkSoft">
            <li>
              <b className="font-semibold text-ink">Una concesión no es una mina.</b> Es un derecho a explorar o explotar; para operar hacen falta permisos ambientales y el acuerdo con quien es dueño del terreno.
            </li>
            <li>
              <b className="font-semibold text-ink">Un petitorio todavía no da derechos.</b> Es un pedido que el INGEMMET evalúa.
            </li>
            <li>
              <b className="font-semibold text-ink">Un apellido tapado.</b> Si el titular es una persona, sale con el apellido paterno, el materno tapado y sus nombres, como en Vigía; nunca su documento.
            </li>
          </ul>
          <p className="mt-3 border-t border-line pt-3 text-micro text-mute">
            Fuente:{" "}
            <a href={VISOR_INGEMMET} target="_blank" rel="noopener noreferrer" className="font-semibold text-granate hover:underline">
              Catastro Minero del INGEMMET (GEOCATMIN)
            </a>
            , consultado el {fechaLarga(hoy)}.
          </p>
        </Caja>
      </div>
    </>
  );
}
