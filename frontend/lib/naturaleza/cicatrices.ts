/**
 * La minería que ve el satélite en un lugar (Gobserva Naturaleza, 2026-11-30): lee las teselas de cicatrices de Amazon
 * Mining Watch del sitio (public/naturaleza/mineria, scripts/naturaleza/mineria_teselas.py) a zoom 13 (unos 19 m por
 * píxel) y devuelve, dentro de una ventana, cada píxel con minería y el año en que el satélite la vio por primera vez; y,
 * dentro de un límite (una concesión), las hectáreas nuevas de cada año. Sólo navegador.
 *
 * Cada píxel de la tesela: rojo = año − 2000, verde = 255 si hay minería, azul = qué parte del píxel es minería (0 a 255).
 */

const Z = 13;
const N = 256 * 2 ** Z;
let indice: Promise<Record<string, Set<string>>> | null = null;

function leerIndice() {
  indice ??= fetch("/naturaleza/mineria/indice.json")
    .then((r) => (r.ok ? r.json() : {}))
    .then((j: Record<string, string[]>) => Object.fromEntries(Object.entries(j).map(([z, l]) => [z, new Set(l)])))
    .catch(() => ({}));
  return indice;
}

const px = (lon: number) => ((lon + 180) / 360) * N;
const py = (lat: number) => {
  const r = (lat * Math.PI) / 180;
  return ((1 - Math.asinh(Math.tan(r)) / Math.PI) / 2) * N;
};

/** Si un punto (en píxeles de zoom 13) cae dentro de los anillos (par-impar: los huecos quedan fuera). */
function dentro(x: number, y: number, anillos: [number, number][][]): boolean {
  let en = false;
  for (const a of anillos)
    for (let i = 0, j = a.length - 1; i < a.length; j = i++) {
      const [xi, yi] = a[i];
      const [xj, yj] = a[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) en = !en;
    }
  return en;
}

function imagen(url: string): Promise<ImageData | null> {
  return new Promise((bien) => {
    const i = new Image();
    i.onload = () => {
      const c = document.createElement("canvas");
      c.width = 256;
      c.height = 256;
      const g = c.getContext("2d", { willReadFrequently: true });
      if (!g) return bien(null);
      g.drawImage(i, 0, 0);
      bien(g.getImageData(0, 0, 256, 256));
    };
    i.onerror = () => bien(null);
    i.src = url;
  });
}

export interface Cicatrices {
  /** Cada píxel con minería en la ventana: su posición dentro de ella (en píxeles de zoom 13), su año y qué parte es minería. */
  pixeles: { x: number; y: number; anio: number; parte: number; adentro: boolean }[];
  /** Hectáreas nuevas de minería dentro del límite, por el año en que el satélite las vio. */
  porAnio: Record<number, number>;
  total: number;
  primera: number | null;
  /** Si la zona tiene teselas (Amazon Mining Watch sólo cubre la Amazonía). */
  cubierta: boolean;
}

/**
 * La minería dentro de una ventana (en píxeles de zoom 12, como la de EvolucionConcesion) y de un límite en [lon, lat].
 */
export async function cicatricesEn(anillosLonLat: [number, number][][], ventana: { x0: number; y0: number; ancho: number; alto: number }): Promise<Cicatrices> {
  const ix = await leerIndice();
  const existe = ix[String(Z)] ?? new Set<string>();
  const anillos = anillosLonLat.map((r) => r.map(([lo, la]) => [px(lo), py(la)] as [number, number]));
  const x0 = ventana.x0 * 2;
  const y0 = ventana.y0 * 2;
  const x1 = x0 + ventana.ancho * 2;
  const y1 = y0 + ventana.alto * 2;
  const lat = anillosLonLat[0]?.[0]?.[1] ?? -10;
  // Lo que mide un píxel de zoom 13 a esta latitud, en hectáreas.
  const lado = (40075016.686 * Math.cos((lat * Math.PI) / 180)) / N;
  const haPixel = (lado * lado) / 10_000;

  const teselas: [number, number][] = [];
  for (let ty = Math.floor(y0 / 256); ty <= Math.floor(y1 / 256); ty++) for (let tx = Math.floor(x0 / 256); tx <= Math.floor(x1 / 256); tx++) if (existe.has(`${tx}/${ty}`)) teselas.push([tx, ty]);

  const salida: Cicatrices = { pixeles: [], porAnio: {}, total: 0, primera: null, cubierta: teselas.length > 0 };
  const datos = await Promise.all(teselas.map(([tx, ty]) => imagen(`/naturaleza/mineria/${Z}/${tx}/${ty}.png`).then((d) => ({ tx, ty, d }))));
  for (const { tx, ty, d } of datos) {
    if (!d) continue;
    for (let j = 0; j < 256; j++) {
      const gy = ty * 256 + j;
      if (gy < y0 || gy >= y1) continue;
      for (let i = 0; i < 256; i++) {
        const gx = tx * 256 + i;
        if (gx < x0 || gx >= x1) continue;
        const k = (j * 256 + i) * 4;
        if (d.data[k + 1] !== 255) continue;
        const anio = 2000 + d.data[k];
        const parte = d.data[k + 2] / 255;
        const adentro = dentro(gx + 0.5, gy + 0.5, anillos);
        salida.pixeles.push({ x: gx - x0, y: gy - y0, anio, parte, adentro });
        if (adentro) {
          const ha = parte * haPixel;
          salida.porAnio[anio] = (salida.porAnio[anio] ?? 0) + ha;
          salida.total += ha;
          if (salida.primera == null || anio < salida.primera) salida.primera = anio;
        }
      }
    }
  }
  return salida;
}
