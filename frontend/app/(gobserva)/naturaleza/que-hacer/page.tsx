import type { Metadata } from "next";
import Link from "next/link";
import { IconoPixel } from "@/components/naturaleza/IconoPixel";
import type { NombreIconoPixel } from "@/components/naturaleza/iconosPixel";
import { Caja, Tablero, Puntos } from "@/components/naturaleza/app/ui";
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";

export const metadata: Metadata = {
  title: "Qué hacer si ves algo: tala, minería, fuego o contaminación",
  description: "Qué anotar y a qué canal oficial acudir si ves tala, minería ilegal, un incendio forestal, tráfico de fauna o contaminación en el Perú. La seguridad va primero. Este sitio no recibe denuncias.",
  alternates: { canonical: urlCanonica("naturaleza", "/que-hacer") },
};

export const revalidate = 86400;

/** Los canales oficiales, verificados el 28 de noviembre de 2026 (todos respondían). Sólo páginas del Estado. */
const CASOS: { clave: string; icono: NombreIconoPixel; titulo: string; texto: string; canales: { nombre: string; detalle: string; url: string }[] }[] = [
  {
    clave: "contaminacion",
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
    icono: "mineria",
    titulo: "Minería ilegal u otro delito ambiental",
    texto: "Los delitos los investiga el Ministerio Público, con sus fiscalías especializadas en materia ambiental. La denuncia se presenta ante la fiscalía.",
    canales: [{ nombre: "Presentar una denuncia ante el Ministerio Público", detalle: "Pasos y canales, en gob.pe", url: "https://www.gob.pe/11324-presentar-denuncia-ante-el-ministerio-publico" }],
  },
  {
    clave: "areas",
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
export default async function QueHacer() {
  const base = await baseProducto("naturaleza");
  return (
    <Tablero
      icono="alerta"
      titulo="Qué hacer si ves algo"
      bajada="Qué anotar y a quién acudir. Tu seguridad va primero."
      cifras={[
        { valor: CASOS.length, etiqueta: "casos, cada uno con su canal oficial", tono: "acento" },
        { valor: "0", etiqueta: "denuncias recibe este sitio: sólo te lleva al canal del Estado" },
      ]}
      navTitulo="En esta página"
      nav={[
        { href: "#primero", texto: "Primero, tu seguridad", icono: "alerta" },
        { href: "#anotar", texto: "Qué anotar", icono: "normas" },
        { href: "#donde", texto: "A dónde acudir", icono: "quien" },
        { href: rutaEn(base, "/quien-responde"), texto: "Qué hace cada entidad", icono: "explorar" },
      ]}
      pie={<>Los enlaces se comprobaron el 28 de noviembre de 2026 y son todos de páginas del Estado. Si uno ya no funciona, búscalo en gob.pe con el nombre de la entidad.</>}
    >
      <div className="space-y-4">
        <Caja id="primero" icono="alerta" tono="fuego" titulo="Primero, tu seguridad" className="scroll-mt-24">
          <Puntos tono="fuego">
            <li><b>No te acerques</b> No confrontes a nadie. En zonas de minería o tala ilegal puede ser peligroso.</li>
            <li><b>Fotos, sólo si es seguro</b> No las tomes si eso te pone en riesgo o te deja a la vista.</li>
            <li><b>Si es una emergencia</b> Como un incendio que avanza hacia casas: llama primero a los bomberos (116) o a la Policía (105).</li>
            <li><b>Tu identidad, en reserva</b> Puedes pedirlo. El SINADA lo permite.</li>
          </Puntos>
        </Caja>

        <Caja id="anotar" icono="normas" titulo="Qué anotar" meta="Con esto una autoridad puede ubicar el caso. No hace falta tenerlo todo." className="scroll-mt-24">
          <ul className="grid gap-3 sm:grid-cols-2">
            {[
              ["Cuándo", "El día y la hora, o desde cuándo lo ves."],
              ["Dónde", "El distrito, el centro poblado y una referencia: un río, un kilómetro de carretera. Si puedes, las coordenadas del celular."],
              ["Qué", "Lo que viste, sin suponer: máquinas, humo, agua de otro color, camiones con madera."],
              ["Pruebas", "Fotos o videos sólo si es seguro. Mejor de lejos y sin mostrar personas."],
            ].map(([t, d]) => (
              <li key={t} className="rounded-xl border border-line bg-paperSoft p-3.5">
                <p className="font-display text-bloque font-bold text-ink">{t}</p>
                <p className="mt-1 text-meta leading-relaxed text-inkSoft">{d}</p>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-meta leading-relaxed text-inkSoft">
            Para saber el nombre exacto del lugar y qué hay alrededor,{" "}
            <Link href={rutaEn(base, "/")} className="font-semibold text-granate underline-offset-2 hover:underline">
              búscalo en la portada
            </Link>{" "}
            o{" "}
            <Link href={rutaEn(base, "/satelite")} className="font-semibold text-granate underline-offset-2 hover:underline">
              ábrelo en el satélite
            </Link>
            : la pestaña «Aquí» te da el distrito, el área protegida y las coordenadas.
          </p>
        </Caja>

        <Caja id="donde" icono="quien" titulo="A dónde acudir, según el caso" className="scroll-mt-24">
          <ul className="space-y-3">
            {CASOS.map((c) => (
              <li key={c.clave} className="rounded-2xl border border-line bg-paperSoft p-4">
                <p className="flex items-start gap-2.5 font-display text-bloque font-bold leading-tight text-ink">
                  <IconoPixel nombre={c.icono} tamano={18} className="mt-0.5 shrink-0 text-granate" /> {c.titulo}
                </p>
                <p className="mt-1.5 text-meta leading-relaxed text-inkSoft">{c.texto}</p>
                <ul className="mt-2.5 grid gap-2 sm:grid-cols-2">
                  {c.canales.map((x) => (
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
              </li>
            ))}
          </ul>
          <p className="mt-3 text-micro leading-relaxed text-mute">Gobserva no es una entidad del Estado y no recibe denuncias. Lo que este sitio muestra (alertas, focos de calor, manchas) son señales del satélite: sirven para saber dónde mirar, no prueban quién lo hizo.</p>
        </Caja>
      </div>
    </Tablero>
  );
}
