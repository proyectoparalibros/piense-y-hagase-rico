import { NextRequest, NextResponse } from "next/server";
import { isDemoUserId } from "@/lib/demo-acceso";
import { descontarUnCredito, obtenerCreditosUsuario } from "@/lib/creditos-usuario";
import { LIBRO_PIENSE } from "@/lib/libros/piense-hagase-rico";
import { getSupabaseAdmin } from "@/lib/supabase";

export async function POST(req: NextRequest) {
  const { mensaje, slug, historial = [], user_id } = await req.json();

  if (!user_id) {
    return NextResponse.json({ error: "user_id requerido" }, { status: 400 });
  }

  const libro = slug === LIBRO_PIENSE.slug ? LIBRO_PIENSE : null;
  if (!libro) {
    return NextResponse.json({ error: "Libro no encontrado" }, { status: 404 });
  }

  const demo = isDemoUserId(user_id);

  const db = demo ? null : getSupabaseAdmin();
  if (!demo && !db) {
    return NextResponse.json(
      { error: "Servidor sin base de datos configurada." },
      { status: 503 }
    );
  }

  if (!demo && db) {
  const { data: pinRow, error: pinErr } = await db
    .from("usuarios_pin")
    .select("activo, slug")
    .eq("id", user_id)
    .maybeSingle();

  if (pinErr) {
    return NextResponse.json({ error: pinErr.message }, { status: 500 });
  }

  if (!pinRow || !pinRow.activo) {
    return NextResponse.json({ error: "PIN inválido o inactivo" }, { status: 403 });
  }

  if (pinRow.slug !== slug) {
    return NextResponse.json(
      { error: "Este acceso no incluye este libro" },
      { status: 403 }
    );
  }

  const { creditos, error: credErr } = await obtenerCreditosUsuario(db, user_id);
  if (credErr) {
    return NextResponse.json({ error: credErr }, { status: 500 });
  }
  if (creditos <= 0) {
    return NextResponse.json({ error: "sin_creditos" }, { status: 403 });
  }
  }

  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "Falta GROQ_API_KEY. Coloca .env.local en la raíz del proyecto con GROQ_API_KEY=gsk_... sin comillas, y reinicia el servidor.",
      },
      { status: 500 }
    );
  }

  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "llama-3.3-70b-versatile",
      messages: [
        { role: "system", content: libro.system_prompt },
        ...(Array.isArray(historial) ? historial : []),
        { role: "user", content: mensaje },
      ],
      max_tokens: 500,
      temperature: 0.7,
    }),
  });

  const data = (await response.json()) as {
    choices?: { message?: { content?: string } }[];
    error?: { message?: string };
  };

  if (!response.ok) {
    const msg =
      data?.error?.message ??
      `Groq respondió ${response.status}. Revisa la clave y el modelo en console.groq.com.`;
    return NextResponse.json({ error: msg }, { status: response.status >= 500 ? 502 : response.status });
  }

  const respuesta = data.choices?.[0]?.message?.content?.trim();
  if (!respuesta) {
    return NextResponse.json(
      { error: "El modelo no devolvió texto. Revisa el modelo o la respuesta en la consola de Groq." },
      { status: 502 }
    );
  }

  if (demo) {
    return NextResponse.json({ respuesta, creditos_restantes: 999 });
  }

  const { restantes, error: descErr } = await descontarUnCredito(db!, user_id);
  if (descErr) {
    return NextResponse.json(
      { error: descErr === "sin_creditos" ? "sin_creditos" : descErr },
      { status: descErr === "sin_creditos" ? 403 : 500 }
    );
  }

  return NextResponse.json({ respuesta, creditos_restantes: restantes });
}
