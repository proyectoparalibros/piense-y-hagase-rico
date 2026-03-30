"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { LIBRO_PIENSE } from "@/lib/libros/piense-hagase-rico";

const LIBRO_PATH = `/libro/${LIBRO_PIENSE.slug}`;

function FloatingChatButtonInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const onChatTab =
    pathname === LIBRO_PATH && searchParams.get("tab") === "chat";

  if (onChatTab) return null;

  return (
    <Link
      href={`${LIBRO_PATH}?tab=chat`}
      className="font-libro-ui fixed bottom-24 right-5 z-[60] flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-b from-[#e8c547] to-[#a67c00] text-2xl text-[#1a1408] shadow-[0_12px_44px_-8px_rgba(212,175,55,0.5)] ring-2 ring-amber-400/40 transition hover:brightness-110 hover:shadow-[0_14px_48px_-6px_rgba(212,175,55,0.45)] active:scale-95 sm:bottom-28 sm:right-8"
      aria-label="Abrir chat con el autor"
      title="Chat"
    >
      <span aria-hidden>💬</span>
    </Link>
  );
}

export function FloatingChatButton() {
  return (
    <Suspense fallback={null}>
      <FloatingChatButtonInner />
    </Suspense>
  );
}
