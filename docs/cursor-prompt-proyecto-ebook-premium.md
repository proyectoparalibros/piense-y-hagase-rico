# Prompt maestro — Plataforma editorial premium (ebook live + PIN universal)

**Uso:** copia todo el bloque *“Instrucciones para el agente”* en un chat nuevo de Cursor (o divídelo por fases). Está pensado para que el **sistema de acceso por PIN sea el cimiento del producto desde el primer commit**, no un añadido tardío.

---

## Instrucciones para el agente

### Visión de producto (calidad premium)

Construye una **experiencia editorial viva** en web: aspecto cuidado (tipografía, espaciado, estados vacíos, errores claros), sensación de producto terminado, no de demo. Objetivos:

- **Onboarding por PIN** fluido: el usuario entiende qué es el código, cómo formatearlo y qué pasa después.
- **Un solo “usuario lógico”** por PIN: `user_id` estable (UUID en base de datos) para créditos, chat, workbook e historial.
- **Audiolibro profesional:** un reproductor global que no se corta al navegar; barra mini; salto a tiempo con formato largo (días, horas, minutos, segundos); notas locales opcionales.
- **Mentoría (LLM)** y **workbook** con consumo de créditos coherente y mensajes cuando no hay saldo.
- **Seguridad razonable:** PIN nunca se confía solo en el cliente; las rutas API validan contra Supabase con **service role** solo en servidor.

No improvises “auth después”. El PIN es la **puerta de todas las rutas protegidas** desde el diseño inicial.

---

### Principio rector: PIN desde el principio

1. **Día 1 del proyecto**
   - Define el modelo de datos mínimo: `usuarios_pin` + `creditos_usuarios` (o equivalente).
   - Define variables de entorno: Supabase URL, service role, clave LLM.
   - La **primera pantalla útil** tras el esqueleto puede ser `/acceso` (o `/`) que exige PIN antes de mostrar contenido premium.

2. **Todas las funciones premium pasan por el mismo usuario**
   - `user_id` en cliente = `id` de la fila `usuarios_pin` (UUID).
   - Chat, workbook, verificación de créditos y cualquier “historial” usan **ese** id.
   - No mezclar otro identificador (email como PK, etc.) salvo que sea explícito y documentado.

3. **Rutas y guards**
   - Páginas premium (`/libro/...`, secciones internas): si no hay `user_id` en `localStorage` (o cookie httpOnly si evolucionáis), **redirigir a `/acceso?redirect=...`**.
   - Opcional avanzado: middleware Next.js que redirija; si no, el guard en el layout o página cliente es aceptable.

4. **Flujo de primer acceso vs usuario recurrente**
   - Tras validar PIN, si el perfil no está completo (`perfil_creado` o equivalente), redirigir a **`/crear-perfil`** con `redirect` en query.
   - Guardar el PIN solo en **`sessionStorage`** durante ese paso para revalidar en API al crear perfil (no persistir PIN en `localStorage`).
   - Tras crear perfil: guardar `nombre`, `email`, `slug` en `localStorage` según lo que devuelva la API y limpiar la sesión temporal del PIN.

5. **Formato del PIN en UI**
   - Entrada tipo `XXXX-XXXX`, solo **A–Z y 0–9**, **mayúsculas automáticas**, guión manual o automático al cuarto carácter, `maxLength` coherente con el formato visual.
   - Normalización en servidor (`normalizePin`): quitar no alfanuméricos, mayúsculas, máximo 8 caracteres.
   - En base de datos el PIN puede guardarse igual que el normalizado (sin guión) para evitar ambigüedad; si aceptáis guión, la consulta debe aceptar ambas formas o normalizar solo.

---

### Stack técnico recomendado

| Capa | Elección |
|------|----------|
| Framework | Next.js (App Router), TypeScript |
| Estilo | Tailwind o CSS modules; componentes coherentes (font display + UI) |
| Backend datos | Supabase Postgres (tablas + RLS en tablas públicas si aplica; **API server usa service role** para operaciones sensibles) |
| LLM | API compatible OpenAI (ej. Groq) vía `fetch` en Route Handlers |
| Audio | HTML5 `<audio>` + un único contexto React en el árbol raíz |

---

### Modelo de datos mínimo (Supabase)

**`usuarios_pin`**

- `id` UUID PK, `pin` TEXT UNIQUE (normalizado recomendado), `slug` TEXT (libro asociado), `activo` BOOLEAN, `creditos` INTEGER (legacy o espejo; ver abajo), `nombre` TEXT NULL, `email` TEXT NULL, `perfil_creado` BOOLEAN DEFAULT false, `ultimo_acceso` TIMESTAMPTZ NULL, `creado_at` TIMESTAMPTZ DEFAULT now(), etc.

**`creditos_usuarios`**

- `user_id` UUID PK REFERENCES `usuarios_pin(id)` ON DELETE CASCADE,
- `creditos` INTEGER NOT NULL CHECK (creditos >= 0),
- `actualizado_at` TIMESTAMPTZ.

