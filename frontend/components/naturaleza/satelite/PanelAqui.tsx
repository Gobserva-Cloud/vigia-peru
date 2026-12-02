"use client";

import { useEffect, useState } from "react";
import { consultarCatastro, estadoConcesion, sustanciaTexto, type ConcesionEnPunto } from "@/lib/naturaleza/catastro-minero";
import { titularesDe } from "@/lib/naturaleza/titulares";
import { cn } from "@/lib/utils";
import { IconoPixel } from "../pixel/IconoPixel";
import type { NombreIconoPixel } from "../pixel/iconosPixel";

/**
 * La pestaña «Aquí» del visor satelital (2026-11-28, el usuario: «no me da mucha información»): lo que el sitio sabe del
 * punto que está en el centro del mapa. Al mover el mapa (de cerca) pide /satelite/aqui y arma, en cajas: dónde estás, las
 * alertas del distrito, el área protegida que lo contiene o la más cercana, los focos de calor y la minería a 25 km, las
 * especies registradas cerca y las puertas a cada ficha. Debajo, siempre, la guía para leer la imagen. De lejos, las
 * cifras del país y la invitación a acercarse.
 */
const ECOSISTEMAS = "https://geoservidorperu.minam.gob.pe/arcgis/rest/services/Servicios_GeoPERU/ServicioEcosistemas_MINAM/MapServer/0";

export interface DatosAqui {
  lon: number;
  lat: number;
  enPeru: boolean;
  region: { ubigeo: string; nombre: string; alertas: number; puestoAlertas: number | null; mineriaHa: number; focos7d: number; areas: number } | null;
  distrito: { ubigeo: string; nombre: string; provincia: string | null; alertas: number; ultima: number; puesto: number } | null;
  area: { codigo: string; nombre: string; categoria: string; hectareas: number; perdidaHa: number | null; perdidaAnio: number | null; sitiosMineria: number } | null;
  areaCercana: { codigo: string; nombre: string; km: number; hacia: string } | null;
  focos: { n: number; masCercanoKm: number | null; ultimo: string | null };
  mineria: { sitios: number; activos: number; masCercano: { lugar: string | null; tipo: string; estado: string; km: number } | null; zona: { provincia: string; ha: number; km: number } | null; cerca?: { ha: number; km: number | null } };
  especies: { id: number; nombre: string; cientifico: string; estado: string | null; amenazada: boolean; foto: string; n: number }[];
  frase: string;
  /** El lote de hidrocarburos y la concesión forestal que contienen el punto, y la comunidad indígena más cercana. */
  derechos?: {
    lote: { lote: string; operador: string | null; contrato: string | null } | null;
    concesion: { tipo: string; contrato: string | null; ha: number } | null;
    comunidad: { id: number; nombre: string; tipo: string; pueblo: string | null; km: number } | null;
  };
}

export interface CifrasPais {
  anio: number;
  alertas: number;
  focos7d: number;
  areas: number;
  mineriaHa: number;
}

const n = (v: number) => v.toLocaleString("es-PE");
const ha = (v: number) => `${Math.round(v).toLocaleString("es-PE")} ha`;

/** Qué es cada cosa que se ve en una imagen de 30 m en color natural. */
const GUIA: { color: string; que: string; como: string }[] = [
  { color: "rgb(28,62,36)", que: "Bosque en pie", como: "Verde oscuro y parejo, con textura de brócoli." },
  { color: "rgb(128,168,84)", que: "Chacras y pastos", como: "Verde claro en parches de bordes rectos, pegados a un camino o un río." },
  { color: "rgb(196,160,112)", que: "Tala o quema reciente", como: "Marrón o rosado: suelo desnudo donde antes había bosque." },
  { color: "rgb(214,196,150)", que: "Minería de oro", como: "Arena clara con pozas turquesa, café o verdosas, en fila a lo largo de un río." },
  { color: "rgb(150,112,72)", que: "Ríos con sedimento", como: "Cintas color café con leche; los ríos limpios se ven oscuros." },
  { color: "rgb(236,236,236)", que: "Nubes y su sombra", como: "Manchas blancas con una mancha negra al lado: no es deforestación." },
];

