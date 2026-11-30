"use client";

import { useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import { IconoPixel } from "../pixel/IconoPixel";

const VISTO = ["Máquinas o motores", "Humo o fuego", "Árboles caídos o quemados", "Agua de otro color", "Camiones con madera", "Dragas o balsas en el río", "Animales silvestres en jaulas", "Basura o desmonte"];

/**
 * El armador de la denuncia (Gobserva Naturaleza, «Qué hacer si ves algo»): cuándo, dónde, qué y si hay pruebas, en un texto
 * listo para pegar en el formulario de la entidad. Nada sale de este navegador salvo, si se pide, la ubicación redondeada a
 * unos 1 km para saber el distrito y el área protegida (la misma consulta que usa el mapa). No se guarda nada.
 */
export function ArmaDenuncia({ base }: { base: string }) {
  const [cuando, setCuando] = useState("");
  const [desde, setDesde] = useState(false);
  const [donde, setDonde] = useState("");
  const [coords, setCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [lugar, setLugar] = useState<string | null>(null);
  const [buscando, setBuscando] = useState<"" | "buscando" | "fallo" | "sin-permiso">("");
  const [que, setQue] = useState<string[]>([]);
  const [detalle, setDetalle] = useState("");
  const [pruebas, setPruebas] = useState(false);
  const [copiado, setCopiado] = useState<"" | "si" | "no">("");

  const usarUbicacion = () => {
    if (!navigator.geolocation) {
      setBuscando("fallo");
      return;
    }
    setBuscando("buscando");
    navigator.geolocation.getCurrentPosition(
      async (p) => {
        const lat = Math.round(p.coords.latitude * 100000) / 100000;
        const lon = Math.round(p.coords.longitude * 100000) / 100000;
        setCoords({ lat, lon });
        try {
          const r = await fetch(`${base}/satelite/aqui?lon=${lon.toFixed(2)}&lat=${lat.toFixed(2)}`);
          const d = (await r.json()) as { distrito?: { nombre: string; provincia: string | null } | null; region?: { nombre: string } | null; area?: { nombre: string } | null };
          const partes = [d.distrito ? `distrito de ${d.distrito.nombre}` : null, d.distrito?.provincia ? `provincia de ${d.distrito.provincia}` : null, d.region?.nombre ?? null].filter(Boolean);
          setLugar(partes.length ? `${partes.join(", ")}${d.area ? `, dentro de ${d.area.nombre}` : ""}` : null);
          setBuscando("");
        } catch {
          setBuscando("");
        }
      },
      (e) => setBuscando(e.code === e.PERMISSION_DENIED ? "sin-permiso" : "fallo"),
      { enableHighAccuracy: true, timeout: 15000 },
    );
  };

  const texto = useMemo(() => {
    const lineas = [
      `Cuándo: ${cuando ? `${desde ? "desde " : ""}${new Date(cuando).toLocaleString("es-PE", { dateStyle: "long", timeStyle: "short" })}` : "(el día y la hora)"}`,
      `Dónde: ${[lugar, donde.trim()].filter(Boolean).join(". ") || "(distrito, centro poblado y una referencia)"}${coords ? `. Coordenadas: ${coords.lat}, ${coords.lon}` : ""}`,
      `Qué vi: ${[...que, detalle.trim()].filter(Boolean).join("; ") || "(lo que viste, sin suponer)"}`,
      `Pruebas: ${pruebas ? "tengo fotos o videos tomados a distancia y sin poner a nadie en riesgo" : "no tengo fotos ni videos"}`,
    ];
    return lineas.join("\n");
  }, [cuando, desde, lugar, donde, coords, que, detalle, pruebas]);

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado("si");
    } catch {
      setCopiado("no");
    }
    window.setTimeout(() => setCopiado(""), 2600);
  };

  const campo = "mt-1 block w-full min-w-0 rounded-xl border border-line bg-paper px-3 text-meta text-ink placeholder:text-mute focus:border-granate focus:outline-none";
  const paso = (n: number, titulo: string) => (
    <p className="flex items-center gap-2 text-dato font-semibold text-ink">
      <span className="grid h-6 w-6 place-items-center rounded-md border border-granate font-mono text-micro text-granate">{n}</span>
      {titulo}
    </p>
  );

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-line bg-paperSoft p-3.5">
          {paso(1, "Cuándo")}
          <input type="datetime-local" value={cuando} onChange={(e) => setCuando(e.target.value)} aria-label="Cuándo lo viste" className={cn(campo, "h-11")} />
          <label className="mt-2 flex cursor-pointer items-center gap-2 text-micro text-ink">
            <input type="checkbox" checked={desde} onChange={(e) => setDesde(e.target.checked)} className="h-4 w-4 accent-[rgb(var(--granate))]" />
            Lo vengo viendo desde esa fecha
          </label>
        </div>

        <div className="rounded-2xl border border-line bg-paperSoft p-3.5">
          {paso(2, "Dónde")}
          <button type="button" onClick={usarUbicacion} disabled={buscando === "buscando"} className="nat-boton mt-1 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-granate px-3 text-meta font-semibold text-paper disabled:opacity-60">
            <IconoPixel nombre="ubicacion" tamano={14} /> {buscando === "buscando" ? "Buscando dónde estás…" : coords ? "Volver a ubicarme" : "Usar mi ubicación"}
          </button>
          <p className="mt-1.5 text-micro leading-snug text-inkSoft" aria-live="polite">
            {buscando === "buscando" ? "Buscando el distrito…" : buscando === "sin-permiso" ? "El navegador no dio permiso. Escribe el lugar abajo." : buscando === "fallo" ? "No se pudo ubicar. Escribe el lugar abajo." : lugar ? <b className="font-semibold text-ink">{lugar}</b> : "Sólo para saber el distrito; nada se guarda."}
          </p>
          <input value={donde} onChange={(e) => setDonde(e.target.value)} placeholder="Centro poblado y una referencia: un río, un km de carretera" aria-label="Referencia del lugar" className={cn(campo, "h-11")} />
        </div>

        <div className="rounded-2xl border border-line bg-paperSoft p-3.5 sm:col-span-2">
          {paso(3, "Qué viste")}
          <div role="group" aria-label="Lo que viste" className="mt-1.5 flex flex-wrap gap-1.5">
            {VISTO.map((v) => {
              const activo = que.includes(v);
              return (
                <button key={v} type="button" aria-pressed={activo} onClick={() => setQue((x) => (activo ? x.filter((y) => y !== v) : [...x, v]))} className={cn("nat-boton min-h-10 rounded-xl border px-3 text-micro font-semibold", activo ? "border-granate bg-granate text-paper" : "border-line bg-paper text-ink hover:border-granate/60")}>
                  {v}
                </button>
              );
            })}
          </div>
          <textarea value={detalle} onChange={(e) => setDetalle(e.target.value)} rows={2} placeholder="Algo más, sin suponer quién lo hizo" aria-label="Detalle de lo que viste" className={cn(campo, "mt-2 py-2")} />
        </div>

        <div className="rounded-2xl border border-line bg-paperSoft p-3.5 sm:col-span-2">
          {paso(4, "Pruebas")}
          <div role="group" aria-label="Pruebas" className="mt-1 grid grid-cols-2 gap-1.5">
            {[
              [false, "No tengo fotos"],
              [true, "Tengo fotos o videos"],
            ].map(([v, t]) => (
              <button key={String(v)} type="button" aria-pressed={pruebas === v} onClick={() => setPruebas(v as boolean)} className={cn("nat-boton min-h-11 rounded-xl border px-3 text-micro font-semibold", pruebas === v ? "border-granate bg-granate text-paper" : "border-line bg-paper text-ink hover:border-granate/60")}>
                {t as string}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-micro leading-snug text-inkSoft">Sólo si fue seguro: de lejos y sin mostrar a personas.</p>
        </div>
      </div>

      <div className="flex min-w-0 flex-col rounded-2xl border border-granate/40 bg-granate-50 p-3.5">
        <p className="font-display text-bloque font-bold leading-tight text-ink">Tu texto, listo para pegar</p>
        <p className="mt-0.5 text-micro leading-snug text-inkSoft">Cópialo y pégalo en el formulario de la entidad del paso 3.</p>
        <pre className="mt-2.5 flex-1 whitespace-pre-wrap break-words rounded-xl border border-line bg-paper p-3 font-mono text-micro leading-relaxed text-ink">{texto}</pre>
        <button type="button" onClick={copiar} className="nat-boton mt-2.5 flex min-h-11 items-center justify-center gap-2 rounded-xl bg-granate px-3 text-meta font-semibold text-paper">
          <IconoPixel nombre="fuentes" tamano={14} /> <span aria-live="polite">{copiado === "si" ? "Copiado" : copiado === "no" ? "No se pudo copiar: selecciónalo a mano" : "Copiar el texto"}</span>
        </button>
      </div>
    </div>
  );
}
