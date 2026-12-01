"use client";

import { useEffect, useState } from "react";
import { fotosEnVivo, laminasEnVivo, sonidoEnVivo } from "@/lib/naturaleza/inat-en-vivo";
import { Caja } from "../piezas/ui";
import { CantoEspecie } from "./CantoEspecie";
import { GaleriaEspecie, LaminasEspecie, type FotoGaleria, type Lamina } from "./MediosEspecie";

/**
 * La galería, el canto y las láminas de una especie, pedidos desde el navegador (2026-12-01): con unas 2 000 especies
 * pesaban unos 4 MB y no conviene que viajen en el Worker. Los escribe scripts/naturaleza/especies_medios.py en
 * public/naturaleza/especies-medios/NN.json (número de iNaturalist módulo 64). Cada bloque aparece sólo si hay algo.
 */
interface SonidoEspecie {
  url: string;
  a: string | null;
  l: string;
  u: string;
  peru: boolean;
}
interface Medios {
  galeria: FotoGaleria[];
  sonido?: SonidoEspecie;
  ilustraciones?: Lamina[];
}

const memoria = new Map<string, Promise<Record<string, Medios>>>();
function parte(id: number): Promise<Record<string, Medios>> {
  const ruta = `/naturaleza/especies-medios/${String(id % 64).padStart(2, "0")}.json`;
  let p = memoria.get(ruta);
  if (!p) {
    p = fetch(ruta).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))));
    memoria.set(ruta, p);
    p.catch(() => memoria.delete(ruta));
  }
  return p;
}

/**
 * Lo preparado de la especie (los fragmentos de public/) y, si no está preparada, lo mismo pedido en vivo a iNaturalist y a
 * Wikimedia Commons (lib/naturaleza/inat-en-vivo.ts). `animal`: si se busca su canto.
 */
const enVivo = new Map<number, Promise<Medios>>();
function vivo(id: number, cientifico: string, animal: boolean): Promise<Medios> {
  let p = enVivo.get(id);
  if (!p) {
    p = Promise.all([fotosEnVivo(id).catch(() => []), animal ? sonidoEnVivo(id).catch(() => null) : Promise.resolve(null), laminasEnVivo(cientifico).catch(() => [])]).then(([galeria, sonido, ilustraciones]) => ({ galeria, sonido: sonido ?? undefined, ilustraciones }));
    enVivo.set(id, p);
  }
  return p;
}

function useMedios(id: number, cientifico: string, animal: boolean): Medios | null {
  const [m, setM] = useState<Medios | null>(null);
  useEffect(() => {
    let activo = true;
    parte(id)
      .catch(() => ({}) as Record<string, Medios>)
      .then((d) => d[String(id)] ?? vivo(id, cientifico, animal))
      .then((x) => activo && setM(x))
      .catch(() => undefined);
    return () => {
      activo = false;
    };
  }, [id, cientifico, animal]);
  return m;
}

type Props = { id: number; nombre: string; cientifico: string; animal: boolean };

export function GaleriaCliente({ id, nombre, cientifico, animal }: Props) {
  const m = useMedios(id, cientifico, animal);
  if (!m?.galeria.length) return null;
  return (
    <Caja icono="flora" titulo="Fotos tomadas en el Perú" meta={`Las ${m.galeria.length} con más votos en iNaturalist, todas con licencia libre. Toca una para verla grande o bajarla.`} cuerpo="p-2 sm:p-3">
      <GaleriaEspecie fotos={m.galeria} nombre={nombre} />
    </Caja>
  );
}

export function CantoCliente({ id, nombre, cientifico, animal }: Props) {
  const m = useMedios(id, cientifico, animal);
  if (!m?.sonido) return null;
  return (
    <div id="escuchala" className="scroll-mt-24">
      <Caja icono="ave" tono="acento" titulo="Escúchala" meta="Su canto o su llamada, grabados por alguien que la encontró.">
        <CantoEspecie url={m.sonido.url} autor={m.sonido.a} licencia={m.sonido.l} enlace={m.sonido.u} enPeru={m.sonido.peru} nombre={nombre} />
      </Caja>
    </div>
  );
}

export function LaminasCliente({ id, nombre, cientifico, animal }: Props) {
  const m = useMedios(id, cientifico, animal);
  const laminas = m?.ilustraciones ?? [];
  if (!laminas.length) return null;
  const antiguas = laminas.every((x) => x.anio != null && x.anio < 1930);
  return (
    <Caja icono="fuentes" tono="oro" titulo={antiguas ? "Cómo la dibujaron hace más de un siglo" : "Cómo la dibujaron"} meta="Láminas de libros de historia natural, de dominio público, en Wikimedia Commons.">
      <LaminasEspecie laminas={laminas} nombre={nombre} />
    </Caja>
  );
}
