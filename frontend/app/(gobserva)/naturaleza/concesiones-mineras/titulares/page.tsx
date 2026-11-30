import type { Metadata } from "next";
import { Migas } from "@/components/patrones/Migas";
import { DetalleFamilia, DetalleTitular } from "@/components/naturaleza/fichas/DetalleTitular";
import { IconoPixel } from "@/components/naturaleza/pixel/IconoPixel";
import { Elegir } from "@/components/naturaleza/piezas/Elegir";
import { Caja, Tablero } from "@/components/naturaleza/piezas/ui";
import { Paginacion } from "@/components/gobserva/ui/Paginacion";
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { numero } from "@/lib/formato";
import { fechaCorta } from "@/lib/naturaleza/datos";
import { hectareas } from "@/lib/naturaleza/formato";
import { DEPARTAMENTOS } from "@/lib/naturaleza/regiones";
import titularesJson from "@/data/naturaleza/mineria_titulares.json";
import { frasePolitica, type Familia, type Titular } from "@/lib/naturaleza/titulares";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Quién pide las concesiones mineras",
  description: "Las empresas y personas con más concesiones mineras en el catastro del INGEMMET, y las familias que las piden juntas. Las personas naturales van con un apellido tapado, como en Vigía.",
  alternates: { canonical: urlCanonica("naturaleza", "/concesiones-mineras/titulares") },
};

export const revalidate = 86400;
const TAMANO = 10;

const datos = titularesJson as unknown as {
  consultado: string;
  nota: string;
  fuente: { nombre: string; url: string };
  totales: { titulares: number; empresas: number; personas: number; familias: number; personas_en_familias: number };
  empresas: Titular[];
  personas: Titular[];
  familias: Familia[];
  sancionadas: Titular[];
  en_politica: Titular[];
  en_politica_total: number;
};
type Vista = "empresas" | "personas" | "familias" | "sancionadas" | "politica";

/**
 * Quién pide las concesiones mineras (Gobserva Naturaleza, 2026-11-30; el usuario: «persona natural sí mostramos, pero
 * borremos un apellido, como en Vigía; la idea es capturar cuántas concesiones pide, si hay clanes familiares»). Tres
 * listas (empresas, personas, familias), de diez en diez; al elegir uno se ve entero al lado (sus concesiones y cuándo las
 * pidió, o los miembros de la familia). Con ?t= o ?f= se abre directo un titular o una familia, aunque no esté en la lista.
 */