function Cifra({ valor, etiqueta, tono, icono }: { valor: string; etiqueta: string; tono?: "perdida" | "fuego" | "oro" | "acento"; icono: NombreIconoPixel }) {
  const color = tono === "perdida" ? "text-[rgb(var(--nat-perdida-3))]" : tono === "fuego" ? "text-[rgb(var(--nat-fuego))]" : tono === "oro" ? "text-[rgb(var(--nat-oro))]" : tono === "acento" ? "text-granate" : "text-ink";
  return (
    <div className="min-w-0 rounded-xl border border-line bg-paperSoft px-3 py-2.5">
      <p className={cn("flex items-center gap-1.5 font-display text-bloque font-bold leading-none tabular-nums", color)}>
        <IconoPixel nombre={icono} tamano={14} className="shrink-0" /> {valor}
      </p>
      <p className="mt-1 text-micro leading-snug text-inkSoft">{etiqueta}</p>
    </div>
  );
}

function Puerta({ href, texto, detalle, icono }: { href: string; texto: string; detalle?: string; icono: NombreIconoPixel }) {
  return (
    <a href={href} className="nat-boton group flex min-h-12 items-center gap-3 rounded-xl border border-line bg-paperSoft px-3 py-2 hover:border-granate/50">
      <IconoPixel nombre={icono} tamano={16} className="shrink-0 text-granate" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-dato font-semibold text-ink">{texto}</span>
        {detalle ? <span className="block truncate text-micro text-inkSoft">{detalle}</span> : null}
      </span>
      <IconoPixel nombre="flecha" tamano={11} className="shrink-0 text-granate transition-transform group-hover:translate-x-1" />
    </a>
  );
}

