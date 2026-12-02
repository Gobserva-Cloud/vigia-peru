// El formulario de gobserva.cloud/sponsors (worker.js, paginaSponsors). Revisa lo obligatorio en el navegador, toma el
// token de Turnstile y lo manda a /sponsors/enviar, que el Worker reenvía a la API (POST /gobserva/sponsors). Dice en
// la página qué pasó: enviado, qué campo falta o qué falló, y deja el correo a la mano.
(() => {
  const form = document.getElementById("form-sponsor");
  if (!form) return;
  const estado = document.getElementById("estado");
  const gracias = document.getElementById("gracias");
  const boton = form.querySelector('button[type="submit"]');

  const decir = (texto, tono) => {
    estado.textContent = texto;
    if (tono) estado.dataset.tono = tono;
    else delete estado.dataset.tono;
  };
  const marcar = (nombres) => {
    form.querySelectorAll(".con-error").forEach((el) => el.classList.remove("con-error"));
    for (const n of nombres) {
      const grupo = form.querySelector(`[data-campo="${n}"]`);
      const campo = form.elements.namedItem(n);
      const caja = grupo ?? (campo && !(campo instanceof RadioNodeList) ? campo.closest(".campo, .acepto") : null);
      if (caja) caja.classList.add("con-error");
    }
    const primero = form.querySelector(".con-error input, .con-error select, .con-error textarea, .con-error");
    if (primero && primero.focus) primero.focus({ preventScroll: false });
  };
  const NOMBRES = { nombre: "tu nombre", email: "un correo válido", apoyo: "cómo te gustaría apoyar", acepta: "aceptar el uso de tus datos", telefono: "un teléfono válido", tipo: "quién eres" };

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const d = new FormData(form);
    const datos = {
      tipo: d.get("tipo") || "empresa",
      nombre: String(d.get("nombre") || "").trim(),
      organizacion: String(d.get("organizacion") || "").trim(),
      cargo: String(d.get("cargo") || "").trim(),
      email: String(d.get("email") || "").trim(),
      telefono: String(d.get("telefono") || "").trim(),
      pais: String(d.get("pais") || "").trim(),
      apoyo: d.getAll("apoyo"),
      monto: String(d.get("monto") || ""),
      mensaje: String(d.get("mensaje") || "").trim(),
      origen: document.referrer ? document.referrer.slice(0, 200) : "",
      acepta: d.get("acepta") === "on",
    };
    // Lo obligatorio, antes de molestar a la API.
    const faltan = [];
    if (datos.nombre.length < 2) faltan.push("nombre");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(datos.email)) faltan.push("email");
    if (datos.telefono && !/^\+?[\d\s-]{7,20}$/.test(datos.telefono)) faltan.push("telefono");
    if (!datos.apoyo.length) faltan.push("apoyo");
    if (!datos.acepta) faltan.push("acepta");
    if (faltan.length) {
      marcar(faltan);
      decir(`Falta ${faltan.map((f) => NOMBRES[f] || f).join(", ")}.`, "error");
      return;
    }
    marcar([]);
    const token = (form.querySelector('[name="cf-turnstile-response"]') || {}).value || "";
    if (!token) {
      decir("Espera un momento: estamos comprobando que no eres un robot. Si no avanza, recarga la página.", "error");
      return;
    }
    boton.disabled = true;
    decir("Enviando…");
    try {
      const r = await fetch("/sponsors/enviar", {
        method: "POST",
        headers: { "Content-Type": "application/json", "cf-turnstile-response": token },
        body: JSON.stringify(datos),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok) {
        form.hidden = true;
        const nombre = datos.nombre.split(" ")[0];
        document.getElementById("gracias-texto").innerHTML = j.confirmado
          ? `Gracias, ${nombre.replace(/[<>&]/g, "")}. Te enviamos una confirmación a tu correo y te escribimos en los próximos días hábiles.`
          : `Gracias, ${nombre.replace(/[<>&]/g, "")}. Te escribimos a tu correo en los próximos días hábiles. Si es urgente: <a class="enlace" href="mailto:hello@gobserva.cloud">hello@gobserva.cloud</a>.`;
        gracias.hidden = false;
        gracias.focus();
        return;
      }
      if (r.status === 400 && Array.isArray(j.campos)) {
        marcar(j.campos);
        decir(`Revisa ${j.campos.map((f) => NOMBRES[f] || f).join(", ")}.`, "error");
      } else if (r.status === 403) {
        decir("No pudimos comprobar que no eres un robot. Vuelve a intentar.", "error");
      } else if (r.status === 429) {
        decir("Recibimos muchos envíos desde tu conexión. Espera unos minutos y vuelve a intentar.", "error");
      } else {
        decir(j.detail || "No pudimos enviar tu pedido. Escríbenos a hello@gobserva.cloud.", "error");
      }
    } catch {
      decir("No hay conexión. Revisa tu internet o escríbenos a hello@gobserva.cloud.", "error");
    } finally {
      boton.disabled = false;
      if (window.turnstile && !form.hidden) window.turnstile.reset();
    }
  });
})();
