import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { DEMO_PIN, DEMO_USER_ID } from "@/lib/demo-acceso";
import { normalizePin } from "@/lib/pin";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

const supabase =
  url && serviceKey
    ? createClient(url, serviceKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;

export async function POST(req: NextRequest) {
  let body: { pin?: string };
  try {
    body = (await req.json()) as { pin?: string };
  } catch {
    return NextResponse.json({ valido: false, error: "PIN requerido" }, { status: 400 });
  }

  const raw = typeof body.pin === "string" ? body.pin : "";
  const pin = normalizePin(raw);

  if (!pin) {
    return NextResponse.json({ valido: false, error: "PIN requerido" }, { status: 400 });
  }

  if (pin === DEMO_PIN) {
    return NextResponse.json({
      valido: true,
      primer_acceso: false,
      user_id: DEMO_USER_ID,
      nombre: "Demo",
      email: null,
      slug: "piense-hagase-rico",
      creditos: 999,
    });
  }

  if (!supabase) {
    return NextResponse.json(
      {
        valido: false,
        error:
          "Falta configuración de Supabase en .env.local (NEXT_PUBLIC_SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY).",
      },
      { status: 503 }
    );
  }

  const conGuion =
    pin.length === 8 ? `${pin.slice(0, 4)}-${pin.slice(4)}` : pin;

  const { data: rows, error } = await supabase
    .from("usuarios_pin")
    .select("*")
    .in("pin", [pin, conGuion])
    .eq("activo", true);

  if (error) {
    return NextResponse.json(
      { valido: false, error: error.message || "PIN inválido" },
      { status: 500 }
    );
  }

  const data =
    rows?.find((r) => normalizePin(String(r.pin ?? "")) === pin) ?? rows?.[0] ?? null;

  if (!data) {
    return NextResponse.json({ valido: false, error: "PIN inválido" });
  }

  await supabase
    .from("usuarios_pin")
    .update({ ultimo_acceso: new Date().toISOString() })
    .eq("id", data.id);

  return NextResponse.json({
    valido: true,
    primer_acceso: !data.perfil_creado,
    user_id: data.id,
    nombre: data.nombre,
    email: data.email,
    slug: data.slug,
    creditos: data.creditos ?? 0,
  });
}
