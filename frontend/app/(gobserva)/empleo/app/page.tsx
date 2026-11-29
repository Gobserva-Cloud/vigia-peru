import { redirect } from "next/navigation";
import { rutaEn } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";

/** /app abre «Para ti»: las plazas que calzan con tu perfil. */
export default async function App() {
  redirect(rutaEn(await baseProducto("empleo"), "/app/para-ti"));
}
