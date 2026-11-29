import type { Metadata } from "next";
import { Recibo } from "@/components/gobserva/cuenta/Recibo";
import { baseProducto } from "@/lib/gobserva-servidor";

export const metadata: Metadata = { title: "Recibo", robots: { index: false, follow: false } };

export default async function Page(props: { params: Promise<{ numero: string }> }) {
  const params = await props.params;
  return <Recibo producto="obras" base={await baseProducto("obras")} numero={decodeURIComponent(params.numero)} />;
}
