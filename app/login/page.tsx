import { redirect } from "next/navigation";

/**
 * Rutas antiguas apuntaban a /login. Redirige al flujo actual (PIN en /acceso).
 */
function mergePathAndTab(redirectPath: string, tab: string): string {
  if (!redirectPath.startsWith("/")) return redirectPath;
  const q = redirectPath.indexOf("?");
  const path = q === -1 ? redirectPath : redirectPath.slice(0, q);
  const search = q === -1 ? "" : redirectPath.slice(q + 1);
  const params = new URLSearchParams(search);
  if (tab && !params.has("tab")) {
    params.set("tab", tab);
  }
  const tail = params.toString();
  return tail ? `${path}?${tail}` : path;
}

export default async function LoginLegacyRedirectPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const raw =
    typeof sp.redirect === "string" ? sp.redirect : "";
  const tab = typeof sp.tab === "string" ? sp.tab : "";

  if (raw.startsWith("/")) {
    const merged = mergePathAndTab(raw, tab);
    redirect(`/acceso?redirect=${encodeURIComponent(merged)}`);
  }

  if (tab) {
    const seg =
      {
        leer: "leer",
        audiobook: "audiobook",
        resumen: "resumen",
        chat: "chat",
        workbook: "workbook",
      }[tab] ?? "leer";
    redirect(
      `/acceso?redirect=${encodeURIComponent(`/libro/${seg}`)}`
    );
  }

  redirect("/acceso");
}
