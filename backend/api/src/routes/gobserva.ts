import { timingSafeEqual } from "node:crypto";
import { registrarConsumo } from "../lib/consumo.js";
import { Hono } from "hono";
import { z } from "zod";
import { pool } from "../lib/db.js";
import { exigirCaptcha, limiteEscritura } from "../lib/antibots.js";
import { SIN_CACHE, cachePublico } from "../lib/http.js";
import { mpPublicKey } from "../lib/mercadopago.js";
import { RESPONDER_A, armarCorreo, correoAbierto, enviarCorreo, llegaCorreo } from "../lib/correo.js";
import { registrar } from "../lib/registro.js";
import { LIMITES_ABIERTO, LIMITES_GRATIS, cobrosEnPausa, cupoFundadorLibre, esProductoPago, leerConfig, planesDe } from "../lib/gobservaPlanes.js";
import { pausarPorToken } from "../lib/gobservaAlertas.js";
import { getPagosConfig } from "./contribuciones.js";

/**
 * POST /gobserva/suscripciones — anotarse en un producto de Gobserva (empleo.gobserva.cloud, licitaciones.gobserva.cloud o
 * el MCP), con el plan que le interesa y sus filtros (migración 226). Pedido del usuario (2026-11-01): productos de pago
 * con lo que Vigía ya captura; primero se valida la demanda con una lista de espera con precio de fundador (todavía no se
 * cobra ni se mandan alertas). El mismo correo en el mismo producto actualiza su suscripción, no se duplica.
 *
 * Como todo formulario público: Turnstile y límite de escrituras por IP. Nunca devuelve datos de otros suscriptores: la
 * lista la lee el panel (GET /admin/gobserva/suscripciones). Del RUC, sólo el de una empresa (20…).
 */
export const gobservaRouter = new Hono();

/**
 * POST /gobserva/interno/consumo: el MCP (backend/mcp-worker, por service binding) avisa cada llamada que cobró créditos,
 * para el panel (lib/consumo.ts). Sólo con la cabecera interna (`x-vigia-interno` = MCP_INTERNO_TOKEN, la misma que el
 * chat del panel le manda al MCP).
 */
const ConsumoMcp = z.object({
  uid: z.string().min(6).max(128),
  detalle: z.string().min(1).max(60),
  app: z.string().max(20).default(""),
  creditos: z.number().int().min(0).max(1000),
});
gobservaRouter.post("/interno/consumo", async (c) => {
  const esperado = (c.env as { MCP_INTERNO_TOKEN?: string } | undefined)?.MCP_INTERNO_TOKEN ?? process.env.MCP_INTERNO_TOKEN ?? "";
  const llega = Buffer.from(c.req.header("x-vigia-interno") ?? "");
  const clave = Buffer.from(esperado);
  if (!esperado || llega.length !== clave.length || !timingSafeEqual(llega, clave)) return c.json({ error: "forbidden" }, 403);
  const b = ConsumoMcp.safeParse(await c.req.json().catch(() => null));
  if (!b.success) return c.json({ error: "invalid_body" }, 400);
  await registrarConsumo({ ...b.data, canal: "mcp" });
  return c.json({ ok: true });
});

const PLANES = ["gratis", "alertas", "pro", "empresa", "institucional", "mcp"] as const;
const opcional = (max: number) => z.string().trim().max(max).optional().transform((v) => (v ? v : undefined));

