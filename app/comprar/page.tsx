import Link from "next/link";

export default function ComprarPage() {
  return (
    <div className="font-libro-ui min-h-screen bg-gradient-to-b from-[#0a0a0a] via-[#0f0f0f] to-[#0a0a0a] px-6 py-16 text-[#ececec]">
      <div className="mx-auto max-w-lg">
        <p className="text-center text-[10px] font-semibold uppercase tracking-[0.4em] text-[#d4af37]">
          ebook live
        </p>
        <h1 className="font-libro-display mt-3 text-center text-3xl font-semibold tracking-tight text-[#f5f5f5] sm:text-4xl">
          Consigue tu PIN de acceso
        </h1>
        <p className="mt-4 text-center text-sm leading-relaxed text-[#888]">
          El acceso al libro y a la mentoría por chat se activa con un código personal de 8
          dígitos. Aquí podrás enlazar tu pasarela de pago (Stripe, Hotmart, etc.) o los datos
          para comprar por WhatsApp o correo.
        </p>

        <div className="mt-10 rounded-3xl border border-amber-900/35 bg-[#141414]/95 p-8 shadow-[0_28px_80px_-32px_rgba(0,0,0,0.6)]">
          <p className="text-sm font-medium text-[#d4d4d4]">
            Próximamente: botón de compra o enlace directo.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-[#888]">
            Sustituye este bloque por tu enlace real de venta. Mientras tanto, quien ya tenga
            PIN puede entrar en{" "}
            <Link href="/acceso" className="font-semibold text-[#d4af37] underline decoration-[#d4af37]/40">
              PIN de acceso
            </Link>
            .
          </p>
        </div>

        <div className="mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
          <Link
            href="/acceso"
            className="inline-flex w-full items-center justify-center rounded-2xl bg-gradient-to-b from-[#e8c547] to-[#a67c00] px-8 py-4 text-sm font-semibold text-[#1a1408] shadow-[0_16px_44px_-12px_rgba(212,175,55,0.4)] transition hover:brightness-110 sm:w-auto"
          >
            Ya tengo PIN — entrar
          </Link>
          <Link
            href="/"
            className="text-sm font-medium text-[#666] underline decoration-[#555] underline-offset-2 hover:text-[#a8a8a8]"
          >
            Volver al inicio
          </Link>
        </div>
      </div>
    </div>
  );
}
