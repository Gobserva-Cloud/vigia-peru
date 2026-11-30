import type { Metadata } from "next";
import Link from "next/link";
import { IconoPixel } from "@/components/naturaleza/pixel/IconoPixel";
import type { NombreIconoPixel } from "@/components/naturaleza/pixel/iconosPixel";
import { ArmaDenuncia } from "@/components/naturaleza/fichas/ArmaDenuncia";
import { Tablero } from "@/components/naturaleza/piezas/ui";
import { cn } from "@/lib/utils";
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";

export const metadata: Metadata = {
  title: "Qué hacer si ves algo: tala, minería, fuego o contaminación",
  description: "Qué anotar y a qué canal oficial acudir si ves tala, minería ilegal, un incendio forestal, tráfico de fauna o contaminación en el Perú. La seguridad va primero. Este sitio no recibe denuncias.",
  alternates: { canonical: urlCanonica("naturaleza", "/que-hacer") },
};

export const revalidate = 86400;

/** Los canales oficiales, verificados el 28 de noviembre de 2026 (todos respondían). Sólo páginas del Estado. */
const CASOS: { clave: string; icono: NombreIconoPixel; corto: string; titulo: string; texto: string; contar: string[]; canales: { nombre: string; detalle: string; url: string }[] }[] = [
  {
    clave: "contaminacion",
    corto: "Contaminación",
    contar: ["Qué instalación o empresa, si se ve su nombre", "De dónde sale: un tubo, una poza, una chimenea", "Color, olor o espuma del agua o del aire"],
    icono: "alerta",
    titulo: "Contaminación: un derrame, un relave, humo o desagües de una empresa",
    texto: "Le toca al OEFA, que fiscaliza a las empresas. Su servicio de denuncias se llama SINADA y se puede usar sin dar tu nombre.",
    canales: [
      { nombre: "SINADA, del OEFA", detalle: "Cómo funciona y qué pide", url: "https://www.gob.pe/913-servicio-de-informacion-nacional-y-denuncias-ambientales-sinada" },
      { nombre: "Formulario de denuncia del SINADA", detalle: "Para presentarla en línea", url: "https://sistemas.oefa.gob.pe/nsinada-denuncia/" },
    ],
  },
  {
    clave: "tala",
    corto: "Tala o fauna",
    contar: ["Cuántos árboles o qué superficie, a ojo", "Cuántos camiones y hacia dónde van", "Qué animales y en qué condiciones"],
    icono: "deforestacion",
    titulo: "Tala, desbosque o tráfico de animales silvestres",
    texto: "Le toca al SERFOR, la autoridad forestal y de fauna. Tiene un formulario y un número de WhatsApp para alertas.",
    canales: [
      { nombre: "Denunciar ante el SERFOR", detalle: "Delitos e infracciones forestales o de fauna", url: "https://www.gob.pe/10305-denunciar-un-delito-o-infraccion-en-materia-forestal-o-de-fauna-silvestre" },
      { nombre: "Alerta SERFOR", detalle: "Formulario en línea", url: "https://appweb.serfor.gob.pe/alertaserfor/" },
      { nombre: "WhatsApp Alerta SERFOR", detalle: "El número está en esta página oficial", url: "https://www.gob.pe/87537-whatsapp-alerta-serfor" },
    ],
  },
  {
    clave: "mineria",
    corto: "Minería ilegal",
    contar: ["Dragas, balsas, motobombas o maquinaria", "Qué río o quebrada está afectado", "Desde cuándo se ve la actividad"],
    icono: "mineria",
    titulo: "Minería ilegal u otro delito ambiental",
    texto: "Los delitos los investiga el Ministerio Público, con sus fiscalías especializadas en materia ambiental. La denuncia se presenta ante la fiscalía.",
    canales: [{ nombre: "Presentar una denuncia ante el Ministerio Público", detalle: "Pasos y canales, en gob.pe", url: "https://www.gob.pe/11324-presentar-denuncia-ante-el-ministerio-publico" }],
  },
  {
    clave: "areas",
    corto: "Área protegida",
    contar: ["El nombre del área (búscalo en el mapa)", "Por dónde se entra y qué se ve adentro", "Si hay guardaparques cerca"],
    icono: "areas",
    titulo: "Algo dentro de un área protegida",
    texto: "Las áreas nacionales las administra el SERNANP, con sus guardaparques. No encontramos un canal de denuncias propio del SERNANP: acude a su sede más cercana o usa el SINADA del OEFA.",
    canales: [
      { nombre: "SERNANP", detalle: "Sus sedes y contactos", url: "https://www.gob.pe/sernanp" },
      { nombre: "SINADA, del OEFA", detalle: "También recibe estos casos", url: "https://www.gob.pe/913-servicio-de-informacion-nacional-y-denuncias-ambientales-sinada" },
    ],
  },
];

