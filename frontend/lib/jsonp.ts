/**
 * Pedir a un servicio que no deja leerse desde otro sitio (sin CORS) pero sí responde como script: JSONP. El catastro
 * minero del INGEMMET es así. Se agrega un <script> con un nombre de función propio, que el servicio llama con los datos;
 * si no llama antes del tope (o el script falla), se rechaza. Sólo navegador.
 *
 * @param url arma la dirección con el nombre de la función que el servicio debe llamar (su parámetro `callback`).
 */
export function jsonp<T>(url: (callback: string) => string, tope = 20_000): Promise<T> {
  return new Promise((bien, mal) => {
    const nombre = `__jsonp_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
    const ventana = window as unknown as Record<string, unknown>;
    const s = document.createElement("script");
    const limpiar = () => {
      delete ventana[nombre];
      s.remove();
      window.clearTimeout(reloj);
    };
    const reloj = window.setTimeout(() => {
      limpiar();
      mal(new Error("el servicio no respondió"));
    }, tope);
    ventana[nombre] = (d: T) => {
      limpiar();
      bien(d);
    };
    s.onerror = () => {
      limpiar();
      mal(new Error("el servicio no respondió"));
    };
    s.src = url(nombre);
    document.head.appendChild(s);
  });
}