**Regla:** el saldo de verdad es **`creditos_usuarios`**. Migrar desde `usuarios_pin.creditos` al crear filas.  
**Importante:** Postgres exige **PRIMARY KEY o UNIQUE** en `user_id` para `ON CONFLICT` en upserts; si no está migrado, usar **insert/update con lógica explícita** (sin depender de `ON CONFLICT`.

---

### APIs (contratos sugeridos)

**POST `/api/auth/verificar-pin`**

- Body: `{ pin }`.
- Normalizar PIN; buscar fila activa.
- Actualizar `ultimo_acceso`.
- Respuesta si perfil **no** creado: `valido`, `primer_acceso: true`, `user_id`, `slug`, `creditos` (saldo desde `creditos_usuarios`).
- Respuesta si perfil **creado**: añadir `nombre`, `email`, `primer_acceso: false`, etc.
- Sin filtrar secretos en la respuesta.

**POST `/api/auth/crear-perfil`**

- Body: `user_id`, `nombre`, `email`, `pin` (revalidar que el PIN coincide con el `id`).
- Update: `nombre`, `email`, `perfil_creado = true`, `ultimo_acceso = now()`.
- Respuesta: `ok`, `user_id`, `nombre`, `email`, `slug`, `creditos`.

**POST `/api/creditos/verificar`**

- Body: `user_id`; devuelve `creditos` activo si el usuario existe y está activo.

**POST `/api/libro/chat`** y **POST `/api/libro/workbook`**

- Body: `user_id`, `slug`, `mensaje` (y `historial` si aplica).
- Validar: usuario activo, `slug` coincide con el PIN, saldo > 0 antes de llamar al LLM.
- Tras respuesta exitosa del modelo: **descontar un crédito** en `creditos_usuarios`.
- Errores claros: `sin_creditos`, PIN inválido, libro no incluido.

---

### Audiolibro (arquitectura premium)

1. **Un solo `<audio>` global** en un `Provider` que envuelva `children` en el layout.
2. **No** montar un segundo `<audio>` en la página del libro.
3. Cargar metadata con `preload="metadata"`, `playsInline` para móviles.
4. Usar **`useLayoutEffect`** + ref estable al nodo DOM para enganchar `src` y listeners; no depender solo de que un hijo “pida carga” antes de que exista el nodo.
5. Persistir progreso en `localStorage` (posición, duración, completado).
6. **Mini barra** cuando el usuario sale de la pestaña audiolibro pero el audio sigue cargado/reproduciendo.
7. **Media Session** (título, artista, play/pause, seek ±N s) cuando el navegador lo permita.
8. **Tiempo en pantalla:** formato `Xd Xh Xm Xs` (no solo `m:ss`).
9. **Parser de salto:** aceptar segundos enteros, unidades (`1h 30m 5s`), y notación `h:m:s` / `m:s` (y opcional `d:h:m:s`).
10. **Campo “Ir al tiempo”** + botón + Enter → `seekToSeconds` acotado a `[0, duration]`.
11. **Notas de escucha** opcionales (localStorage) + botón “insertar tiempo actual”.

---

### Workbook y mentoría

- Un **system prompt** que pida estructura JSON (respuesta + 5 estrategias + mini test) para el workbook.
- Parser tolerante a fences ```json ```.
- UI por bloques (principios) con botón “pedir estrategia” que consume crédito.
- Mostrar créditos restantes cerca de las acciones que consumen.

---

### Calidad UX / UI (no negociable en “premium”)

- Estados: carga, error de red, sin créditos, audio 404, perfil pendiente.
- Tipografía: al menos una display + una UI; jerarquía clara en tabs.
- **Accesibilidad básica:** `aria-label` en controles del reproductor, `role` en sliders donde corresponda.
- **Cierre de sesión:** limpiar `localStorage` y `sessionStorage` (incl. claves PIN temporales).
- **No** dejar `alert()` en producción para acciones críticas; preferir feedback en línea.

---

### Seguridad y buenas prácticas

- Service role **solo** en servidor; nunca en cliente.
- Validar siempre `user_id` + pertenencia al libro (`slug`) en cada API que consuma créditos.
- `crear-perfil` debe exigir `pin` que coincida con la fila del `user_id`.
- Rate limiting: opcional (futuro) en rutas de LLM.

---

### Entregables por fases (para el agente)

**Fase 0 — Cimientos**

- Proyecto Next + TS, `.env.example`, SQL de tablas + migración de créditos.
- Pantalla `/acceso` + flujo `verificar-pin` + `crear-perfil` + guardado cliente.
- Layout premium mínimo (header, tipografía).

**Fase 1 — Libro**

- `libro/[slug]` con tabs: leer, audiolibro, resumen, chat, workbook.
- Guard de sesión (sin `user_id` → `/acceso`).

**Fase 2 — Audio**

- `AudioLibroProvider`, mini barra, persistencia, salto de tiempo, formato largo.

**Fase 3 — LLM**

- Chat + workbook con Groq (o similar), descuento de créditos, mensajes de error.

**Fase 4 — Pulido**

- Media Session, textos de ayuda, empty states, revisión móvil.

---

### Criterios de “hecho”

- [ ] Sin PIN válido no se ve contenido premium.
- [ ] Primer acceso obliga a completar perfil antes de usar el libro (o flujo explícito documentado).
- [ ] Un solo audio global; no se corta al cambiar de pestaña.
- [ ] Créditos consistentes en `creditos_usuarios` para chat y workbook.
- [ ] Salto a tiempo y formato `d/h/m/s` funcionando.
- [ ] Build sin errores de TypeScript y sin secretos en cliente.

---

## Nota para el usuario

Este documento vive en `docs/cursor-prompt-proyecto-ebook-premium.md`. Puedes copiarlo entero a otro chat o **acortar** secciones (por ejemplo solo Fase 0 + Fase 1 si primero quieres PIN + libro sin audio).
