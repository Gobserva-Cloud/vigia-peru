import type { Metadata } from "next";
import { Suspense } from "react";
import { Entrar } from "@/components/gobserva/cuenta/Entrar";
import { baseProducto } from "@/lib/gobserva-servidor";

export const metadata: Metadata = { title: "Entrar", robots: { index: false, follow: false } };

export default async function Page(
  props: { searchParams: Promise<Record<string, string | string[] | undefined>> }
) {
  const searchParams = await props.searchParams;
  const next = typeof searchParams.next === "string" ? searchParams.next : null;
  return (
    <Suspense>
      <Entrar producto="licitaciones" base={await baseProducto("licitaciones")} next={next} crear={searchParams.crear === "1"} />
    </Suspense>
  );
}
