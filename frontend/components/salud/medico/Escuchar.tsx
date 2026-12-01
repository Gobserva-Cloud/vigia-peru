"use client";

import { useEffect, useState } from "react";
import { Square, Volume2 } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * «Escúchalo» (2026-12-01, para quien lee con dificultad): lee el texto en voz alta con la voz en español del propio
 * navegador (speechSynthesis; no sale nada del equipo) un poco más despacio de lo normal. Si el navegador no tiene voz,
 * el botón no aparece.
 */
export function BotonEscuchar({ texto, etiqueta = "Escúchalo", className }: { texto: string; etiqueta?: string; className?: string }) {
  const [puede, setPuede] = useState(false);
  const [hablando, setHablando] = useState(false);

  useEffect(() => {
    setPuede(typeof window !== "undefined" && "speechSynthesis" in window);
    return () => {
      try {
        window.speechSynthesis?.cancel();
      } catch {
        /* nada */
      }
    };
  }, []);

  if (!puede) return null;

  function hablar() {
    const s = window.speechSynthesis;
    if (hablando) {
      s.cancel();
      setHablando(false);
      return;
    }
    s.cancel();
    const u = new SpeechSynthesisUtterance(texto);
    const voces = s.getVoices();
    const voz = voces.find((v) => /^es[-_]PE/i.test(v.lang)) ?? voces.find((v) => /^es[-_](419|MX|US|CO|AR|CL)/i.test(v.lang)) ?? voces.find((v) => /^es/i.test(v.lang));
    if (voz) u.voice = voz;
    u.lang = voz?.lang ?? "es-PE";
    u.rate = 0.92;
    u.onend = () => setHablando(false);
    u.onerror = () => setHablando(false);
    setHablando(true);
    s.speak(u);
  }

  return (
    <button
      type="button"
      onClick={hablar}
      aria-pressed={hablando}
      className={cn(
        "gs-hunde inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full border px-3.5 text-dato font-semibold",
        hablando ? "border-granate bg-granate text-paper" : "border-line bg-paper text-ink hover:border-granate/50 hover:text-granate",
        className,
      )}
    >
      {hablando ? <Square size={14} aria-hidden className="fill-current" /> : <Volume2 size={16} aria-hidden />}
      {hablando ? "Detener" : etiqueta}
      {hablando ? (
        <span aria-hidden className="ml-0.5 inline-flex items-end gap-0.5">
          <span className="sal-onda h-2 w-0.5 bg-current" />
          <span className="sal-onda h-3 w-0.5 bg-current [animation-delay:120ms]" />
          <span className="sal-onda h-2 w-0.5 bg-current [animation-delay:240ms]" />
        </span>
      ) : null}
    </button>
  );
}
