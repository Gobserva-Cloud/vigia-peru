import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { PARTES_CONGRESO, parteCongreso } from "./congreso-comun.ts";

/**
 * La guardia de la sección Congreso: que cada ficha esté en la parte que la web va a leer (el hash de fichas.py) y que
 * los archivos públicos no traigan un documento.
 */
const DIR = join(import.meta.dirname, "..", "public", "congreso");

test("congreso: cada ficha está en la parte que la web lee", () => {
  if (!existsSync(join(DIR, "indice.json"))) return;
  const indice = JSON.parse(readFileSync(join(DIR, "indice.json"), "utf-8")) as { personas: { id: string }[] };
  assert.ok(indice.personas.length > 500, "el índice trae muy pocas personas");
  const partes = new Map<number, Record<string, unknown>>();
  for (let k = 0; k < PARTES_CONGRESO; k++) partes.set(k, JSON.parse(readFileSync(join(DIR, "fichas", `${String(k).padStart(2, "0")}.json`), "utf-8")));
  const ids = new Set<string>();
  for (const p of indice.personas) {
    assert.ok(!ids.has(p.id), `id repetido: ${p.id}`);
    ids.add(p.id);
    assert.match(p.id, /^[a-z0-9-]{3,120}$/, `id con caracteres raros: ${p.id}`);
    assert.ok(partes.get(parteCongreso(p.id))?.[p.id], `la ficha de ${p.id} no está en su parte`);
  }
});

test("congreso: ningún documento en los archivos públicos", () => {
  if (!existsSync(DIR)) return;
  const prohibidas = /^(dni|doc|documento|numero_documento|llave)$/i;
  const revisar = (x: unknown, donde: string): void => {
    if (typeof x === "string") assert.doesNotMatch(x, /^\d{8}$|^10\d{9}$/, `${donde}: un valor con forma de DNI o RUC 10`);
    else if (Array.isArray(x)) x.forEach((y, i) => revisar(y, `${donde}[${i}]`));
    else if (x && typeof x === "object")
      for (const [k, v] of Object.entries(x)) {
        assert.doesNotMatch(k, prohibidas, `${donde}: un campo ${k}`);
        revisar(v, `${donde}.${k}`);
      }
  };
  revisar(JSON.parse(readFileSync(join(DIR, "indice.json"), "utf-8")), "indice.json");
  for (const f of readdirSync(join(DIR, "fichas"))) revisar(JSON.parse(readFileSync(join(DIR, "fichas", f), "utf-8")), `fichas/${f}`);
});
