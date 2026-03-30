-- Ejecuta TODO este script en Supabase → SQL Editor → New query → Run
-- (Corrige el error "Could not find the table public.usuarios_pin")

create table if not exists public.usuarios_pin (
  id uuid primary key default gen_random_uuid(),
  pin text not null unique,
  slug text not null default 'piense-hagase-rico',
  creditos integer not null default 20,
  activo boolean not null default true,
  nombre text,
  email text,
  perfil_creado boolean not null default false,
  stripe_id text,
  ultimo_acceso timestamptz,
  creado_at timestamptz not null default now()
);

create index if not exists usuarios_pin_pin_idx on public.usuarios_pin (pin);

-- PIN de prueba: 12345678 (cámbialo o bórralo en producción)
insert into public.usuarios_pin (pin, slug, creditos, activo, nombre, email, perfil_creado)
values ('12345678', 'piense-hagase-rico', 20, true, 'Prueba', 'prueba@ejemplo.com', true)
on conflict (pin) do nothing;

alter table public.usuarios_pin enable row level security;

create table if not exists public.creditos_usuarios (
  user_id uuid primary key references public.usuarios_pin (id) on delete cascade,
  creditos integer not null default 0 check (creditos >= 0),
  actualizado_at timestamptz not null default now()
);

insert into public.creditos_usuarios (user_id, creditos)
select id, creditos from public.usuarios_pin
on conflict (user_id) do nothing;

alter table public.creditos_usuarios enable row level security;

comment on table public.usuarios_pin is 'Accesos por PIN (sin guiones al guardar). perfil_creado tras nombre+email.';
comment on table public.creditos_usuarios is 'Saldo por usuario (user_id = usuarios_pin.id).';
