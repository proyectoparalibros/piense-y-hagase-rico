/** PIN de prueba: acceso local sin fila en Supabase. */
export const DEMO_PIN = "12345678";

/** UUID fijo para `user_id` en localStorage cuando se usa el PIN demo. */
export const DEMO_USER_ID = "00000000-0000-4000-8000-00000000d300";

export function isDemoUserId(userId: unknown): boolean {
  return typeof userId === "string" && userId === DEMO_USER_ID;
}
