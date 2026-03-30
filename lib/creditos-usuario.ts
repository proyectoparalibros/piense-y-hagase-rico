import type { SupabaseClient } from "@supabase/supabase-js";

function isUniqueViolation(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  if (err.code === "23505") return true;
  return /duplicate key|unique constraint/i.test(err.message ?? "");
}

/**
 * Saldo en `creditos_usuarios` (user_id = id de `usuarios_pin`).
 * Si no hay fila, se inserta copiando `usuarios_pin.creditos` (sin upsert/ON CONFLICT).
 */
export async function obtenerCreditosUsuario(
  db: SupabaseClient,
  userId: string
): Promise<{ creditos: number; error: string | null }> {
  const { data: cu, error: e1 } = await db
    .from("creditos_usuarios")
    .select("creditos")
    .eq("user_id", userId)
    .maybeSingle();

  if (e1) return { creditos: 0, error: e1.message };
  if (cu && typeof cu.creditos === "number") {
    return { creditos: cu.creditos, error: null };
  }

  const { data: pin, error: e2 } = await db
    .from("usuarios_pin")
    .select("creditos")
    .eq("id", userId)
    .maybeSingle();

  if (e2 || !pin) return { creditos: 0, error: e2?.message ?? "Usuario no encontrado" };
  const c = pin.creditos ?? 0;
  const now = new Date().toISOString();

  const { error: insErr } = await db.from("creditos_usuarios").insert({
    user_id: userId,
    creditos: c,
    actualizado_at: now,
  });

  if (!insErr) {
    return { creditos: c, error: null };
  }

  if (isUniqueViolation(insErr)) {
    const { data: again, error: e3 } = await db
      .from("creditos_usuarios")
      .select("creditos")
      .eq("user_id", userId)
      .maybeSingle();
    if (e3) return { creditos: 0, error: e3.message };
    if (again && typeof again.creditos === "number") {
      return { creditos: again.creditos, error: null };
    }
  }

  return { creditos: 0, error: insErr.message };
}

export async function descontarUnCredito(
  db: SupabaseClient,
  userId: string
): Promise<{ restantes: number; error: string | null }> {
  const { creditos, error: e0 } = await obtenerCreditosUsuario(db, userId);
  if (e0) return { restantes: 0, error: e0 };
  if (creditos <= 0) return { restantes: 0, error: "sin_creditos" };

  const nuevo = creditos - 1;
  const now = new Date().toISOString();

  const { error: upErr } = await db
    .from("creditos_usuarios")
    .update({ creditos: nuevo, actualizado_at: now })
    .eq("user_id", userId);

  if (upErr) return { restantes: creditos, error: upErr.message };

  const { data: row, error: selErr } = await db
    .from("creditos_usuarios")
    .select("creditos")
    .eq("user_id", userId)
    .maybeSingle();

  if (!selErr && row && typeof row.creditos === "number") {
    return { restantes: row.creditos, error: null };
  }

  const { error: insErr } = await db.from("creditos_usuarios").insert({
    user_id: userId,
    creditos: nuevo,
    actualizado_at: now,
  });

  if (!insErr) {
    return { restantes: nuevo, error: null };
  }

  if (isUniqueViolation(insErr)) {
    const { data: r2 } = await db
      .from("creditos_usuarios")
      .select("creditos")
      .eq("user_id", userId)
      .maybeSingle();
    if (r2 && typeof r2.creditos === "number") {
      return { restantes: r2.creditos, error: null };
    }
  }

  return { restantes: creditos, error: insErr.message };
}
