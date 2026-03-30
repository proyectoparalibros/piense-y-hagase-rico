import { NextResponse } from "next/server";
import { obtenerCreditosUsuario } from "@/lib/creditos-usuario";
import { getSupabaseAdmin } from "@/lib/supabase";
import { normalizePin } from "@/lib/pin";

export async function POST(req: Request) {
  const db = getSupabaseAdmin();
  if (!db) {
    return NextResponse.json(
      { ok: false, error: "Servidor sin base de datos configurada." },
      { status: 503 }
    );
  }

  const body = await req.json().catch(() => ({}));
  const userId = typeof body.user_id === "string" ? body.user_id.trim() : "";
  const nombreRaw = typeof body.nombre === "string" ? body.nombre.trim() : "";
  const emailRaw = typeof body.email === "string" ? body.email.trim() : "";
  const pinRaw = typeof body.pin === "string" ? body.pin : "";
  const pin = normalizePin(pinRaw);

  if (!userId) {
    return NextResponse.json(
      { ok: false, error: "user_id requerido" },
      { status: 400 }
    );
  }
  if (!nombreRaw || nombreRaw.length < 2) {
    return NextResponse.json(
      { ok: false, error: "Indica tu nombre (al menos 2 caracteres)." },
      { status: 400 }
    );
  }
  if (!emailRaw || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailRaw)) {
    return NextResponse.json(
      { ok: false, error: "Indica un email válido." },
      { status: 400 }
    );
  }
  if (pin.length !== 8) {
    return NextResponse.json(
      { ok: false, error: "PIN inválido. Vuelve a acceder con tu código." },
      { status: 400 }
    );
  }

  const { data: row, error: fetchErr } = await db
    .from("usuarios_pin")
    .select("id, pin, slug, activo, perfil_creado")
    .eq("id", userId)
    .maybeSingle();

  if (fetchErr) {
    return NextResponse.json(
      { ok: false, error: fetchErr.message },
      { status: 500 }
    );
  }
  if (!row || !row.activo) {
    return NextResponse.json(
      { ok: false, error: "Acceso no válido." },
      { status: 403 }
    );
  }
  if (normalizePin(row.pin) !== pin) {
    return NextResponse.json(
      { ok: false, error: "El PIN no coincide con esta sesión." },
      { status: 403 }
    );
  }
  if (row.perfil_creado === true) {
    return NextResponse.json(
      { ok: false, error: "Este perfil ya fue creado. Entra con tu PIN." },
      { status: 400 }
    );
  }

  const now = new Date().toISOString();
  const { error: upErr } = await db
    .from("usuarios_pin")
    .update({
      nombre: nombreRaw,
      email: emailRaw,
      perfil_creado: true,
      ultimo_acceso: now,
    })
    .eq("id", userId);

  if (upErr) {
    return NextResponse.json(
      { ok: false, error: upErr.message },
      { status: 500 }
    );
  }

  const { creditos, error: cErr } = await obtenerCreditosUsuario(db, userId);
  if (cErr) {
    return NextResponse.json(
      { ok: false, error: cErr },
      { status: 500 }
    );
  }

  return NextResponse.json({
    ok: true,
    user_id: userId,
    nombre: nombreRaw,
    email: emailRaw,
    slug: row.slug,
    creditos,
  });
}
