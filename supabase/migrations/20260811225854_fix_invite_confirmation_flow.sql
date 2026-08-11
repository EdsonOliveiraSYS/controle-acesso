create or replace function public.get_pending_invite(p_codigo text)
returns table (
  codigo text,
  email text,
  nome text,
  role text,
  portaria_id uuid,
  portaria_nome text,
  unidade_id uuid,
  expira_em timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    c.codigo,
    c.email,
    c.nome,
    c.role,
    c.portaria_id,
    c.portaria_nome,
    c.unidade_id,
    c.expira_em
  from public.convites as c
  where c.codigo = p_codigo
    and c.status = 'pendente'
    and c.expira_em > now()
  limit 1;
$$;

revoke all on function public.get_pending_invite(text) from public;
grant execute on function public.get_pending_invite(text) to anon, authenticated;

create or replace function public.claim_invite(p_codigo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_user_email text;
  v_invite public.convites%rowtype;
  v_plano text;
begin
  if v_user_id is null then
    raise exception 'authentication required';
  end if;

  if exists (select 1 from public.portarias where id = v_user_id) then
    return;
  end if;

  select email into v_user_email
  from auth.users
  where id = v_user_id;

  select * into v_invite
  from public.convites
  where codigo = p_codigo
    and status = 'pendente'
    and expira_em > now()
  for update;

  if not found then
    raise exception 'invalid or expired invitation';
  end if;

  if lower(v_invite.email) <> lower(v_user_email) then
    raise exception 'invitation email does not match authenticated user';
  end if;

  if v_invite.role not in ('portaria', 'operador', 'validacoes') then
    raise exception 'invalid invitation role';
  end if;

  select plano into v_plano
  from public.portarias
  where id = v_invite.portaria_id;

  if not found then
    raise exception 'invitation portaria does not exist';
  end if;

  insert into public.portarias (
    id,
    nome,
    email,
    tipo,
    portaria_id,
    unidade_id,
    plano,
    codigo
  ) values (
    v_user_id,
    v_invite.nome,
    v_user_email,
    v_invite.role,
    v_invite.portaria_id,
    v_invite.unidade_id,
    coalesce(v_plano, 'basico'),
    'USR_' || upper(substr(replace(v_user_id::text, '-', ''), 1, 12))
  );

  update public.convites
  set status = 'usado',
      usado_em = now(),
      updated_at = now()
  where id = v_invite.id;
end;
$$;

revoke all on function public.claim_invite(text) from public, anon;
grant execute on function public.claim_invite(text) to authenticated;

drop policy if exists convites_select on public.convites;
drop policy if exists convites_update on public.convites;

create policy convites_select
on public.convites
for select
to authenticated
using (criado_por = (select auth.uid()) or is_admin());

create policy convites_update
on public.convites
for update
to authenticated
using (criado_por = (select auth.uid()) or is_admin())
with check (criado_por = (select auth.uid()) or is_admin());