export default async function TitularesMineros(props: { searchParams?: Promise<{ ver?: string; pagina?: string; t?: string; f?: string }> }) {
  const sp = await props.searchParams;
  const base = await baseProducto("naturaleza");
  const ruta = rutaEn(base, "/concesiones-mineras/titulares");
  const pedidoT = Number(sp?.t) || null;
  const pedidoF = Number(sp?.f) || null;
  const ver: Vista = sp?.ver === "personas" || sp?.ver === "familias" || sp?.ver === "sancionadas" || sp?.ver === "politica" ? sp.ver : pedidoF ? "familias" : pedidoT && datos.personas.some((x) => x.id === pedidoT) ? "personas" : "empresas";
  const lista: (Titular | Familia)[] = ver === "familias" ? datos.familias : ver === "personas" ? datos.personas : ver === "sancionadas" ? datos.sancionadas : ver === "politica" ? datos.en_politica : datos.empresas;
  const paginas = Math.max(1, Math.ceil(lista.length / TAMANO));
  const pag = Math.min(Math.max(1, Number(sp?.pagina) || 1), paginas);
  const visibles = lista.slice((pag - 1) * TAMANO, pag * TAMANO);
  const pedido = ver === "familias" ? pedidoF : pedidoT;
  const enPagina = pedido != null && visibles.some((x) => x.id === pedido);
  const max = Math.max(1, ...lista.map((x) => x.n));
  const url = (q: Record<string, string | undefined>) => {
    const s = new URLSearchParams(Object.entries(q).filter((x): x is [string, string] => !!x[1]));
    return s.size ? `${ruta}?${s}` : ruta;
  };
  const tot = datos.totales;

  return (
    <Tablero
      icono="quien"
      titulo="Quién pide las concesiones"
      bajada="Las empresas y personas con más concesiones mineras, y las familias que las piden juntas."
      cifras={[
        { valor: numero(tot.titulares), etiqueta: "titulares en el catastro", tono: "acento" },
        { valor: numero(tot.empresas), etiqueta: "son empresas o entidades" },
        { valor: numero(tot.personas), etiqueta: "son personas naturales" },
        { valor: numero(tot.familias), etiqueta: `familias: ${numero(tot.personas_en_familias)} personas con los dos apellidos iguales`, tono: "oro" },
      ]}
      navTitulo="Ver"
      nav={[
        { href: url({}), texto: "Empresas", icono: "mineria", cuenta: numero(datos.empresas.length), activa: ver === "empresas" },
        { href: url({ ver: "personas" }), texto: "Personas", icono: "quien", cuenta: numero(datos.personas.length), activa: ver === "personas" },
        { href: url({ ver: "familias" }), texto: "Familias", icono: "lugar", cuenta: numero(datos.familias.length), activa: ver === "familias" },
        { href: url({ ver: "sancionadas" }), texto: "Sancionadas", icono: "alerta", cuenta: numero(datos.sancionadas.length), activa: ver === "sancionadas" },
        { href: url({ ver: "politica" }), texto: "En la política", icono: "normas", cuenta: numero(datos.en_politica_total), activa: ver === "politica" },
      ]}
      lateral={
        <div className="space-y-2 rounded-xl border border-line p-3 text-micro leading-relaxed text-inkSoft">
          <p className="flex items-center gap-2 text-meta font-semibold text-ink">
            <IconoPixel nombre="alerta" tamano={13} className="text-granate" /> Cómo se lee
          </p>
          <p>Una empresa va con su nombre. Una persona natural, con el apellido paterno, el materno tapado («•••») y sus nombres, como en Vigía.</p>
          <p>Una familia son dos a nueve personas con los mismos dos apellidos: casi siempre hermanos, a veces coincidencia. Se agrupan por los dos apellidos, pero sólo se muestra el paterno.</p>
          <p>Tener concesiones es legal: es un derecho a explorar o explotar, no una mina en operación.</p>
        </div>
      }
      pie={
        <>
          Catastro del INGEMMET, consultado el {fechaCorta(datos.consultado)}. Las listas muestran los 100 con más concesiones de cada tipo.
        </>
      }
    >
      <Migas items={[{ etiqueta: "Inicio", href: rutaEn(base, "/") }, { etiqueta: "Concesiones mineras", href: rutaEn(base, "/concesiones-mineras") }, { etiqueta: "Quién las pide" }]} />
      <div className="mt-4 space-y-4">
        {pedido != null && !enPagina ? (
          <Caja icono="explorar" titulo={ver === "familias" ? "La familia que abriste" : "El titular que abriste"} className="scroll-mt-24">
            {ver === "familias" ? <DetalleFamilia id={pedido} base={base} /> : <DetalleTitular id={pedido} base={base} departamentos={DEPARTAMENTOS} />}
          </Caja>
        ) : null}

        <div>
          <h2 className="font-display text-titulo font-bold leading-tight tracking-[-0.02em] text-ink">
            {ver === "familias" ? "Las familias con más concesiones" : ver === "personas" ? "Las personas con más concesiones" : ver === "sancionadas" ? "Las empresas titulares que también fueron sancionadas" : ver === "politica" ? "Titulares que aportaron a la política o fueron candidatos" : "Las empresas y entidades con más concesiones"}
          </h2>
          <p className="mt-1 max-w-[70ch] text-meta leading-relaxed text-inkSoft">
            {ver === "familias" ? "Personas con los mismos dos apellidos, sumadas." : ver === "personas" ? "Personas naturales, con el apellido materno tapado." : ver === "sancionadas" ? "Tienen concesiones mineras y figuran en las sanciones del OEFA, el OSINFOR o el SERFOR con el mismo nombre." : ver === "politica" ? "Personas con concesiones mineras que figuran en la ONPE como aportantes a un partido o como candidatas, cruzadas por su nombre completo. Aportar y postular son legales." : "Personas jurídicas: empresas, cooperativas y entidades del Estado."} De diez en diez; elige una para verla entera.
          </p>
        </div>

        <Elegir
          key={`${ver}-${pag}`}
          param={ver === "familias" ? "f" : "t"}
          inicial={enPagina ? String(pedido) : undefined}
          nombre="La lista"
          pasos
          claseRaiz="grid gap-4 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.3fr)]"
          claseLista="grid content-start gap-1.5"
          claseDetalle="xl:sticky xl:top-24 xl:self-start"
          opciones={visibles.map((x, i) => {
            const fam = ver === "familias";
            const nombre = fam ? `Familia ${(x as Familia).rotulo}` : (x as Titular).nombre;
            return {
              clave: String(x.id),
              etiqueta: nombre,
              boton: (
                <span className="block px-3 py-2.5">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="min-w-0 truncate text-meta font-semibold text-ink">
                      <span className="mr-1.5 font-mono text-micro text-inkSoft">{(pag - 1) * TAMANO + i + 1}</span>
                      {nombre}
                    </span>
                    <span className="shrink-0 font-mono text-micro font-bold tabular-nums text-ink">{numero(x.n)}</span>
                  </span>
                  <span className="mt-0.5 block truncate text-micro text-inkSoft">
                    {fam
                      ? `${(x as Familia).personas} personas, ${hectareas(x.ha)} vigentes`
                      : ver === "politica" && (x as Titular).politica
                        ? frasePolitica((x as Titular).politica!)
                        : ver === "sancionadas" && (x as Titular).sancion
                        ? `${numero((x as Titular).sancion!.oefa + (x as Titular).sancion!.osinfor + (x as Titular).sancion!.serfor)} sanciones, ${numero((x as Titular).tituladas)} tituladas, ${hectareas(x.ha)}`
                        : `${numero((x as Titular).tituladas)} tituladas, ${numero((x as Titular).en_tramite)} en trámite, ${hectareas(x.ha)}`}
                  </span>
                  <span aria-hidden className="mt-1.5 block h-1.5 overflow-hidden rounded-sm bg-paperDeep">
                    <span className={cn("block h-full rounded-sm", fam ? "bg-granate" : "bg-[rgb(var(--nat-oro))]")} style={{ width: `${(x.n / max) * 100}%` }} />
                  </span>
                </span>
              ),
              detalle: fam ? <DetalleFamilia id={x.id} base={base} /> : <DetalleTitular id={x.id} base={base} departamentos={DEPARTAMENTOS} />,
            };
          })}
        />
        <div className="rounded-2xl border border-line bg-paper px-4 py-2">
          <Paginacion pagina={pag} paginas={paginas} total={lista.length} tamano={TAMANO} nombre={ver === "familias" ? "familias" : "titulares"} href={(p) => url({ ver: ver === "empresas" ? undefined : ver, pagina: p > 1 ? String(p) : undefined })} />
        </div>
        <p className="text-micro leading-relaxed text-mute">{datos.nota}</p>
      </div>
    </Tablero>
  );
}
