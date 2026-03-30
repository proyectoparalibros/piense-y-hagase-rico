-- Activar un PIN (ejecutar en Supabase → SQL Editor).
-- El valor en `pin` va sin guión, como en la app (8 caracteres).

update public.usuarios_pin
set activo = true
where pin = 'A4R72N8Q';

-- Si no sabes cómo está guardado, cubre ambas formas:
-- update public.usuarios_pin
-- set activo = true
-- where pin in ('A4R72N8Q', 'A4R7-2N8Q');