const Suscripcion = z.object({
  producto: z.enum(["empleo", "licitaciones", "obras", "mcp"]),
  email: z.string().trim().toLowerCase().max(254).email(),
  nombre: opcional(120),
  empresa: opcional(160),
  ruc: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : undefined))
    .refine((v) => v === undefined || /^20\d{9}$/.test(v), { message: "ruc_empresa" }),
  telefono: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v.replace(/[\s-]/g, "") : undefined))
    .refine((v) => v === undefined || /^\+?\d{7,15}$/.test(v), { message: "telefono" }),
  plan: z.enum(PLANES).default("gratis"),
  // Los filtros que eligió (palabras, regiones, tipos, sueldo mínimo…): texto corto, sin estructura fija.
  intereses: z
    .record(z.union([z.string().max(300), z.number(), z.boolean(), z.array(z.string().max(120)).max(30)]))
    .optional()
    .refine((v) => v === undefined || JSON.stringify(v).length <= 3000, { message: "intereses" }),
  origen: opcional(200),
  acepta: z.literal(true, { errorMap: () => ({ message: "acepta" }) }),
});

gobservaRouter.post("/suscripciones", limiteEscritura, exigirCaptcha, async (c) => {
  const cuerpo = await c.req.json().catch(() => null);
  const p = Suscripcion.safeParse(cuerpo);
  if (!p.success) {
    // Qué campo falló (sin repetir lo que mandó): el formulario lo muestra junto al campo.
    const campos = [...new Set(p.error.issues.map((i) => String(i.path[0] ?? i.message)))];
    return c.json({ error: "invalid_body", campos }, 400);
  }
  const s = p.data;
  const r = await pool.query<{ nueva: boolean }>(
    `SELECT gobserva_suscribir($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10) AS nueva`,
    [s.producto, s.email, s.nombre ?? null, s.empresa ?? null, s.ruc ?? null, s.telefono ?? null, s.plan, JSON.stringify(s.intereses ?? {}), s.origen ?? null, s.acepta],
  );
  c.header("Cache-Control", SIN_CACHE);
  return c.json({ ok: true, nueva: r.rows[0]?.nueva ?? true, producto: s.producto, plan: s.plan }, 201);
});

// ─── GET /gobserva/planes?producto= ──────────────────────────────────────────────────────────────────────────────────
/**
 * Los planes que se venden en un producto, con su precio de hoy (el de fundador y cuántos lugares quedan), los medios de
 * pago abiertos y los datos del vendedor para el recibo (el RUC es una variable del panel: mientras no esté, el recibo es
 * una constancia de pago). Lo que la página de planes y el pago necesitan; el precio que se cobra lo vuelve a calcular la
 * API al contratar.
 */
gobservaRouter.get("/planes", async (c) => {
  const producto = c.req.query("producto");
  if (!esProductoPago(producto)) return c.json({ error: "invalid_query" }, 400);
  const [config, pagos, planes] = await Promise.all([leerConfig(), getPagosConfig(), planesDe(producto)]);
  const conCupo = await Promise.all(
    planes.filter((p) => p.activo).map(async (p) => ({
      id: p.id,
      nombre: p.nombre,
      precio: p.precio,
      fundador: p.fundador ? { ...p.fundador, libres: await cupoFundadorLibre(p) } : null,
      limites: p.limites,
    })));
  c.header("Cache-Control", cachePublico(60, { maxAge: 30, swr: 300 }));
  return c.json({
    producto,
    planes: conCupo,
    gratis: LIMITES_GRATIS,
    // Con los cobros en pausa (2026-11-24) la página muestra los planes como «próximamente» y lo que trae hoy una cuenta
    // con correo verificado, gratis.
    enPausa: cobrosEnPausa(),
    abierto: LIMITES_ABIERTO[producto],
    medios: {
      tarjeta: config.medios.tarjeta && mpPublicKey() ? { publicKey: mpPublicKey() } : null,
      yape: config.medios.yape && pagos.yape ? { numero: pagos.yape.numero, titular: pagos.yape.titular, qrUrl: pagos.yape.qrUrl } : null,
      plin: config.medios.plin && pagos.plin ? { numero: pagos.plin.numero, titular: pagos.plin.titular, qrUrl: pagos.plin.qrUrl } : null,
      transferencia: config.medios.transferencia && pagos.cuentas.length ? { cuentas: pagos.cuentas } : null,
    },
    vendedor: { nombreComercial: config.vendedor.nombreComercial, ruc: config.vendedor.ruc || null, razonSocial: config.vendedor.razonSocial || null, correo: config.vendedor.correo },
    aviso: config.aviso || null,
    correoActivo: await correoAbierto(),
  });
});

