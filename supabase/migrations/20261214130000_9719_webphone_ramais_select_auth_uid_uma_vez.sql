-- manifest: a policy `user_webphone_ramais_select` (webphone, deste fork) passa a chamar `(select auth.uid())` em vez de `auth.uid()` solto, para o Postgres avaliar uma vez por consulta — régua `rls-auth-uid-uma-vez-por-consulta` do upstream. Mesmo comportamento, só o plano muda.
--
-- Forward-fix: a 8801 (aplicada) criou a policy com `user_id = auth.uid()`. Reescrevê-la aqui, idempotente,
-- não altera quem lê o quê: a própria linha do usuário ou, para admin, as da organização.

drop policy if exists user_webphone_ramais_select on public.user_webphone_ramais;
create policy user_webphone_ramais_select on public.user_webphone_ramais
  for select using (
    organization_id in (select public.fn_user_org_ids())
    and (user_id = (select auth.uid()) or public.fn_role_at_least(organization_id, 'admin'))
  );
