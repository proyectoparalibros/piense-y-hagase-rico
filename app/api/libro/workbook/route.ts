import { NextRequest, NextResponse } from "next/server";
import { isDemoUserId } from "@/lib/demo-acceso";
import {
  LIBRO_PIENSE,
  WORKBOOK_MAX_PREGUNTAS,
  type EstrategiaWorkbook,
  type TurnoWorkbook,
  WORKBOOK_JSON_SYSTEM,
} from "@/lib/libros/piense-hagase-rico";
import { descontarUnCredito, obtenerCreditosUsuario } from "@/lib/creditos-usuario";
import { getSupabaseAdmin } from "@/lib/supabase";

function parseTurnoJson(raw: string): TurnoWorkbook | null {
  let t = raw.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)```$/m.exec(t);
  if (fenced) t = fenced[1].trim();
  try {
    const o = JSON.parse(t) as {
      respuesta?: string;
      estrategias?: unknown;
      mini_test?: string;
    };
    if (typeof o.respuesta !== "string") return null;
    const arr = Array.isArray(o.estrategias) ? o.estrategias : [];
    const estrategias: EstrategiaWorkbook[] = arr
      .filter((e): e is Record<string, unknown> => e !== null && typeof e === "object")
      .map((e) => ({
        titulo: String(e.titulo ?? ""),
        como_hacerlo: String(e.como_hacerlo ?? ""),
      }))
      .filter((e) => e.titulo.length > 0);
    while (estrategias.length < 5) {
      estrategias.push({
        titulo: `Estrategia ${estrategias.length + 1}`,
        como_hacerlo: "Profundiza en lo que escribiste y elige un solo paso para esta semana.",
      });
    }
    const cinco = estrategias.slice(0, 5);
    return {
      respuesta: o.respuesta,
      estrategias: cinco,
      mini_test:
        typeof o.mini_test === "string" && o.mini_test.trim()
          ? o.mini_test.trim()
          : "¿Cuál de estas cinco acciones harás primero en los próximos 7 días?",
    };
  } catch {
    return null;
  }
}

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
          "Falta GROQ_API_KEY. Coloca .env.local en la raíz del proyecto con GROQ_API_KEY=gsk_... y reinicia el servidor.",
      },
      { status: 500 }
    );
  }

  const hist = Array.isArray(historial)
    ? historial.filter(
        (h: { role?: string; content?: string }) =>
          (h.role === "user" || h.role === "assistant") &&
          typeof h.content === "string"
      )
    : [];

  const preguntasPrevias = hist.filter((h: { role: string }) => h.role === "user").length;
  if (preguntasPrevias >= WORKBOOK_MAX_PREGUNTAS) {
    return NextResponse.json(
      {
        error: `Has alcanzado el límite de ${WORKBOOK_MAX_PREGUNTAS} mensajes en el workbook para este principio. Recarga la página para reiniciar.`,
      },
      { status: 400 }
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
        { role: "system", content: WORKBOOK_JSON_SYSTEM },
        ...hist.map((h: { role: string; content: string }) => ({
          role: h.role,
          content: h.content,
        })),
        { role: "user", content: String(mensaje ?? "").trim() },
      ],
      max_tokens: 2200,
      temperature: 0.58,
    }),
  });

  const data = (await response.json()) as {
    choices?: { message?: { content?: string } }[];
    error?: { message?: string };
  };

  if (!response.ok) {
    const msg =
      data?.error?.message ??
      `Groq respondió ${response.status}. Revisa la clave en console.groq.com.`;
    return NextResponse.json({ error: msg }, { status: response.status >= 500 ? 502 : response.status });
  }

  const raw = data.choices?.[0]?.message?.content?.trim();
  if (!raw) {
    return NextResponse.json({ error: "El modelo no devolvió texto." }, { status: 502 });
  }

  const parsed = parseTurnoJson(raw);

  if (demo) {
    if (parsed) {
      return NextResponse.json({
        respuesta: parsed.respuesta,
        estrategias: parsed.estrategias,
        mini_test: parsed.mini_test,
        creditos_restantes: 999,
      });
    }
    return NextResponse.json({
      respuesta: raw,
      estrategias: [] as EstrategiaWorkbook[],
      mini_test: "",
      creditos_restantes: 999,
    });
  }

  const { restantes, error: descErr } = await descontarUnCredito(db!, user_id);
  if (descErr) {
    return NextResponse.json(
      { error: descErr === "sin_creditos" ? "sin_creditos" : descErr },
      { status: descErr === "sin_creditos" ? 403 : 500 }
    );
  }

  if (parsed) {
    return NextResponse.json({
      respuesta: parsed.respuesta,
      estrategias: parsed.estrategias,
      mini_test: parsed.mini_test,
      creditos_restantes: restantes,
    });
  }

  return NextResponse.json({
    respuesta: raw,
    estrategias: [] as EstrategiaWorkbook[],
    mini_test: "",
    creditos_restantes: restantes,
  });
}
