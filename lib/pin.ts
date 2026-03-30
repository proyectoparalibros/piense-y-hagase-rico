/** Sin guión: A–Z y 0–9, mayúsculas, máximo 8 caracteres. */
export function normalizePin(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 8);
}

/** Genera 8 dígitos aleatorios (uso admin / pruebas). */
export function randomPinDigits(): string {
  let s = "";
  for (let i = 0; i < 8; i++) {
    s += Math.floor(Math.random() * 10).toString();
  }
  return s;
}

/**
 * Formato XXXX-XXXX: mayúsculas, solo letras y números;
 * el guión se inserta automáticamente tras el 4.º carácter o puede escribirse.
 */
export function formatPinInput(raw: string): string {
  const core = normalizePin(raw);
  if (core.length <= 4) return core;
  return `${core.slice(0, 4)}-${core.slice(4)}`;
}
