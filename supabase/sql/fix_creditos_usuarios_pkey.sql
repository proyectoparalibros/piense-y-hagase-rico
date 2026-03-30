-- Si la tabla existe pero sin PRIMARY KEY en user_id, Postgres falla con
-- "no unique or exclusion constraint matching the ON CONFLICT specification"
-- al usar upsert. Opcional: añade la PK (solo si falta).

do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'creditos_usuarios'
  ) and not exists (
    select 1 from pg_constraint c
    join pg_class t on c.conrelid = t.oid
    where t.relname = 'creditos_usuarios'
      and c.contype = 'p'
  ) then
    alter table public.creditos_usuarios add primary key (user_id);
  end if;
end $$;