// ─── POST /gobserva/alertas/pausar?t= ────────────────────────────────────────────────────────────────────────────────
/**
 * Pausa una alerta con el enlace de su correo: la página /pausar (con un botón) y la cabecera List-Unsubscribe (el POST de
 * un clic de Gmail y compañía, RFC 8058). Un GET no pausa nada: los filtros de correo abren los enlaces solos.
 */
gobservaRouter.post("/alertas/pausar", limiteEscritura, async (c) => {
  c.header("Cache-Control", SIN_CACHE);
  const r = await pausarPorToken(c.req.query("t") ?? "");
  return r ? c.json({ ok: true, ...r }) : c.json({ error: "no_encontrado", detail: "Ese enlace ya no sirve. Entra a tu cuenta para ver tus alertas." }, 404);
});

// ─── POST /gobserva/sponsors ─────────────────────────────────────────────────────────────────────────────────────────
/**
 * Quien quiere patrocinar Gobserva (la página gobserva.cloud/sponsors, 2026-12-02; el usuario: «una sección de
 * formulario, que deje datos de contacto… le enviamos correo»). La portada de gobserva.cloud reenvía el formulario con la
 * IP de la persona (x-vigia-ip, sólo de un Worker propio) y su token de Turnstile.
 *
 * Avisa al equipo en hello@gobserva.cloud con todos los datos y, si el correo ya llega a cualquiera, le confirma a la
 * persona. Además lo guarda en `gobserva_sponsors` (migración 447) cuando la tabla existe: sin ella, el correo al equipo es
 * el registro, y si ese correo falla se responde error para que la persona vuelva a intentar o escriba directo.
 */
const APOYOS = ["dinero", "nube", "datos", "difusion", "voluntariado", "otro"] as const;
const TEXTO_APOYO: Record<(typeof APOYOS)[number], string> = {
  dinero: "Aporte económico",
  nube: "Créditos de nube o servicios",
  datos: "Datos o acceso a fuentes",
  difusion: "Difusión o alianza",
  voluntariado: "Tiempo o conocimiento",
  otro: "Otra forma",
};
const TIPOS_SPONSOR = { empresa: "Empresa", persona: "Persona", organizacion: "Organización o fundación", medio: "Medio de comunicación", academia: "Universidad o centro de estudios" } as const;

const Sponsor = z.object({
  tipo: z.enum(["empresa", "persona", "organizacion", "medio", "academia"]),
  nombre: z.string().trim().min(2).max(120),
  organizacion: opcional(160),
  cargo: opcional(120),
  email: z.string().trim().toLowerCase().max(254).email(),
  telefono: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v.replace(/[\s-]/g, "") : undefined))
    .refine((v) => v === undefined || /^\+?\d{7,15}$/.test(v), { message: "telefono" }),
  pais: opcional(80),
  apoyo: z.array(z.enum(APOYOS)).min(1).max(APOYOS.length),
  monto: opcional(60),
  mensaje: z.string().trim().max(2000).optional().transform((v) => (v ? v : undefined)),
  origen: opcional(200),
  acepta: z.literal(true, { errorMap: () => ({ message: "acepta" }) }),
});