/**
 * «Qué hacer si ves algo» (v2, Fase 4): una guía para quien vive cerca. Qué anotar sin ponerse en riesgo y a qué canal
 * oficial acudir según el caso. El sitio no recibe denuncias ni datos personales: sólo enlaza a las páginas del Estado.
 */
export default async function QueHacer(props: { searchParams?: Promise<{ caso?: string }> }) {
  const searchParams = await props.searchParams;
  const base = await baseProducto("naturaleza");
  const caso = CASOS.find((c) => c.clave === searchParams?.caso) ?? CASOS[0];
  const paso = (n: number) => <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-granate font-display text-bloque font-bold text-paper">{n}</span>;
  return (
    <Tablero
      ruta="/que-hacer"
      base={base}
      icono="alerta"
      titulo="Qué hacer si ves algo"
      bajada="Tres pasos: ponte a salvo, anota lo que viste y llévalo al canal del Estado que corresponde."
      cifras={[
        { valor: CASOS.length, etiqueta: "casos, cada uno con su canal oficial", tono: "acento" },
        { valor: "0", etiqueta: "denuncias recibe este sitio: sólo te lleva al canal del Estado" },
      ]}
      navTitulo="Los pasos"
      nav={[
        { href: "#primero", texto: "1. Ponte a salvo", icono: "alerta" },
        { href: "#anotar", texto: "2. Arma tu denuncia", icono: "normas" },
        { href: "#donde", texto: "3. Llévala al canal", icono: "quien" },
        { href: rutaEn(base, "/quien-responde"), texto: "Qué hace cada entidad", icono: "explorar" },
      ]}
      pie={<>Los enlaces se comprobaron el 28 de noviembre de 2026 y son todos de páginas del Estado. Si uno ya no funciona, búscalo en gob.pe con el nombre de la entidad.</>}
    >
      <div className="space-y-4">
        {/* La emergencia, primero y a un toque. */}
        <div className="grid gap-3 rounded-2xl border border-[rgb(var(--nat-fuego)/0.5)] bg-[rgb(var(--nat-fuego)/0.08)] p-3.5 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center">
          <p className="flex items-start gap-2.5 text-meta leading-snug text-ink">
            <IconoPixel nombre="incendios" tamano={18} className="mt-0.5 shrink-0 text-[rgb(var(--nat-fuego))]" />
            <span>
              <b className="font-semibold">¿Es una emergencia?</b> Un incendio que avanza hacia casas o alguien en peligro: llama antes de hacer cualquier otra cosa.
            </span>
          </p>
          <a href="tel:116" className="nat-boton flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[rgb(var(--nat-fuego))] px-4 text-meta font-bold text-white">
            Bomberos <span className="font-mono text-bloque">116</span>
          </a>
          <a href="tel:105" className="nat-boton flex min-h-12 items-center justify-center gap-2 rounded-xl border border-ink/20 bg-paper px-4 text-meta font-bold text-ink">
            Policía <span className="font-mono text-bloque">105</span>
          </a>
        </div>

        {/* Paso 1: la seguridad, en cuatro tarjetas en fila. */}
        <section id="primero" aria-labelledby="titulo-primero" className="scroll-mt-24 rounded-2xl border border-line bg-paper p-4">
          <header className="flex items-center gap-3">
            {paso(1)}
            <div>
              <h2 id="titulo-primero" className="font-display text-bloque font-bold leading-tight text-ink">
                Ponte a salvo
              </h2>
              <p className="text-micro text-inkSoft">Nada de lo que veas vale más que tu seguridad.</p>
            </div>
          </header>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            {(
              [
                ["alerta", "No te acerques", "No confrontes a nadie. En zonas de minería o tala ilegal puede ser peligroso."],
                ["satelite", "Fotos, sólo si es seguro", "No las tomes si eso te pone en riesgo o te deja a la vista."],
                ["quien", "Tu nombre, en reserva", "Puedes pedirlo al denunciar: el SINADA del OEFA lo permite."],
                ["explorar", "Mira desde el mapa", "El satélite de este sitio te deja ver el lugar sin ir."],
              ] as const
            ).map(([icono, titulo, texto]) => (
              <li key={titulo} className="flex gap-2.5 rounded-xl border border-line bg-paperSoft p-3">
                <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[rgb(var(--nat-fuego)/0.12)] text-[rgb(var(--nat-fuego))]">
                  <IconoPixel nombre={icono} tamano={15} />
                </span>
                <span className="min-w-0">
                  <span className="block text-dato font-semibold leading-tight text-ink">{titulo}</span>
                  <span className="mt-0.5 block text-micro leading-snug text-inkSoft">{texto}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>

        {/* Paso 2: el armador del texto. */}
        <section id="anotar" aria-labelledby="titulo-anotar" className="scroll-mt-24 rounded-2xl border border-line bg-paper p-4">
          <header className="flex items-center gap-3">
            {paso(2)}
            <div>
              <h2 id="titulo-anotar" className="font-display text-bloque font-bold leading-tight text-ink">
                Arma tu denuncia
              </h2>
              <p className="text-micro text-inkSoft">Con esto una autoridad puede ubicar el caso. No hace falta tenerlo todo, y nada se envía desde aquí.</p>
            </div>
          </header>
          <div className="mt-3">
            <ArmaDenuncia base={base} />
          </div>
        </section>

        {/* Paso 3: el caso a la izquierda, su canal a la derecha. */}
        <section id="donde" aria-labelledby="titulo-donde" className="scroll-mt-24 rounded-2xl border border-line bg-paper p-4">
          <header className="flex items-center gap-3">
            {paso(3)}
            <div>
              <h2 id="titulo-donde" className="font-display text-bloque font-bold leading-tight text-ink">
                Llévala al canal que corresponde
              </h2>
              <p className="text-micro text-inkSoft">Elige qué viste: cada caso tiene su entidad.</p>
            </div>
          </header>
          <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]">
            <nav aria-label="Qué viste" className="grid grid-cols-2 gap-2 lg:grid-cols-1">
              {CASOS.map((c) => {
                const activo = c.clave === caso.clave;
                return (
                  <Link key={c.clave} href={rutaEn(base, `/que-hacer?caso=${c.clave}#donde`)} scroll={false} aria-current={activo ? "true" : undefined} className={cn("nat-boton gs-mira flex min-h-16 items-center gap-2.5 rounded-xl border p-3", activo ? "border-granate bg-granate text-paper" : "border-line bg-paperSoft text-ink hover:border-granate/60")}>
                    <span aria-hidden className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-lg", activo ? "bg-paper/15" : "bg-granate-50 text-granate")}>
                      <IconoPixel nombre={c.icono} tamano={18} />
                    </span>
                    <span className="min-w-0 text-dato font-semibold leading-tight">{c.corto}</span>
                  </Link>
                );
              })}
            </nav>
            <div key={caso.clave} className="nat-entra min-w-0 rounded-2xl border border-granate/40 bg-granate-50 p-4" aria-live="polite">
              <p className="font-display text-bloque font-bold leading-tight text-ink">{caso.titulo}</p>
              <p className="mt-1.5 max-w-[70ch] text-meta leading-relaxed text-inkSoft">{caso.texto}</p>
              <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                {caso.canales.map((x) => (
                  <li key={x.url + x.nombre}>
                    <a href={x.url} target="_blank" rel="noopener noreferrer" className="nat-boton group flex min-h-14 items-center gap-3 rounded-xl border border-line bg-paper px-3.5 py-2.5 hover:border-granate/50">
                      <span className="min-w-0 flex-1">
                        <span className="block text-dato font-semibold text-ink">{x.nombre}</span>
                        <span className="block text-micro text-inkSoft">{x.detalle}</span>
                      </span>
                      <IconoPixel nombre="flecha" tamano={12} className="shrink-0 text-granate transition-transform group-hover:translate-x-1" />
                    </a>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-dato font-semibold text-ink">Qué conviene contar en este caso</p>
              <ul className="mt-1.5 grid gap-1.5 sm:grid-cols-3">
                {caso.contar.map((x) => (
                  <li key={x} className="rounded-lg border border-line bg-paper px-3 py-2 text-micro leading-snug text-inkSoft">
                    {x}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <p className="mt-3 text-micro leading-relaxed text-mute">Gobserva no es una entidad del Estado y no recibe denuncias. Lo que este sitio muestra (alertas, focos de calor, manchas) son señales del satélite: sirven para saber dónde mirar, no prueban quién lo hizo.</p>
        </section>
      </div>
    </Tablero>
  );
}
