import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

/**
 * La guardia de los datos de Gobserva Naturaleza (data/naturaleza/*.json): corre en cada despliegue. Los datos vienen de
 * fuentes ajenas (SERNANP, NASA, iNaturalist, Wikimedia, el Congreso) y se muestran tal cual, así que aquí se comprueba
 * que no traigan nada que rompa la privacidad ni la página.
 */
const DIR = join(import.meta.dirname, "..", "..", "data", "naturaleza");
const archivos = readdirSync(DIR).filter((f) => f.endsWith(".json"));
const leer = (f: string) => JSON.parse(readFileSync(join(DIR, f), "utf8"));

/** Recorre un JSON: llama a `ver` con cada cadena y la clave bajo la que está. */
function recorrer(x: unknown, ver: (clave: string, valor: string, ruta: string) => void, clave = "", ruta = ""): void {
  if (typeof x === "string") ver(clave, x, ruta);
  else if (Array.isArray(x)) x.forEach((v, i) => recorrer(v, ver, clave, `${ruta}[${i}]`));
  else if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) recorrer(v, ver, k, `${ruta}.${k}`);
}

test("hay datos que revisar", () => {
  assert.ok(archivos.length >= 15, `sólo ${archivos.length} archivos en data/naturaleza`);
});

test("ningún enlace de los datos es otra cosa que http(s)", () => {
  const CLAVES_URL = /^(url|pagina|foto|medio|grande|json|csv|url_ley|texto_oficial)$/;
  for (const f of archivos) {
    recorrer(leer(f), (clave, valor, ruta) => {
      if (CLAVES_URL.test(clave) && valor) assert.match(valor, /^https?:\/\//, `${f}${ruta}: «${valor.slice(0, 60)}» no es un enlace http(s)`);
    });
  }
});

test("ningún texto de los datos trae etiquetas o guiones de página", () => {
  for (const f of archivos) {
    recorrer(leer(f), (clave, valor, ruta) => {
      // Las capas del mapa en cuadros van en base64 (sólo letras, cifras, + / =): no son texto.
      if (/^(capa|celdas|bosque|departamento)$/.test(clave) && valor.length > 500) return;
      assert.doesNotMatch(valor, /<\s*(script|iframe|img|svg|object|embed|a)\b|javascript:|on(error|load|click)\s*=/i, `${f}${ruta}: «${valor.slice(0, 80)}»`);
    });
  }
});

test("privacidad: ningún RUC de persona natural ni documento de identidad", () => {
  for (const f of archivos) {
    recorrer(leer(f), (clave, valor, ruta) => {
      if (/^ruc$/i.test(clave)) assert.doesNotMatch(valor, /^10\d{9}$/, `${f}${ruta}: RUC 10`);
      assert.doesNotMatch(clave, /^(dni|documento|doc_identidad)$/i, `${f}${ruta}: campo de documento de identidad`);
    });
  }
});

test("las votaciones cuadran con su resultado", () => {
  const v = leer("votaciones.json") as { leyes: { ley: string; votaciones: { id: string; resultado: Record<"si" | "no" | "abstencion", number>; votos?: { voto: string }[] }[] }[] };
  for (const l of v.leyes) {
    for (const x of l.votaciones) {
      if (!x.votos?.length) continue;
      for (const k of ["si", "no", "abstencion"] as const) {
        assert.equal(x.votos.filter((y) => y.voto === k).length, x.resultado[k], `${x.id}: ${k}`);
      }
    }
  }
});

test("las áreas protegidas tienen caja, centro y código únicos", () => {
  const a = leer("anp.json") as { areas: { codigo: string; nombre: string; centro: number[]; bbox: number[]; hectareas: number }[] };
  assert.equal(new Set(a.areas.map((x) => x.codigo)).size, a.areas.length, "códigos repetidos");
  for (const x of a.areas) {
    assert.ok(x.bbox.length === 4 && x.bbox[0] < x.bbox[2] && x.bbox[1] < x.bbox[3], `${x.codigo}: caja`);
    assert.ok(x.centro[0] > -90 && x.centro[0] < -60 && x.centro[1] > -25 && x.centro[1] < 5, `${x.codigo}: centro fuera del Perú`);
    assert.ok(x.hectareas > 0, `${x.codigo}: hectáreas`);
  }
});

test("los avistamientos de especies no traen personas y caen en el Perú", () => {
  const l = leer("especies_lugares.json") as { especies: Record<string, { celdas: number[][]; meses: number[]; departamentos: [string, number][] }> };
  const ids = Object.keys(l.especies);
  assert.ok(ids.length >= 100, `sólo ${ids.length} especies con lugares`);
  for (const id of ids) {
    const e = l.especies[id];
    assert.deepEqual(Object.keys(e).sort(), ["areas", "celdas", "departamentos", "difusas", "leidas", "meses", "total"], `${id}: campos de más (¿datos de quien observó?)`);
    assert.equal(e.meses.length, 12, `${id}: meses`);
    for (const [lon, lat] of e.celdas) assert.ok(lon > -92 && lon < -68 && lat > -19.5 && lat < 0.5, `${id}: celda fuera del Perú (${lon}, ${lat})`);
    for (const [u] of e.departamentos) assert.match(u, /^(0[1-9]|1\d|2[0-5])$/, `${id}: ubigeo ${u}`);
  }
});

test("la tabla de hectáreas perdidas cuadra con sus años y sus sumas", () => {
  const p = leer("perdida_ha.json") as { anios: number[]; pais: { ha: number[]; total: number }; departamentos: { ubigeo: string; ha: number[]; total: number; bosque_2024: number }[] };
  assert.ok(p.anios.length >= 24 && p.anios[0] === 2001, "años");
  assert.ok(p.departamentos.length >= 10, `sólo ${p.departamentos.length} departamentos`);
  for (const d of p.departamentos) {
    assert.match(d.ubigeo, /^(0[1-9]|1\d|2[0-5])$/, `ubigeo ${d.ubigeo}`);
    assert.equal(d.ha.length, p.anios.length, `${d.ubigeo}: años`);
    assert.equal(d.ha.reduce((s, v) => s + v, 0), d.total, `${d.ubigeo}: total`);
    assert.ok(d.ha.every((v) => v >= 0) && d.bosque_2024 >= 0, `${d.ubigeo}: negativos`);
  }
  p.anios.forEach((a, i) => assert.equal(p.departamentos.reduce((s, d) => s + d.ha[i], 0), p.pais.ha[i], `país ${a}`));
});

test("minería y política: toda persona va con un apellido tapado y sin documento; las empresas, con RUC 20", () => {
  const f = (leer("mineria.json") as { financia?: Record<string, any> }).financia; // eslint-disable-line @typescript-eslint/no-explicit-any
  if (!f) return;
  for (const a of f.lista_aportes) {
    assert.deepEqual(Object.keys(a).sort(), ["fecha", "monto", "organizacion", "persona", "proceso", "region", "tipo"], "campos de más en un aporte");
    assert.match(a.persona, /^\S.* ••• \S/, `un aportante sin el apellido materno tapado`);
  }
  for (const c of f.lista_candidatos) {
    assert.deepEqual(Object.keys(c).sort(), ["aporto", "ingresos", "organizacion", "persona", "proceso", "region"], "campos de más en un candidato");
    assert.match(c.persona, /^\S.* ••• \S/, `un candidato sin el apellido materno tapado`);
  }
  for (const e of f.empresas) assert.match(e.ruc, /^20[0-9]{9}$/, "una empresa sin RUC 20");
  // Nada con forma de DNI: en los textos (no en los montos ni en las fechas) no hay ocho cifras seguidas.
  assert.doesNotMatch(JSON.stringify({ ...f, empresas: [] }, (_k, v) => (typeof v === "number" ? 0 : v)), /[0-9]{8}/, "hay algo con forma de DNI o RUC");
});