function Guia() {
  return (
    <section className="rounded-2xl border border-line bg-paper">
      <header className="border-b border-line px-3.5 py-2.5">
        <h3 className="font-display text-cuerpo font-bold text-ink">Cómo leer la imagen</h3>
        <p className="text-micro text-inkSoft">En las imágenes de 30 m en color natural, de cerca.</p>
      </header>
      <ul className="grid gap-px bg-line sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        {GUIA.map((g) => (
          <li key={g.que} className="flex gap-2.5 bg-paper p-3">
            <span aria-hidden className="mt-0.5 h-8 w-8 shrink-0 rounded-md border border-line" style={{ background: g.color }} />
            <span className="min-w-0">
              <span className="block text-dato font-semibold text-ink">{g.que}</span>
              <span className="block text-micro leading-snug text-inkSoft">{g.como}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function PanelAqui({
  centro,
  pais,
  verLugares,
  verClaro,
}: {
  centro: [number, number] | null;
  pais: CifrasPais;
  verLugares: () => void;
  /** Si la imagen que se ve no es de 30 m: busca el día despejado más reciente de este punto y lo pone. Devuelve si lo halló. */
  verClaro?: () => Promise<boolean>;
}) {
  const [claro, setClaro] = useState<"" | "buscando" | "nada">("");
  const [datos, setDatos] = useState<DatosAqui | null>(null);
  const [cargando, setCargando] = useState(false);
  const [base, setBase] = useState("");
  useEffect(() => setBase(window.location.pathname.startsWith("/naturaleza") ? "/naturaleza" : ""), []);

  const lon = centro ? centro[0].toFixed(2) : null;
  const lat = centro ? centro[1].toFixed(2) : null;
  // El ecosistema del punto, del Mapa Nacional de Ecosistemas: se le pregunta al servidor del MINAM desde el navegador.
  const [eco, setEco] = useState<{ nombre: string | null } | "buscando" | null>(null);
  useEffect(() => {
    if (lon == null || lat == null) {
      setEco(null);
      return;
    }
    const control = new AbortController();
    const t = window.setTimeout(() => {
      setEco("buscando");
      fetch(`${ECOSISTEMAS}/query?geometry=${lon},${lat}&geometryType=esriGeometryPoint&inSR=4326&spatialRel=esriSpatialRelIntersects&outFields=eco_layer&returnGeometry=false&f=json`, { signal: control.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((j: { features?: { attributes: { eco_layer?: string } }[] } | null) => setEco(j ? { nombre: j.features?.[0]?.attributes.eco_layer?.trim() || null } : null))
        .catch(() => {
          if (!control.signal.aborted) setEco(null);
        });
    }, 900);
    return () => {
      window.clearTimeout(t);
      control.abort();
    };
  }, [lon, lat]);
  // Las concesiones mineras que cubren el centro, preguntadas al catastro del INGEMMET (sin titulares) cuando el mapa se queda quieto.
  const lon4 = centro ? centro[0].toFixed(4) : null;
  const lat4 = centro ? centro[1].toFixed(4) : null;
  const [mineras, setMineras] = useState<ConcesionEnPunto[] | null>(null);
  // Su titular (empresa con su nombre, persona con un apellido tapado), cuando llega.
  const [quienMinera, setQuienMinera] = useState<Record<string, string>>({});
  useEffect(() => {
    setQuienMinera({});
    if (!mineras?.length) return;
    let vivo = true;
    // recorte: las mismas tres concesiones que se listan abajo.
    Promise.all(mineras.slice(0, 3).map((m) => (m.codigo ? titularesDe(m.codigo).then((ts) => [m.codigo!, ts.map((x) => x.nombre).join("; ")] as const) : Promise.resolve(null))))
      .then((pares) => vivo && setQuienMinera(Object.fromEntries(pares.filter((x): x is readonly [string, string] => !!x && !!x[1]))))
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, [mineras]);
  useEffect(() => {
    setMineras(null);
    if (lon4 == null || lat4 == null) return;
    let vivo = true;
    const t = window.setTimeout(() => {
      consultarCatastro(Number(lon4), Number(lat4))
        .then((x) => vivo && setMineras(x))
        .catch(() => vivo && setMineras(null));
    }, 1100);
    return () => {
      vivo = false;
      window.clearTimeout(t);
    };
  }, [lon4, lat4]);
  useEffect(() => {
    if (lon == null || lat == null) {
      setDatos(null);
      return;
    }
    const control = new AbortController();
    // Se espera a que el mapa se quede quieto: arrastrarlo no dispara un pedido por cada cuadro.
    const t = window.setTimeout(() => {
      setCargando(true);
      const b = window.location.pathname.startsWith("/naturaleza") ? "/naturaleza" : "";
      fetch(`${b}/satelite/aqui?lon=${lon}&lat=${lat}`, { signal: control.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((j: DatosAqui | null) => {
          setDatos(j);
          setCargando(false);
        })
        .catch(() => {
          if (!control.signal.aborted) setCargando(false);
        });
    }, 350);
    return () => {
      window.clearTimeout(t);
      control.abort();
    };
  }, [lon, lat]);

  if (!centro) {
    return (
      <div role="tabpanel" className="mt-3 space-y-3">
        <section className="rounded-2xl border border-granate/40 bg-granate-50 p-3.5">
          <h3 className="flex items-center gap-2 font-display text-cuerpo font-bold text-ink">
            <IconoPixel nombre="lugar" tamano={16} className="text-granate" /> Acércate a un lugar
          </h3>
          <p className="mt-1 text-meta leading-relaxed text-inkSoft">Con el mapa de cerca, aquí aparece qué hay en ese punto: su distrito y sus alertas, el área protegida, los focos de calor, la minería y las especies vistas cerca.</p>
          <button type="button" onClick={verLugares} className="nat-boton mt-2.5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-granate px-4 text-meta font-semibold text-paper">
            Elegir un lugar de la lista <IconoPixel nombre="flecha" tamano={11} />
          </button>
        </section>
        <section className="rounded-2xl border border-line bg-paper p-3.5">
          <h3 className="font-display text-cuerpo font-bold text-ink">El Perú, ahora</h3>
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <Cifra icono="deforestacion" tono="perdida" valor={n(pais.alertas)} etiqueta={`alertas de bosque en ${pais.anio}`} />
            <Cifra icono="incendios" tono="fuego" valor={n(pais.focos7d)} etiqueta="focos de calor en 7 días" />
            <Cifra icono="mineria" tono="oro" valor={ha(pais.mineriaHa)} etiqueta="de minería vista en la Amazonía" />
            <Cifra icono="areas" tono="acento" valor={n(pais.areas)} etiqueta="áreas protegidas" />
          </div>
        </section>
        <Guia />
      </div>
    );
  }

  const d = datos;
  return (
    <div role="tabpanel" className="mt-3 space-y-3" aria-busy={cargando}>
      <section className={cn("rounded-2xl border border-line bg-paper p-3.5 transition-opacity duration-rapido", cargando && "opacity-60")}>
        <p className="font-mono text-micro text-mute">
          {Math.abs(centro[1]).toFixed(3)}° S, {Math.abs(centro[0]).toFixed(3)}° O
        </p>
        <h3 className="mt-0.5 font-display text-bloque font-bold leading-tight text-ink">{d ? (d.enPeru ? (d.distrito ? `${d.distrito.nombre}, ${d.region?.nombre}` : d.region?.nombre) : "Fuera del Perú") : "Mirando qué hay aquí…"}</h3>
        {d?.distrito?.provincia ? <p className="text-micro text-inkSoft">Provincia de {d.distrito.provincia}</p> : null}
        {d ? <p className="mt-2 text-meta leading-relaxed text-inkSoft">{d.frase}</p> : null}
        {verClaro && d?.enPeru ? (
          <div className="mt-3 rounded-xl border border-granate/40 bg-granate-50 p-3">
            <p className="text-micro leading-relaxed text-inkSoft">{claro === "nada" ? "No hay un día despejado de 30 m en los últimos meses para este punto. Prueba en «Fechas»." : "La imagen que ves es la de ayer, de 375 m: de cerca se ve borrosa o con nubes."}</p>
            <button
              type="button"
              disabled={claro === "buscando"}
              onClick={async () => {
                setClaro("buscando");
                setClaro((await verClaro()) ? "" : "nada");
              }}
              className="nat-boton mt-2 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-granate px-4 text-meta font-semibold text-paper disabled:opacity-70"
            >
              <IconoPixel nombre="satelite" tamano={14} /> {claro === "buscando" ? "Buscando un día despejado…" : "Ver la imagen nítida más reciente (30 m)"}
            </button>
          </div>
        ) : null}
        {d?.enPeru ? (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Cifra icono="deforestacion" tono={d.distrito ? "perdida" : undefined} valor={d.distrito ? n(d.distrito.alertas) : "Sin alertas"} etiqueta={d.distrito ? `alertas de bosque en el distrito, ${d.distrito.puesto}.º del país` : "de bosque en este distrito"} />
            <Cifra icono="incendios" tono={d.focos.n ? "fuego" : undefined} valor={n(d.focos.n)} etiqueta={d.focos.masCercanoKm != null ? `focos a 25 km en 7 días; el más cercano, a ${d.focos.masCercanoKm.toLocaleString("es-PE")} km` : "focos de calor a 25 km en 7 días"} />
            <Cifra icono="mineria" tono={d.mineria.sitios ? "oro" : undefined} valor={n(d.mineria.sitios)} etiqueta={d.mineria.sitios ? `sitios de minería ilegal a 25 km, ${n(d.mineria.activos)} ${d.mineria.activos === 1 ? "activo" : "activos"}` : "sitios de minería ilegal a 25 km"} />
            <Cifra icono="flora" tono={d.especies.length ? "acento" : undefined} valor={n(d.especies.length)} etiqueta="especies con ficha vistas cerca" />
          </div>
        ) : null}
      </section>

      {d?.enPeru ? (
        <>
          {eco ? (
            <section className="rounded-2xl border border-line bg-paper p-3.5" aria-live="polite">
              <h3 className="flex items-center gap-2 font-display text-cuerpo font-bold text-ink">
                <IconoPixel nombre="flora" tamano={16} className="text-granate" /> Qué ecosistema es
              </h3>
              <p className="mt-2 rounded-xl border border-line bg-paperSoft px-3 py-2.5 text-dato font-semibold text-ink">{eco === "buscando" ? "Buscando…" : eco.nombre ?? "El mapa no clasifica este punto"}</p>
              <p className="mt-1.5 text-micro leading-relaxed text-inkSoft">
                Según el{" "}
                <a href="https://geoservidorperu.minam.gob.pe/arcgis/rest/services/Servicios_GeoPERU/ServicioEcosistemas_MINAM/MapServer" target="_blank" rel="noopener noreferrer" className="font-semibold text-granate hover:underline">
                  Mapa Nacional de Ecosistemas del MINAM
                </a>
                . Es un mapa a escala nacional: cerca de un borde puede fallar.
              </p>
            </section>
          ) : null}
          {(d.derechos && (d.derechos.lote || d.derechos.concesion || d.derechos.comunidad)) || mineras?.length ? (
            <section className="rounded-2xl border border-line bg-paper p-3.5">
              <h3 className="flex items-center gap-2 font-display text-cuerpo font-bold text-ink">
                <IconoPixel nombre="quien" tamano={16} className="text-granate" /> Quién tiene derechos aquí
              </h3>
              <ul className="mt-2 grid gap-2">
                {[
                  // recorte: hasta tres concesiones sobre el mismo punto; cada una lleva a su ficha y el distrito las lista todas.
                  ...(mineras ?? []).slice(0, 3).map((m, i) => ({ clave: `minera-${m.codigo ?? i}`, icono: "mineria" as const, titulo: `Concesión minera${m.codigo ? ` ${m.codigo}` : ""}`, texto: `${estadoConcesion(m.estado).texto}, ${n(m.ha)} ha de minería ${sustanciaTexto(m.sustancia)}${m.anio ? `, pedida en ${m.anio}` : ""}.${m.codigo && quienMinera[m.codigo] ? ` Titular: ${quienMinera[m.codigo]}.` : ""}`, href: m.codigo ? `${base}/concesiones-mineras/${m.codigo}?desde=satelite` : `${base}/concesiones-mineras?desde=satelite` })),
                  d.derechos?.lote ? { clave: "lote", icono: "mineria" as const, titulo: `Lote ${d.derechos.lote.lote} de petróleo y gas`, texto: `${d.derechos.lote.operador ? `Lo opera ${d.derechos.lote.operador}. ` : ""}${d.derechos.lote.contrato ?? ""}`.trim(), href: `${base}/petroleo?desde=satelite` } : null,
                  d.derechos?.concesion ? { clave: "concesion", icono: "deforestacion" as const, titulo: `Concesión forestal: ${d.derechos.concesion.tipo.toLowerCase()}`, texto: `${d.derechos.concesion.contrato ? `Contrato ${d.derechos.concesion.contrato}. ` : ""}${n(d.derechos.concesion.ha)} ha.`, href: `${base}/concesiones-forestales?desde=satelite` } : null,
                  d.derechos?.comunidad ? { clave: "comunidad", icono: "lugar" as const, titulo: `Comunidad ${d.derechos.comunidad.tipo} ${d.derechos.comunidad.nombre}`, texto: `${d.derechos.comunidad.pueblo ? `Pueblo ${d.derechos.comunidad.pueblo}. ` : ""}Su centro está a ${d.derechos.comunidad.km.toLocaleString("es-PE")} km.`, href: `${base}/territorios-indigenas/${d.derechos.comunidad.id}?desde=satelite` } : null,
                ]
                  .filter((x): x is NonNullable<typeof x> => x != null)
                  .map((x) => (
                    <li key={x.clave}>
                      <a href={x.href} className="nat-boton flex min-h-14 items-center gap-3 rounded-xl border border-line bg-paperSoft px-3 py-2.5 hover:border-granate/50">
                        <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-granate-50 text-granate">
                          <IconoPixel nombre={x.icono} tamano={18} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-dato font-semibold leading-snug text-ink">{x.titulo}</span>
                          <span className="block text-micro leading-relaxed text-inkSoft">{x.texto}</span>
                        </span>
                        <IconoPixel nombre="flecha" tamano={12} className="shrink-0 text-granate" />
                      </a>
                    </li>
                  ))}
              </ul>
              <p className="mt-2 text-micro leading-relaxed text-inkSoft">Un lote o una concesión es un derecho otorgado por el Estado, no una falta ni una mina en operación. Las concesiones mineras salen del catastro del INGEMMET, sin titulares.</p>
            </section>
          ) : null}
          <section className="rounded-2xl border border-line bg-paper p-3.5">
            <h3 className="flex items-center gap-2 font-display text-cuerpo font-bold text-ink">
              <IconoPixel nombre="areas" tamano={16} className="text-granate" /> {d.area ? "Dentro de un área protegida" : "Área protegida más cercana"}
            </h3>
            {d.area ? (
              <>
                <p className="mt-1.5 text-dato font-semibold text-ink">{d.area.nombre}</p>
                <p className="text-micro text-inkSoft">
                  {d.area.categoria}, {ha(d.area.hectareas)}
                </p>
                <dl className="mt-2 grid grid-cols-2 gap-2 text-micro">
                  <div className="rounded-lg border border-line px-2.5 py-2">
                    <dd className="font-display text-dato font-bold tabular-nums text-ink">{d.area.perdidaHa != null ? ha(d.area.perdidaHa) : "Sin monitoreo"}</dd>
                    <dt className="text-inkSoft">{d.area.perdidaAnio ? `de bosque perdido adentro en ${d.area.perdidaAnio}` : "de pérdida de bosque"}</dt>
                  </div>
                  <div className="rounded-lg border border-line px-2.5 py-2">
                    <dd className="font-display text-dato font-bold tabular-nums text-ink">{n(d.area.sitiosMineria)}</dd>
                    <dt className="text-inkSoft">sitios de minería ilegal</dt>
                  </div>
                </dl>
                <p className="mt-2 text-micro text-mute">Según el límite del SERNANP, simplificado a unos 220 m: muy cerca del borde puede fallar. Prende sus límites en «Capas» para verlo.</p>
                <div className="mt-2">
                  <Puerta icono="areas" href={`${base}/areas-protegidas/${d.area.codigo}?desde=satelite`} texto="Abrir su ficha" detalle="Qué vive ahí, su norma y su bosque año por año" />
                </div>
              </>
            ) : d.areaCercana ? (
              <div className="mt-2">
                <Puerta icono="areas" href={`${base}/areas-protegidas/${d.areaCercana.codigo}?desde=satelite`} texto={d.areaCercana.nombre} detalle={`A unos ${n(d.areaCercana.km)} km, hacia el ${d.areaCercana.hacia}`} />
              </div>
            ) : null}
          </section>

          {d.mineria.masCercano || d.mineria.zona ? (
            <section className="rounded-2xl border border-line bg-paper p-3.5">
              <h3 className="flex items-center gap-2 font-display text-cuerpo font-bold text-ink">
                <IconoPixel nombre="mineria" tamano={16} className="text-[rgb(var(--nat-oro))]" /> Minería cerca
              </h3>
              <ul className="mt-1.5 space-y-1.5 text-meta leading-relaxed text-inkSoft">
                {d.mineria.zona ? (
                  <li>
                    A {n(d.mineria.zona.km)} km está uno de los mayores focos mineros de la Amazonía, en la provincia de {d.mineria.zona.provincia}: <strong className="font-semibold text-ink">{ha(d.mineria.zona.ha)}</strong> vistas por el satélite en un cuadro de unos 27 km de lado.
                  </li>
                ) : null}
                {d.mineria.masCercano ? (
                  <li>
                    El sitio ilegal registrado más cercano está a {d.mineria.masCercano.km.toLocaleString("es-PE")} km{d.mineria.masCercano.lugar ? ` (${d.mineria.masCercano.lugar})` : ""}: {d.mineria.masCercano.tipo.toLowerCase()}, {d.mineria.masCercano.estado.toLowerCase()}.
                  </li>
                ) : null}
              </ul>
              <div className="mt-2">
                <Puerta icono="mineria" href={`${base}/mineria-ilegal?m=${centro[0].toFixed(3)},${centro[1].toFixed(3)},11&desde=satelite`} texto="Ver la minería aquí, año por año" />
              </div>
            </section>
          ) : null}

          {d.especies.length ? (
            <section className="rounded-2xl border border-line bg-paper p-3.5">
              <h3 className="flex items-center gap-2 font-display text-cuerpo font-bold text-ink">
                <IconoPixel nombre="flora" tamano={16} className="text-granate" /> Qué se ha visto cerca
              </h3>
              <p className="text-micro text-inkSoft">Registros confirmados en iNaturalist a unos 15 km.</p>
              <ul className="mt-2 grid grid-cols-3 gap-2">
                {d.especies.map((e) => (
                  <li key={e.id} className="min-w-0">
                    <a href={`${base}/flora-y-fauna/${e.id}?desde=satelite`} className="group block overflow-hidden rounded-xl border border-line bg-paperSoft hover:border-granate/50">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={e.foto} alt={`${e.nombre} (${e.cientifico})`} loading="lazy" className="block aspect-square w-full bg-paperDeep object-cover" />
                      <span className="block px-2 py-1.5">
                        <span className="block truncate text-micro font-semibold text-ink group-hover:text-granate">{e.nombre}</span>
                        <span className={cn("block truncate text-micro", e.amenazada ? "font-semibold text-[rgb(var(--nat-fuego))]" : "text-mute")}>{e.amenazada ? e.estado : `${n(e.n)} ${e.n === 1 ? "registro" : "registros"}`}</span>
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {d.region ? (
            <section className="rounded-2xl border border-line bg-paper p-3.5">
              <h3 className="flex items-center gap-2 font-display text-cuerpo font-bold text-ink">
                <IconoPixel nombre="explorar" tamano={16} className="text-granate" /> Sigue desde aquí
              </h3>
              <div className="mt-2 space-y-2">
                <Puerta
                  icono="lugar"
                  href={`${base}/regiones/${d.region.ubigeo}?desde=satelite`}
                  texto={`Todo sobre ${d.region.nombre}`}
                  detalle={`${n(d.region.alertas)} alertas${d.region.puestoAlertas ? `, ${d.region.puestoAlertas}.ª del país` : ""}; ${n(d.region.areas)} áreas protegidas`}
                />
                {d.distrito ? <Puerta icono="deforestacion" href={`${base}/distritos/${d.distrito.ubigeo}?desde=satelite`} texto={`La ficha de ${d.distrito.nombre}`} detalle={`${n(d.distrito.alertas)} alertas, ${d.distrito.puesto}.º del país`} /> : null}
                <Puerta icono="deforestacion" href={`${base}/deforestacion?departamento=${d.region.ubigeo}&p=distritos&desde=satelite`} texto="Sus distritos con más alertas" />
                {d.focos.n ? <Puerta icono="incendios" href={`${base}/incendios?m=${centro[0].toFixed(3)},${centro[1].toFixed(3)},10&desde=satelite`} texto="Los focos de calor de cerca" detalle={d.focos.ultimo ? `El último, el ${d.focos.ultimo.slice(8, 10)}/${d.focos.ultimo.slice(5, 7)} a las ${d.focos.ultimo.slice(11)}` : undefined} /> : null}
              </div>
            </section>
          ) : null}
        </>
      ) : null}

      <Guia />
    </div>
  );
}
