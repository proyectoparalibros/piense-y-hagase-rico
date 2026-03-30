-- Ejecutar en Supabase SQL Editor (una vez).
-- Perfil por PIN + saldo de créditos en tabla dedicada.

alter table public.usuarios_pin
  add column if not exists perfil_creado boolean not null default false;

-- Usuarios que ya tenían nombre o email cuentan como perfil creado
update public.usuarios_pin
set perfil_creado = true
where perfil_creado = false
  and (
    (nombre is not null and trim(nombre) <> '')
    or (email is not null and trim(email) <> '')
  );

create table if not exists public.creditos_usuarios (
  user_id uuid primary key references public.usuarios_pin (id) on delete cascade,
  creditos integer not null default 0 check (creditos >= 0),
  actualizado_at timestamptz not null default now()
);

create index if not exists creditos_usuarios_user_idx on public.creditos_usuarios (user_id);

insert into public.creditos_usuarios (user_id, creditos, actualizado_at)
select id, creditos, now()
from public.usuarios_pin
on conflict (user_id) do nothing;

alter table public.creditos_usuarios enable row level security;

comment on table public.creditos_usuarios is 'Saldo de créditos por usuario (user_id = usuarios_pin.id).';
