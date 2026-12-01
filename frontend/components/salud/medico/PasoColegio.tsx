"use client";

import { useState } from "react";
import { ArrowUpRight, Check, MessageCircle } from "lucide-react";
import { claseAccion } from "@/components/ui/EnlaceAccion";
import { cn } from "@/lib/utils";

/**
 * El paso que sólo puede dar la persona (2026-12-01): la consulta del Colegio Médico pide cuenta y captcha a propósito y
 * no la hacemos por nadie. Lo dejamos en un toque: «Abrir el Colegio Médico» copia el número y abre su consulta, y lo
 * dice en grande. Y si cuesta, «Pídele ayuda a un familiar» arma un mensaje de WhatsApp con el número y los dos enlaces.
 */
export function PasoColegio({ numero, urlColegio, urlFicha, className }: { numero: string; urlColegio: string; urlFicha: string; className?: string }) {
  const [copiado, setCopiado] = useState(false);
  const mensaje = `Hola, ¿me ayudas a verificar a mi médico? Su colegiatura es C.M.P. ${numero}. Lo que ya se revisó está aquí: ${urlFicha} . Falta confirmar en el Colegio Médico si está hábil: ${urlColegio}`;

  async function copiar() {
    try {
      await navigator.clipboard.writeText(numero);
      setCopiado(true);
    } catch {
      /* sin permiso: el número sigue a la vista */
    }
  }

  return (
    <div className={cn("mt-3 space-y-3", className)}>
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <a
          href={urlColegio}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => void copiar()}
          className={claseAccion("primario", "gs-hunde min-h-12 justify-center text-cuerpo")}
        >
          Abrir el Colegio Médico <ArrowUpRight size={16} aria-hidden />
          <span className="sr-only"> (se abre en otra pestaña; copiamos el número)</span>
        </a>
        <a
          href={`https://wa.me/?text=${encodeURIComponent(mensaje)}`}
          target="_blank"
          rel="noopener noreferrer"
          className={claseAccion("secundario", "gs-hunde min-h-12 justify-center text-cuerpo")}
        >
          <MessageCircle size={17} aria-hidden /> Pídele ayuda a un familiar
          <span className="sr-only"> (abre WhatsApp con un mensaje listo)</span>
        </a>
      </div>
      <p aria-live="polite" className={cn("flex items-start gap-1.5 rounded-xl px-3 py-2 text-meta leading-relaxed", copiado ? "gs-marca bg-moss/10 text-mossTexto" : "bg-paperSoft text-inkSoft")}>
        {copiado ? (
          <>
            <Check size={15} aria-hidden className="mt-0.5 shrink-0" />
            <span>
              Copiamos el número <span className="font-mono font-bold">{numero}</span>. En el Colegio Médico, pégalo donde dice «Número de colegiatura».
            </span>
          </>
        ) : (
          <span>La primera vez, el Colegio Médico te pide crear una cuenta gratis. Al abrirlo, te copiamos el número.</span>
        )}
      </p>
    </div>
  );
}
