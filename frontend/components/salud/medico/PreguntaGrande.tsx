"use client";

import { useEffect, useRef } from "react";
import { MessageSquareText, X } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * «Muéstrale esta pregunta» (2026-12-01): a quien le cuesta pedirle el número al médico o a la recepción, la pregunta en
 * letra enorme a pantalla completa, para enseñar el celular. Un <dialog> nativo: Esc y el botón lo cierran.
 */
export function PreguntaGrande({ className }: { className?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    const cerrarAfuera = (e: MouseEvent) => {
      if (e.target === d) d.close();
    };
    d.addEventListener("click", cerrarAfuera);
    return () => d.removeEventListener("click", cerrarAfuera);
  }, []);
  return (
    <>
      <button
        type="button"
        onClick={() => ref.current?.showModal()}
        className={cn(
          "gs-hunde inline-flex min-h-11 items-center gap-2 rounded-full border border-granate/40 bg-granate-50 px-4 text-dato font-semibold text-granate hover:border-granate",
          className,
        )}
      >
        <MessageSquareText size={17} aria-hidden />
        Muéstrale esta pregunta
      </button>
      <dialog
        ref={ref}
        aria-label="Pregunta para el médico"
        className="m-0 h-dvh max-h-none w-screen max-w-none bg-paper p-0 text-ink backdrop:bg-ink/60 sm:m-auto sm:h-auto sm:max-h-[90dvh] sm:w-[min(44rem,92vw)] sm:rounded-3xl"
      >
        <div className="flex h-full flex-col p-6 sm:p-10">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => ref.current?.close()}
              className="gs-hunde inline-flex min-h-12 items-center gap-2 rounded-full border border-line bg-paperSoft px-5 text-cuerpo font-semibold text-ink hover:bg-paperDeep"
            >
              <X size={18} aria-hidden /> Cerrar
            </button>
          </div>
          <div className="flex flex-1 flex-col justify-center py-6">
            <p className="font-display text-portada font-bold leading-tight sm:text-vitrina">Doctor(a), ¿me puede dar su número de colegiatura?</p>
            <p className="mt-5 text-seccion leading-snug text-inkSoft sm:text-cifra">
              El número del Colegio Médico (C.M.P.) que va en su sello. <span className="font-semibold text-ink">Gracias.</span>
            </p>
          </div>
          <p className="text-dato text-mute">Enséñale esta pantalla al médico o en la recepción.</p>
        </div>
      </dialog>
    </>
  );
}
