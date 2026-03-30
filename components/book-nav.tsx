"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/libro/leer", label: "Leer" },
  { href: "/libro/audiobook", label: "Audiolibro" },
  { href: "/libro/resumen", label: "Resumen" },
  { href: "/libro/chat", label: "Chat" },
  { href: "/libro/workbook", label: "Workbook" },
] as const;

export function BookNav() {
  const pathname = usePathname();

  return (
    <nav
      className="flex flex-wrap gap-2 border-b border-neutral-200 bg-white px-4 py-3"
      aria-label="Secciones del libro"
    >
      {TABS.map(({ href, label }) => {
        const active = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            className={[
              "rounded-full px-4 py-2 text-sm font-medium transition",
              active
                ? "bg-blue-600 text-white shadow-sm"
                : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200",
            ].join(" ")}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
