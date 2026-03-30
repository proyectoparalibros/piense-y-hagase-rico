"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

const LS_USER_ID = "user_id";
const LS_PIN_NOMBRE = "pin_nombre";
const LS_PIN_SLUG = "pin_slug";
const LS_PIN_EMAIL = "pin_email";
const SS_PIN_VERIFICACION = "pin_verificacion_acceso";

function CrearPerfilForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get("redirect") ?? "/libro/leer";

  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const uid = localStorage.getItem(LS_USER_ID);
    const pin = sessionStorage.getItem(SS_PIN_VERIFICACION);
    if (!uid || !pin) {
      router.replace(`/acceso?redirect=${encodeURIComponent(redirectTo)}`);
      return;
    }
    setReady(true);
  }, [router, redirectTo]);

  const enviar = async () => {
    setError(null);
    if (typeof window === "undefined") return;
    const user_id = localStorage.getItem(LS_USER_ID);
    const pin = sessionStorage.getItem(SS_PIN_VERIFICACION);
    if (!user_id || !pin) {
      setError("Sesión incompleta. Vuelve a introducir tu PIN.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/crear-perfil", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id, nombre, email, pin }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        nombre?: string;
        email?: string;
        slug?: string;
        creditos?: number;
      };

      if (!data.ok) {
        setError(data.error ?? "No se pudo guardar el perfil");
        return;
      }

      if (data.nombre) localStorage.setItem(LS_PIN_NOMBRE, data.nombre);
      else localStorage.removeItem(LS_PIN_NOMBRE);
      if (data.email) localStorage.setItem(LS_PIN_EMAIL, data.email);
      else localStorage.removeItem(LS_PIN_EMAIL);
      if (data.slug) localStorage.setItem(LS_PIN_SLUG, data.slug);

      sessionStorage.removeItem(SS_PIN_VERIFICACION);

      const dest = redirectTo.startsWith("/") ? redirectTo : "/libro/leer";
      router.push(dest);
      router.refresh();
    } catch {
      setError("Error de red. Intenta de nuevo.");
    } finally {
      setLoading(false);
    }
  };

  if (!ready) {
    return (
      <div className="font-libro-ui flex min-h-screen items-center justify-center bg-[#0a0a0a] px-6">
        <p className="text-sm text-[#888]">Cargando…</p>
      </div>
    );
  }

  return (
    <div className="font-libro-ui login-hero-wrap relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-5 py-14 sm:px-8">
      <div className="relative z-10 w-full max-w-[440px]">
        <div className="rounded-[1.75rem] border border-amber-800/40 bg-[#141414]/95 p-8 shadow-[0_32px_90px_-28px_rgba(0,0,0,0.65)] backdrop-blur-xl sm:p-10">
          <div className="mb-8 text-center">
            <p className="text-[10px] font-semibold uppercase tracking-[0.42em] text-[#d4af37]/95">
              Tu acceso único
            </p>
            <h1 className="mt-4 font-libro-display text-2xl font-semibold tracking-tight text-[#f0ede4]">
              Crea tu perfil
            </h1>
            <p className="mx-auto mt-2 max-w-[320px] text-[0.9rem] leading-relaxed text-[#888]">
              Asociamos tu PIN a un nombre y un email para tu experiencia en el libro.
            </p>
          </div>

          <div className="space-y-4 text-left">
            <div>
              <label
                htmlFor="nombre"
                className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#888]"
              >
                Nombre
              </label>
              <input
                id="nombre"
                type="text"
                autoComplete="name"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                className="w-full rounded-2xl border border-amber-800/35 bg-[#0a0a0a]/90 px-4 py-3 text-[#ececec] outline-none transition focus:border-[#d4af37]/45 focus:bg-[#141414] focus:ring-2 focus:ring-[#d4af37]/12"
                placeholder="Tu nombre o cómo quieres que te llame el mentor"
              />
            </div>
            <div>
              <label
                htmlFor="email"
                className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#888]"
              >
                Email
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-2xl border border-amber-800/35 bg-[#0a0a0a]/90 px-4 py-3 text-[#ececec] outline-none transition focus:border-[#d4af37]/45 focus:bg-[#141414] focus:ring-2 focus:ring-[#d4af37]/12"
                placeholder="correo@ejemplo.com"
              />
            </div>
          </div>

          {error && (
            <p className="mt-5 rounded-2xl border border-red-900/50 bg-red-950/70 px-4 py-3 text-center text-sm leading-snug text-red-200">
              {error}
            </p>
          )}

          <button
            type="button"
            disabled={loading || nombre.trim().length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())}
            onClick={() => void enviar()}
            className="mt-8 w-full rounded-2xl bg-gradient-to-b from-[#e8c547] to-[#a67c00] py-4 text-sm font-semibold text-[#1a1408] shadow-[0_12px_36px_-8px_rgba(212,175,55,0.45)] transition hover:brightness-[1.05] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-45"
          >
            {loading ? "Guardando…" : "Continuar al libro"}
          </button>

          <p className="mt-6 text-center text-sm text-[#888]">
            <Link href="/acceso" className="font-semibold text-[#d4af37] underline underline-offset-2 hover:text-[#f5e6b3]">
              Volver al PIN
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default function CrearPerfilPage() {
  return (
    <Suspense
      fallback={
        <div className="font-libro-ui flex min-h-screen items-center justify-center bg-[#0a0a0a]">
          <p className="text-sm text-[#888]">Cargando…</p>
        </div>
      }
    >
      <CrearPerfilForm />
    </Suspense>
  );
}
