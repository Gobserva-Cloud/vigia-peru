import { redirect } from "next/navigation";
import { rutaContrato } from "@/lib/rutas";

/** La lectura en vivo es una vista de la página del contrato (lib/rutas.ts). */
export default async function EnVivoAnterior(props: { params: Promise<{ ocid: string }> }) {
  const params = await props.params;
  redirect(rutaContrato(decodeURIComponent(params.ocid), "vivo"));
}
