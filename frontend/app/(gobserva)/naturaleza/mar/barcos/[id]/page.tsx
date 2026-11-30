import { AccionesFicha } from "@/components/naturaleza/piezas/AccionesFicha";
import { Insertar } from "@/components/naturaleza/fichas/Insertar";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Migas } from "@/components/patrones/Migas";
import { FormaMapa, LeyendaForma, type PuntoForma } from "@/components/naturaleza/fichas/FormaMapa";
import { IconoPixel } from "@/components/naturaleza/pixel/IconoPixel";
import { PermisoPeru } from "@/components/naturaleza/fichas/PermisoPeru";
import { Capturable } from "@/components/naturaleza/piezas/Capturable";
import { Caja, Chip, CifraCaja, Puntos } from "@/components/naturaleza/piezas/ui";
import { RecordarVista, VolverDesde } from "@/components/naturaleza/piezas/Volver";
import { FuenteDato } from "@/components/naturaleza/marco/comun";
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { numero } from "@/lib/formato";
import { fechaCorta } from "@/lib/naturaleza/datos";
import { enAnillo } from "@/lib/naturaleza/geo";
import { fichasBarcos, mar, nombreBandera } from "@/lib/naturaleza/mar";
import { idPuerto } from "@/lib/naturaleza/puerto-id";

export const revalidate = 86400;

// Los mismos colores que la app del mar usa para cada cosa.
const DENTRO = "rgb(255 70 80)";
const FUERA = "rgb(255 190 70)";
const ENCUENTRO = "rgb(120 200 255)";
const APAGON = "rgb(200 150 255)";
const PUERTO = "rgb(120 235 160)";

const ficha = (id: string) => (/^\d+$/.test(id) ? fichasBarcos.fichas.find((f) => f.id === Number(id)) ?? null : null);
const nombreDe = (f: { nombre: string | null; mmsi: string | null }) => f.nombre ?? (f.mmsi ? `Barco sin nombre (MMSI ${f.mmsi})` : "Barco sin nombre en su señal");

export async function generateMetadata(props: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await props.params;
  const f = ficha(id);
  if (!f) return { title: "Barco de pesca" };
  return {
    title: `${nombreDe(f)}: barco de pesca de ${nombreBandera(f.bandera ?? "SIN")} frente al Perú`,
    description: `Lo que la señal del barco ${nombreDe(f)} dejó ver del ${fechaCorta(fichasBarcos.desde)} al ${fechaCorta(fichasBarcos.hasta)}: ${numero(f.horas_dentro)} horas de pesca dentro de las 200 millas del Perú, sus puertos, sus encuentros con otros barcos y los vacíos de su señal.`,
    alternates: { canonical: urlCanonica("naturaleza", `/mar/barcos/${f.id}`) },
  };
}

/**
 * La página de un barco de pesca (v2): la nave, sus permisos y lo que su señal dejó ver en doce meses, con su año dibujado
 * sobre el mar peruano. Datos de Global Fishing Watch (CC BY-NC). Sólo la nave: nada de su dueño ni de su armador.
 */
