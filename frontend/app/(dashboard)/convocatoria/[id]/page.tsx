import { rutaContrato } from "@/lib/rutas";
import { redirect } from "next/navigation";

/**
 * Ruta legacy. El dossier real vive en /app/convocatoria/[ocid] (datos
 * persistidos vía /api/agent/history). Solo redirige para no romper enlaces
 * viejos; el antiguo visor OCDS en vivo se retiró.
 */
export default async function ConvocatoriaLegacyRedirect(props: { params: Promise<{ id: string }> }) {
 const params = await props.params;
 redirect(rutaContrato(params.id, "dictamen"));
}
