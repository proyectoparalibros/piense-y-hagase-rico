import { NextRequest, NextResponse } from "next/server";
import { isDemoUserId } from "@/lib/demo-acceso";
import { obtenerCreditosUsuario } from "@/lib/creditos-usuario";
import { getSupabaseAdmin } from "@/lib/supabase";

/** `user_id` = id de fila en `usuarios_pin` (saldo en `creditos_usuarios`). */
export async function POST(req: NextRequest) {
  const { user_id } = await req.json();

  if (!user_id) return NextResponse.json({ error: "user_id requerido" }, { status: 400 });

  if (isDemoUserId(user_id)) {
    return NextResponse.json({ creditos: 999 });
  }

  const db = getSupabaseAdmin();
  if (!db) {
    return NextResponse.json(
      { error: "Servidor sin base de datos configurada." },
      { status: 503 }
    );
  }

  const { data: pin, error: e1 } = await db
    .from("usuarios_pin")
    .select("activo")
    .eq("id", user_id)
    .maybeSingle();

  if (e1) {
    return NextResponse.json({ error: e1.message }, { status: 500 });
  }

  if (!pin || !pin.activo) {
    return NextResponse.json({ creditos: 0 });
  }

  const { creditos, error: e2 } = await obtenerCreditosUsuario(db, user_id);
  if (e2) {
    return NextResponse.json({ error: e2 }, { status: 500 });
  }

  return NextResponse.json({ creditos });
}
