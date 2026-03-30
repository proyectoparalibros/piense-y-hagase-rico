"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/**
 * Acceso simulado: cualquier PIN o vacío + "Entrar" lleva al área del libro.
 */
export default function AccesoPage() {
  const router = useRouter();
  const [pin, setPin] = useState("");

  const entrar = () => {
    router.push("/libro/leer");
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-12">
      <div className="rounded-xl border border-neutral-200 bg-white p-8 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
          ebook live
        </p>
        <h1 className="mt-2 text-2xl font-semibold text-neutral-900">
          Acceso al libro
        </h1>
        <p className="mt-2 text-sm text-neutral-600">
          Introduce un PIN (simulado) o déjalo vacío y pulsa Entrar.
        </p>

        <label htmlFor="pin" className="mt-6 block text-sm font-medium text-neutral-700">
          PIN
        </label>
        <input
          id="pin"
          type="text"
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && entrar()}
          placeholder="Ej. 12345678"
          className="mt-2 w-full rounded-lg border border-neutral-300 px-3 py-2 text-neutral-900 outline-none ring-blue-500 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
          autoComplete="off"
        />

        <button
          type="button"
          onClick={entrar}
          className="mt-6 w-full rounded-lg bg-blue-600 py-3 text-sm font-semibold text-white transition hover:bg-blue-700"
        >
          Entrar
        </button>
      </div>
    </div>
  );
}