gobservaRouter.post("/sponsors", limiteEscritura, exigirCaptcha, async (c) => {
  c.header("Cache-Control", SIN_CACHE);
  const p = Sponsor.safeParse(await c.req.json().catch(() => null));
  if (!p.success) {
    const campos = [...new Set(p.error.issues.map((i) => String(i.path[0] ?? i.message)))];
    return c.json({ error: "invalid_body", campos }, 400);
  }
  const s = p.data;
  const apoyo = s.apoyo.map((a) => TEXTO_APOYO[a]);
  const detalle: [string, string][] = [
    ["Quién", `${s.nombre}${s.cargo ? `, ${s.cargo}` : ""}`],
    ["Tipo", TIPOS_SPONSOR[s.tipo]],
    ...(s.organizacion ? [["Organización", s.organizacion] as [string, string]] : []),
    ["Correo", s.email],
    ...(s.telefono ? [["Teléfono", s.telefono] as [string, string]] : []),
    ...(s.pais ? [["Lugar", s.pais] as [string, string]] : []),
    ["Cómo quiere apoyar", apoyo.join(", ")],
    ...(s.monto ? [["Monto que imagina", s.monto] as [string, string]] : []),
  ];

  // 1. Guardar, si la tabla ya está (migración 447). Sin ella sigue: el correo al equipo es el registro.
  let guardado = false;
  try {
    await pool.query(
      `INSERT INTO gobserva_sponsors (tipo, nombre, organizacion, cargo, email, telefono, pais, apoyo, monto, mensaje, origen)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [s.tipo, s.nombre, s.organizacion ?? null, s.cargo ?? null, s.email, s.telefono ?? null, s.pais ?? null, s.apoyo, s.monto ?? null, s.mensaje ?? null, s.origen ?? null],
    );
    guardado = true;
  } catch (e) {
    if ((e as { code?: string }).code !== "42P01") registrar("WARNING", `[sponsors] no se guardó: ${(e as Error).message}`);
  }

  // 2. El aviso al equipo (llega siempre: es a @gobserva.cloud).
  const aviso = armarCorreo({
    producto: "sponsors",
    titular: `Nuevo interesado en patrocinar: ${s.organizacion ?? s.nombre}`,
    bajada: "Dejó sus datos en gobserva.cloud/sponsors. Respóndele a su correo.",
    detalle,
    parrafos: s.mensaje ? [`Su mensaje: ${s.mensaje}`] : [],
    pie: [guardado ? "También quedó guardado en la tabla gobserva_sponsors." : "Este correo es el único registro: la tabla gobserva_sponsors todavía no existe."],
  });
  try {
    await enviarCorreo({ para: RESPONDER_A, asunto: `Sponsor: ${s.organizacion ?? s.nombre} (${TIPOS_SPONSOR[s.tipo]})`, ...aviso });
  } catch (e) {
    registrar("WARNING", `[sponsors] no salió el aviso al equipo: ${(e as Error).message}`);
    if (!guardado) return c.json({ error: "no_enviado", detail: `No pudimos registrar tu pedido. Escríbenos a ${RESPONDER_A}.` }, 503);
  }

  // 3. La confirmación a la persona, sólo si el correo ya llega a cualquiera.
  let confirmado = false;
  if (await llegaCorreo(s.email)) {
    const gracias = armarCorreo({
      producto: "sponsors",
      titular: `Gracias, ${s.nombre.split(" ")[0]}`,
      bajada: "Recibimos tu interés en patrocinar Gobserva.",
      parrafos: [
        "Te escribiremos en los próximos días hábiles para conversar cómo quieres apoyar y qué haríamos juntos.",
        "Gobserva es tecnología cívica, gratuita y con el código público: tu apoyo mantiene los datos del Estado a la vista de todos. Ningún patrocinio cambia lo que publicamos.",
      ],
      detalle,
      boton: { texto: "Ver Gobserva", enlace: "https://gobserva.cloud" },
      pie: [`Si no fuiste tú, ignora este correo. Para cualquier cosa: ${RESPONDER_A}.`],
    });
    try {
      await enviarCorreo({ para: s.email, asunto: "Recibimos tu interés en patrocinar Gobserva", ...gracias });
      confirmado = true;
    } catch (e) {
      registrar("WARNING", `[sponsors] no salió la confirmación: ${(e as Error).message}`);
    }
  }
  return c.json({ ok: true, confirmado }, 201);
});
