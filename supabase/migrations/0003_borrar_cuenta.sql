-- Ley 1581: el titular puede borrar su cuenta y todos sus datos.
-- Al borrar auth.users se borra en cascada usuario → perfil, rutinas, sesiones, registros, avisos.

-- Si un autor borra su cuenta, las rutinas que armó para otros (v2: entrenador) no se bloquean.
alter table public.rutina drop constraint rutina_autor_id_fkey;
alter table public.rutina add constraint rutina_autor_id_fkey
  foreign key (autor_id) references public.usuario(id) on delete set null;

-- Solo borra la cuenta de quien la llama (auth.uid()); nunca la de otra persona.
create or replace function public.borrar_mi_cuenta()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'Se necesita una sesión iniciada';
  end if;
  delete from auth.users where id = uid;
end;
$$;

revoke execute on function public.borrar_mi_cuenta() from public, anon;
grant execute on function public.borrar_mi_cuenta() to authenticated;