export default async function PaginaBarco(props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  const f = ficha(id);
  if (!f) notFound();
  const base = await baseProducto("naturaleza");
  const nombre = nombreDe(f);
  const bandera = nombreBandera(f.bandera ?? "SIN");
  const limite = mar.limite.anillo;
  const adentro = f.pesca.puntos.filter((p) => enAnillo(p[0], p[1], limite));
  const peruano = f.bandera === "PER";
  const horasDe = (x: { horas_dentro: number; horas_franja: number }) => x.horas_dentro + x.horas_franja;
  const deSuBandera = fichasBarcos.fichas.filter((x) => x.bandera === f.bandera).sort((a, b) => horasDe(b) - horasDe(a));
  const puestoBandera = deSuBandera.findIndex((x) => x.id === f.id) + 1;

  const puntos: PuntoForma[] = [
    ...f.pesca.puntos.map((p) => ({ lon: p[0], lat: p[1], color: enAnillo(p[0], p[1], limite) ? DENTRO : FUERA, lado: 5, titulo: `Pesca, ${fechaCorta(p[2])}: ${p[3].toLocaleString("es-PE")} horas` })),
    ...f.apagones.lista.map((a) => ({ lon: a.apaga[0], lat: a.apaga[1], color: APAGON, lado: 8, titulo: `Dejó de transmitir el ${fechaCorta(a.desde.slice(0, 10))}` })),
    ...f.encuentros.lista.map((e) => ({ lon: e.lon, lat: e.lat, color: ENCUENTRO, lado: 8, titulo: `Encuentro, ${fechaCorta(e.dia)}` })),
    ...f.puertos.lista.map((p) => ({ lon: p.lon, lat: p.lat, color: PUERTO, lado: 9, titulo: p.puerto ?? "Puerto" })),
  ];

  // Los puertos, juntos: cuántas veces entró a cada uno y cuánto tiempo pasó.
  const porPuerto = new Map<string, { puerto: string; pais: string | null; visitas: number; horas: number; ultima: string }>();
  for (const p of f.puertos.lista) {
    const k = `${p.puerto ?? "Puerto sin nombre"}|${p.pais ?? ""}`;
    const x = porPuerto.get(k) ?? { puerto: p.puerto ?? "Puerto sin nombre", pais: p.pais, visitas: 0, horas: 0, ultima: p.dia };
    x.visitas += 1;
    x.horas += p.horas;
    if (p.dia > x.ultima) x.ultima = p.dia;
    porPuerto.set(k, x);
  }
  const puertos = [...porPuerto.values()].sort((a, b) => b.visitas - a.visitas);

  const frase = adentro.length
    ? `${nombre} pescó dentro de las 200 millas del Perú: ${numero(f.horas_dentro)} horas de pesca aparente en doce meses${peruano ? ", con bandera peruana" : f.bandera ? `, con bandera de ${bandera}` : ". Su señal no deja identificar su bandera"}.`
    : `${nombre} no tiene pesca registrada dentro de las 200 millas: pescó ${numero(f.horas_franja)} horas en la franja de ${numero(fichasBarcos.franja_millas)} millas de afuera, que son aguas internacionales.`;

  const nave: [string, string][] = [
    ["Bandera", bandera],
    ["Arte de pesca", f.arte ?? "Sin dato"],
    ["MMSI", f.mmsi ?? "Sin dato"],
    ["Número OMI", f.imo ?? "Sin dato"],
    ["Señal de llamada", f.senal ?? "Sin dato"],
    ["Eslora", f.eslora_m ? `${f.eslora_m.toLocaleString("es-PE")} m` : "Sin dato"],
    ["Tonelaje bruto", f.tonelaje_gt ? `${numero(Math.round(f.tonelaje_gt))} GT` : "Sin dato"],
    ["Transmite desde", f.transmite_desde ? fechaCorta(f.transmite_desde) : "Sin dato"],
  ];

  return (
    <div className="container-page pb-14 pt-5 sm:pt-7">
      <Migas items={[{ etiqueta: "Inicio", href: rutaEn(base, "/") }, { etiqueta: "El mar", href: rutaEn(base, "/mar") }, { etiqueta: "Barcos de pesca", href: rutaEn(base, "/mar?ver=entran") }, { etiqueta: nombre }]} />
      <VolverDesde className="mt-3" />
      <RecordarVista />

      <header className="mt-4 overflow-hidden rounded-2xl border border-line bg-paper p-4 sm:p-6">
        <div className="flex flex-wrap gap-1.5">
          <Chip tono="acento">Barco de pesca</Chip>
          <Chip tono="neutro">{bandera}</Chip>
          {f.zonas.includes("dentro") ? <Chip tono={peruano ? "acento" : "fuego"}>Pescó dentro de las 200 millas</Chip> : null}
          {f.zonas.includes("franja") ? <Chip tono="oro">Pescó en la franja de afuera</Chip> : null}
        </div>
        <h1 className="mt-2.5 break-words font-display text-titulo font-bold leading-tight tracking-[-0.025em] text-ink sm:text-portada">{nombre}</h1>
        <p className="mt-2 max-w-[68ch] text-destacado leading-relaxed text-inkSoft">{frase}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href={rutaEn(base, `/mar?ver=entran&barco=${f.id}`)} className="nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl bg-granate px-4 text-meta font-semibold text-paper">
            <IconoPixel nombre="satelite" tamano={14} /> Verlo en el mapa del mar
          </Link>
          <Link href={rutaEn(base, "/datos/mar-barcos-fichas")} className="nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 text-meta font-semibold text-ink hover:bg-paperSoft">
            <IconoPixel nombre="descargar" tamano={13} /> Todos los barcos, en tabla
          </Link>
          <AccionesFicha titulo={nombre} que={`Barco de pesca ${nombre}: pesca aparente, puertos, encuentros y vacíos de señal`} fuente="Global Fishing Watch (CC BY-NC)" url={fichasBarcos.fuente.url} corte={fichasBarcos.hasta} />
        </div>
      </header>

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <CifraCaja icono="lugar" tono={f.horas_dentro ? (peruano ? "acento" : "fuego") : "neutro"} valor={numero(f.horas_dentro)} etiqueta="horas de pesca dentro de las 200 millas" />
        <CifraCaja icono="explorar" tono="oro" valor={numero(f.horas_franja)} etiqueta={`horas de pesca en la franja de ${numero(fichasBarcos.franja_millas)} millas de afuera`} />
        <CifraCaja icono="quien" valor={numero(f.encuentros.total)} etiqueta="encuentros con otro barco en altamar" nota={f.merodeos ? `Y ${numero(f.merodeos)} veces se quedó casi quieto lejos de puerto` : undefined} />
        <CifraCaja icono="alerta" tono={f.apagones.total ? "fuego" : "neutro"} valor={numero(f.apagones.total)} etiqueta="vacíos de más de 12 horas en su señal" />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <Caja icono="satelite" titulo="Su año en el mapa" meta={`Del ${fechaCorta(fichasBarcos.desde)} al ${fechaCorta(fichasBarcos.hasta)}. La línea punteada son las 200 millas del Perú.`}>
          <Capturable nombre={`barco-${f.id}`} titulo={`${nombre}: dónde pescó frente al Perú`} fuente={`Global Fishing Watch, ${fechaCorta(fichasBarcos.desde)} a ${fechaCorta(fichasBarcos.hasta)}. Pesca aparente estimada con la señal AIS.`}>
            <FormaMapa mar lineas={[limite]} puntos={puntos} minimo={18} margen={0.2} descripcion={`Dónde pescó ${nombre}, sus puertos, sus encuentros y los vacíos de su señal`} className="aspect-[3/2] w-full rounded-xl border border-line" />
            <LeyendaForma
              className="mt-2"
              items={[
                { color: DENTRO, texto: `Pesca dentro de las 200 millas (${numero(adentro.length)})` },
                { color: FUERA, texto: `Pesca afuera (${numero(f.pesca.puntos.length - adentro.length)})` },
                { color: PUERTO, texto: "Puertos" },
                { color: ENCUENTRO, texto: "Encuentros" },
                { color: APAGON, texto: "Vacíos de señal" },
              ]}
            />
          </Capturable>
          {f.pesca.total > f.pesca.puntos.length ? <p className="mt-2 text-micro leading-relaxed text-inkSoft">Tuvo {numero(f.pesca.total)} eventos de pesca en el año; el dibujo trae los {numero(f.pesca.puntos.length)} más largos.</p> : null}
        </Caja>

        <div className="min-w-0 space-y-4">
          <Caja icono="fuentes" titulo="La nave" meta="Lo que el barco declara en su señal y en los registros públicos.">
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5">
              {nave.map(([k, v]) => (
                <div key={k} className="min-w-0">
                  <dt className="text-micro text-inkSoft">{k}</dt>
                  <dd className="break-words text-dato font-semibold text-ink">{v}</dd>
                </div>
              ))}
            </dl>
          </Caja>
          <Caja icono="normas" titulo="En registros internacionales" meta="Las autorizaciones de organizaciones regionales de pesca que reúne Global Fishing Watch.">
            {f.permisos.length ? (
              <ul className="space-y-2">
                {f.permisos.map((p) => (
                  <li key={`${p.sigla}-${p.desde}`} className="rounded-xl border border-line bg-paperSoft px-3.5 py-2.5">
                    <p className="text-dato font-semibold text-ink">{p.nombre}</p>
                    <p className="text-micro text-inkSoft">
                      {p.sigla}
                      {p.desde ? `, del ${fechaCorta(p.desde)}` : ""}
                      {p.hasta ? ` al ${fechaCorta(p.hasta)}` : ""}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-meta leading-relaxed text-inkSoft">No aparece en los registros públicos de permisos que reúne Global Fishing Watch. Eso no dice que pesque sin permiso: muchos registros nacionales, como el peruano, no están en esa lista.</p>
            )}
          </Caja>
        </div>
      </div>

      <PermisoPeru className="mt-4" nombre={f.nombre} mmsi={f.mmsi} bandera={f.bandera} diasDentro={adentro.map((p) => p[2])} />

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Caja icono="lugar" titulo="A qué puertos entró" meta={puertos.length ? `${numero(f.puertos.total)} visitas a ${numero(puertos.length)} ${puertos.length === 1 ? "puerto" : "puertos"}.` : undefined}>
          {puertos.length ? (
            <ol className="space-y-1.5">
              {/* recorte: los diez puertos con más visitas; la tabla descargable los trae todos. */}
              {puertos.slice(0, 10).map((p) => (
                <li key={`${p.puerto}${p.pais}`}>
                  <Link href={rutaEn(base, `/mar/puertos/${idPuerto(p.puerto, p.pais)}?desde=mar`)} className="nat-boton flex items-baseline justify-between gap-3 rounded-lg border border-line bg-paperSoft px-3 py-2 hover:border-granate/50">
                  <span className="min-w-0">
                    <span className="block truncate text-dato font-semibold text-ink">{p.puerto}</span>
                    <span className="block text-micro text-inkSoft">
                      {p.pais ? nombreBandera(p.pais) : "País sin dato"}, última vez el {fechaCorta(p.ultima)}
                    </span>
                  </span>
                  <span className="shrink-0 text-right text-micro text-inkSoft">
                    <b className="block text-dato tabular-nums text-ink">{numero(p.visitas)}</b>
                    {p.visitas === 1 ? "visita" : "visitas"}
                  </span>
                  </Link>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-meta leading-relaxed text-inkSoft">Su señal no registra entradas a puerto en el año.</p>
          )}
        </Caja>

        <Caja icono="quien" titulo="Con quién se encontró" meta="Dos barcos juntos y casi quietos en altamar: puede ser un trasbordo de pesca, de combustible o de tripulación.">
          {f.encuentros.lista.length ? (
            <ol className="space-y-1.5">
              {/* recorte: los diez encuentros que trae la ficha; el total va arriba. */}
              {f.encuentros.lista.slice(0, 10).map((e, i) => (
                <li key={i} className="rounded-lg border border-line bg-paperSoft px-3 py-2">
                  <span className="block truncate text-dato font-semibold text-ink">{e.con ?? "Barco sin nombre"}</span>
                  <span className="block text-micro text-inkSoft">
                    {e.bandera_con ? nombreBandera(e.bandera_con) : "Bandera sin dato"}, el {fechaCorta(e.dia)}, {e.horas.toLocaleString("es-PE")} horas juntos
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-meta leading-relaxed text-inkSoft">Su señal no registra encuentros con otros barcos en el año.</p>
          )}
        </Caja>

        <Caja icono="alerta" tono="fuego" titulo="Cuándo dejó de transmitir" meta="Vacíos de más de 12 horas. Un vacío no prueba nada: la señal también se pierde lejos de la costa.">
          {f.apagones.lista.length ? (
            <ol className="space-y-1.5">
              {/* recorte: los diez vacíos que trae la ficha; el total va arriba. */}
              {f.apagones.lista.slice(0, 10).map((a, i) => (
                <li key={i} className="rounded-lg border border-line bg-paperSoft px-3 py-2">
                  <span className="block text-dato font-semibold text-ink">
                    {fechaCorta(a.desde.slice(0, 10))}: {numero(Math.round(a.horas))} horas sin señal
                  </span>
                  <span className="block text-micro text-inkSoft">
                    Reapareció a {numero(Math.round(a.km))} km.{a.intencional ? " El modelo lo marca como posible apagado a propósito." : ""}
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-meta leading-relaxed text-inkSoft">Su señal no tuvo vacíos de más de 12 horas en el año.</p>
          )}
        </Caja>
      </div>

      {deSuBandera.length > 1 ? (
        <Caja className="mt-4" icono="satelite" titulo={`Otros barcos de ${bandera}`} meta={`Es el ${numero(puestoBandera)}.º con más horas de pesca de los ${numero(deSuBandera.length)} de su bandera con ficha.`}>
          <ul className="grid gap-1.5 sm:grid-cols-2 xl:grid-cols-3">
            {/* recorte: los seis de su bandera con más horas, sin contar a este. */}
            {deSuBandera
              .filter((x) => x.id !== f.id)
              .slice(0, 6)
              .map((x) => (
                <li key={x.id}>
                  <Link href={rutaEn(base, `/mar/barcos/${x.id}?desde=mar`)} className="nat-boton flex min-h-12 items-center gap-2 rounded-xl border border-line bg-paperSoft px-3 py-2 hover:border-granate/50">
                    <span className="min-w-0 flex-1 truncate text-dato font-semibold text-ink">{x.nombre ?? "Barco sin nombre"}</span>
                    <span className="shrink-0 font-mono text-micro tabular-nums text-inkSoft">{numero(horasDe(x))} h</span>
                  </Link>
                </li>
              ))}
          </ul>
        </Caja>
      ) : null}

      <Insertar className="mt-4" ruta={`/embeber/barco/${f.id}`} titulo={nombre} />

      <Caja className="mt-4" icono="fuentes" titulo="Cómo leer esta página">
        <Puntos>
          <li>
            <b>Pesca aparente</b> Un modelo la estima por cómo se mueve el barco. No dice qué pescó ni cuánto.
          </li>
          <li>
            <b>Sólo quien transmite</b> Aquí están los barcos que emiten su posición (AIS). Los que no la emiten no aparecen.
          </li>
          <li>
            <b>Afuera es legal</b> Pasadas las 200 millas son aguas internacionales: pescar ahí no es una falta.
          </li>
          <li>
            <b>Sólo la nave</b> Esta página no trae al dueño ni al armador del barco.
          </li>
        </Puntos>
        <FuenteDato className="mt-3" nombre={`${fichasBarcos.fuente.nombre}. Powered by Global Fishing Watch, licencia CC BY-NC`} url={fichasBarcos.fuente.url} fecha={fichasBarcos.consultado} />
      </Caja>
    </div>
  );
}
