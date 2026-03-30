import Link from "next/link";
import { BookNav } from "@/components/book-nav";

export default function LibroLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="flex min-h-screen flex-col bg-neutral-100">
      <header className="border-b border-neutral-200 bg-white px-4 py-4">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-neutral-500">
              ebook live
            </p>
            <p className="text-lg font-semibold text-neutral-900">
              Piense y Hágase Rico
            </p>
          </div>
          <Link
            href="/acceso"
            className="shrink-0 text-sm font-medium text-blue-600 hover:underline"
          >
            Salir
          </Link>
        </div>
      </header>
      <BookNav />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6">{children}</main>
    </div>
  );
}
