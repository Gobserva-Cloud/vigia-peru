import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { poolAdmin as pool } from "../src/lib/db.js";   // la que usa routes/admin_precios.ts
import { encolarSinPrecio, itemsDeHallazgos } from "../src/routes/admin_precios.js";

/**
 * Lo que el agente dejó sin precio de mercado va solo al laboratorio de precios (2026-11-26): como mucho 10 contratos
 * por vuelta del cron y 60 por día, los de bienes con algún producto sin mediana.
 */
test("encola hasta el cupo de la vuelta y respeta el del día", async () => {
  const sqls: [string, unknown[]][] = [];
  let hoy = 0;
  const m = mock.method(pool, "query", async (sql: string, params?: unknown[]) => {
    sqls.push([sql, params ?? []]);
    if (/count\(\*\)/.test(sql)) return { rows: [{ n: hoy }] };
    return { rowCount: 2, rows: [] };
  });
  try {
    assert.equal(await encolarSinPrecio(), 2);
    assert.deepEqual(sqls[1][1], [10]);
    assert.match(sqls[1][0], /precio_mediana_mercado' IS NULL/);
    assert.match(sqls[1][0], /NOT EXISTS \(SELECT 1 FROM precios_lab_cola q WHERE q.ocid = a.ocid\)/);
    hoy = 55;
    sqls.length = 0;
    await encolarSinPrecio();
    assert.deepEqual(sqls[1][1], [5]);                       // quedan 5 del día
    hoy = 60;
    sqls.length = 0;
    assert.equal(await encolarSinPrecio(), 0);
    assert.equal(sqls.length, 1);                            // sin cupo, ni siquiera consulta
  } finally {
    m.mock.restore();
  }
});

test("el laboratorio investiga los productos que desglosó el agente, no el paquete", () => {
  // 1217017: el registro trae «Víveres secos» y «Víveres frescos»; el agente comparó los productos del contrato.
  const items = itemsDeHallazgos([
    { item_numero: "1.1", item_descripcion: "JAMONADA DE POLLO", cantidad: 2677, unidad: "KG", precio_unitario_ofertado: 18 },
    { item_numero: "1.6", item_descripcion: "BETERRAGA", cantidad: "2,028", unidad: "KG", precio_unitario_ofertado: 4 },
    { item_numero: "1.h", item_descripcion: "Histórico SEACE: …", cantidad: 1 },
    { item_numero: "2", item_descripcion: "" },
  ]);
  assert.deepEqual(items.map((i) => [i.numero_item, i.descripcion_corta, i.cantidad, i.unit_adj]),
    [[1, "JAMONADA DE POLLO", 2677, 18], [2, "BETERRAGA", 2028, 4]]);
  assert.deepEqual(itemsDeHallazgos(null), []);
});
