import { redirect } from "next/navigation";
import { rutaEn } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";

/** «Ingresar» lleva a /login: la página de entrar es /entrar (con la misma vuelta, `next`). */
export default async function Login(props: { searchParams?: Promise<{ next?: string }> }) {
  const searchParams = await props.searchParams;
  const next = searchParams?.next?.startsWith("/") ? searchParams.next : "/app/bandeja";
  redirect(rutaEn(await baseProducto("licitaciones"), `/entrar?next=${encodeURIComponent(next)}`));
}
