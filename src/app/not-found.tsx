import Link from "next/link";
import { RadioTower, ArrowLeft } from "lucide-react";

export default function NotFound() {
  return (
    <section className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <div className="rounded-3xl border border-rose-500/35 bg-slate-950/85 p-10 shadow-[0_0_50px_rgba(244,63,94,0.2)] backdrop-blur-xl">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-rose-400/40 bg-rose-500/15 text-rose-300">
          <RadioTower className="h-7 w-7" />
        </div>
        <p className="mt-5 text-xs font-semibold uppercase tracking-[0.25em] text-rose-400">
          Errore 404 • Rotta Sconosciuta
        </p>
        <h1 className="mt-2 text-3xl font-bold text-white">Segnale perso</h1>
        <p className="mt-3 max-w-md text-sm text-slate-300">
          Le coordinate dimensionali richieste non corrispondono a nessun potere o
          luogo registrato in Aura Nexus.
        </p>
        <Link
          href="/potere"
          className="mt-6 inline-flex items-center gap-2 rounded-full border border-sky-400/50 bg-sky-500/15 px-5 py-2.5 text-sm font-medium text-sky-200 transition hover:bg-sky-500/25"
        >
          <ArrowLeft className="h-4 w-4" />
          Torna a Potere
        </Link>
      </div>
    </section>
  );
}
