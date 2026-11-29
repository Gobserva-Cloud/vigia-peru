import { rutaContrato } from "@/lib/rutas";
import { redirect } from "next/navigation";

/** Ruta pública legacy: el producto vive dentro de la app (barra lateral). */
export default async function Redirect(props: { params: Promise<{ ocid: string }> }) {
  const params = await props.params;
  redirect(rutaContrato(params.ocid, "vivo"));
}
