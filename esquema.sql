-- ============================================================
--  BBOXING · estructura de la base de datos
--  Pegar TODO esto en Supabase → SQL Editor → New query → Run
--  Se puede volver a correr sin romper nada.
-- ============================================================


-- ------------------------------------------------------------
--  1. PERFILES: qué es cada persona que inicia sesión
-- ------------------------------------------------------------
create table if not exists public.perfiles (
  id        uuid primary key references auth.users(id) on delete cascade,
  rol       text not null default 'alumno' check (rol in ('admin','staff','alumno')),
  alumno_id text,
  nombre    text,
  creado    timestamptz not null default now()
);

alter table public.perfiles enable row level security;

-- cada usuario nuevo entra como alumno; el rol se sube a mano
create or replace function public.crear_perfil()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.perfiles (id, nombre)
  values (new.id, new.email)
  on conflict (id) do nothing;
  return new;
end
$$;

drop trigger if exists al_crear_usuario on auth.users;
create trigger al_crear_usuario
  after insert on auth.users
  for each row execute function public.crear_perfil();


-- si ya había usuarios creados antes de correr esto, les damos perfil ahora,
-- así el orden en que se hicieron las cosas no importa
insert into public.perfiles (id, nombre)
select id, email from auth.users
on conflict (id) do nothing;


-- ------------------------------------------------------------
--  2. FUNCIONES DE PERMISO
--  Van con security definer para que las políticas no se llamen
--  a sí mismas en círculo al consultar la tabla de perfiles.
-- ------------------------------------------------------------
create or replace function public.es_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select rol from public.perfiles where id = auth.uid()) in ('admin','staff'),
    false
  )
$$;

create or replace function public.mi_alumno()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select alumno_id from public.perfiles where id = auth.uid()
$$;


-- ------------------------------------------------------------
--  3. DOCS: todos los datos del sistema
--  Una fila por registro. 'coll' dice de qué es (socios, pagos,
--  rutinas...) y 'data' guarda el contenido.
-- ------------------------------------------------------------
create table if not exists public.docs (
  coll        text not null,
  id          text not null,
  data        jsonb not null default '{}'::jsonb,
  actualizado timestamptz not null default now(),
  primary key (coll, id)
);

create index if not exists docs_coll_idx  on public.docs (coll);
create index if not exists docs_socio_idx on public.docs ((data->>'socioId'));
create index if not exists docs_dni_idx   on public.docs ((data->>'dni'));

alter table public.docs enable row level security;

create or replace function public.tocar()
returns trigger
language plpgsql
as $$
begin
  new.actualizado = now();
  return new;
end
$$;

drop trigger if exists docs_tocar on public.docs;
create trigger docs_tocar
  before update on public.docs
  for each row execute function public.tocar();


-- ------------------------------------------------------------
--  4. QUIÉN PUEDE VER Y TOCAR QUÉ
-- ------------------------------------------------------------

-- perfiles: cada uno ve el suyo; el personal los ve y edita todos
drop policy if exists perfil_propio on public.perfiles;
create policy perfil_propio on public.perfiles
  for select using (id = auth.uid() or public.es_staff());

drop policy if exists perfil_staff on public.perfiles;
create policy perfil_staff on public.perfiles
  for all using (public.es_staff()) with check (public.es_staff());

-- docs: el personal hace todo
drop policy if exists docs_staff on public.docs;
create policy docs_staff on public.docs
  for all using (public.es_staff()) with check (public.es_staff());

-- docs: el alumno SOLO LEE, y solo si vos lo vinculaste a una ficha.
-- Una cuenta recién creada no ve absolutamente nada hasta que le
-- asignes un alumno_id en su perfil. Nunca puede escribir, ni ver
-- los datos de otros alumnos.
drop policy if exists docs_alumno on public.docs;
create policy docs_alumno on public.docs
  for select using (
    public.mi_alumno() is not null
    and (
      coll in ('rutinas','ejercicios','combos','clases','planes')
      or (coll = 'socios' and id = public.mi_alumno())
      or (coll in ('asignaciones','asistencias','pagos')
          and data->>'socioId' = public.mi_alumno())
    )
  );


-- ------------------------------------------------------------
--  4 bis. PERMISOS DE TABLA
--  Las políticas de arriba deciden QUÉ FILAS ve cada uno, pero
--  antes hay que darle acceso a la tabla al rol con el que entra
--  el navegador. Sin esto la base rechaza la lectura entera.
-- ------------------------------------------------------------
grant usage on schema public to anon, authenticated;

grant select, insert, update, delete on public.docs     to authenticated;
grant select, insert, update, delete on public.perfiles to authenticated;

grant execute on function public.es_staff()  to anon, authenticated;
grant execute on function public.mi_alumno() to anon, authenticated;


-- ------------------------------------------------------------
--  4 ter. RESERVAS DE CLASES
--  El alumno necesita poder anotarse y bajarse solo. Puede ver
--  cuántos hay anotados, pero escribir únicamente lo suyo.
-- ------------------------------------------------------------
-- El alumno ve SOLO sus propias reservas: cuánta gente hay anotada en
-- una clase es información del gimnasio y la ve únicamente el personal.
drop policy if exists reservas_ver on public.docs;
create policy reservas_ver on public.docs
  for select using (coll = 'reservas' and data->>'socioId' = public.mi_alumno());

drop policy if exists reservas_anotarse on public.docs;
create policy reservas_anotarse on public.docs
  for insert with check (coll = 'reservas' and data->>'socioId' = public.mi_alumno());

drop policy if exists reservas_bajarse on public.docs;
create policy reservas_bajarse on public.docs
  for delete using (coll = 'reservas' and data->>'socioId' = public.mi_alumno());


-- ------------------------------------------------------------
--  5. FOTOS DE LOS EJERCICIOS
-- ------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('fotos', 'fotos', true)
on conflict (id) do nothing;

drop policy if exists fotos_ver on storage.objects;
create policy fotos_ver on storage.objects
  for select using (bucket_id = 'fotos');

drop policy if exists fotos_subir on storage.objects;
create policy fotos_subir on storage.objects
  for insert with check (bucket_id = 'fotos' and public.es_staff());

drop policy if exists fotos_borrar on storage.objects;
create policy fotos_borrar on storage.objects
  for delete using (bucket_id = 'fotos' and public.es_staff());


-- ------------------------------------------------------------
--  6. ACTUALIZACIÓN EN VIVO ENTRE DISPOSITIVOS
--  Para que lo que carga recepción aparezca solo en tu celular.
-- ------------------------------------------------------------
do $$
begin
  alter publication supabase_realtime add table public.docs;
exception
  when duplicate_object then null;
  when undefined_object then null;
end
$$;


-- ============================================================
--  LISTO.
--
--  Falta un paso que tenés que hacer DESPUÉS de crear tu usuario
--  desde la pantalla de ingreso del sistema. Volvé acá, cambiá el
--  mail por el tuyo y corré solo estas dos líneas:
--
--     insert into public.perfiles (id, rol, nombre)
--     select id, 'admin', email from auth.users where email = 'tu@mail.com'
--     on conflict (id) do update set rol = 'admin';
--
--  Eso te convierte en administrador. Sin eso entrás como alumno
--  y no ves nada de la administración.
-- ============================================================
