-- manifest: reconstrói as três CHECKs de canal com a lista inteira (web, chat_externo, telegram, webchat e tiktok), porque a 9471 (chat no site) e a 9520 (TikTok), do upstream, reconstruíram as constraints sem os valores `web` e `chat_externo` deste fork — mesma classe da 9110 com a 9342.
--
-- Duas cadeias de migrations chegaram às mesmas constraints por caminhos diferentes:
--
--   · 8804 (canal web do InterSuite) e 9109 (chat externo), deste fork, puseram `web` e
--     `chat_externo` em `channel_sessions_provider_check`, `channel_sessions_provider_ref_check`
--     e (a 8804) em `conversations_channel_check`.
--   · 9471 (chat no site, upstream) reconstruiu `channel_sessions_provider_check` e
--     `channel_sessions_provider_ref_check` a partir do estado que ENXERGAVA, sem os dois
--     valores do fork; e a 9520 (TikTok, upstream) fez o mesmo em `conversations_channel_check`,
--     sem `web`.
--
-- Quem aplica as migrations em ordem (`supabase db push`) acabaria com a ÚLTIMA delas, que
-- recusa o que o fork aceita (23514 em silêncio, porque quem grava captura e segue). O
-- baseline.sql já tem a união nos blocos canônicos (um bloco por constraint); esta migration
-- traz a cadeia para o mesmo lugar. Nenhum lado errou: no upstream sozinho a 9471 e a 9520 não
-- removem nada. É um forward-fix: nenhuma migration aplicada é editada, e a lista é um
-- SUPERCONJUNTO de qualquer uma que já esteve em vigor, então nenhuma linha existente passa a violar.

alter table public.conversations drop constraint if exists conversations_channel_check;
alter table public.conversations add constraint conversations_channel_check
  check (channel in ('whatsapp', 'instagram', 'facebook', 'web', 'telegram', 'webchat', 'tiktok'));

alter table public.channel_sessions drop constraint if exists channel_sessions_provider_check;
alter table public.channel_sessions add constraint channel_sessions_provider_check
  check (provider = any (array['waha'::text, 'meta_cloud'::text, 'zernio'::text, 'wacalls'::text, 'zernio_social'::text, 'datafy'::text, 'web'::text, 'chat_externo'::text, 'telegram'::text, 'webchat'::text]));

alter table public.channel_sessions drop constraint if exists channel_sessions_provider_ref_check;
alter table public.channel_sessions add constraint channel_sessions_provider_ref_check check (
  (provider = 'waha'       and waha_session_name    is not null) or
  (provider = 'meta_cloud' and meta_phone_number_id is not null) or
  (provider in ('zernio', 'zernio_social') and zernio_account_id is not null) or
  (provider = 'wacalls'    and wacalls_session_id    is not null) or
  (provider = 'datafy'     and datafy_phone_number_id is not null) or
  (provider = 'web'        and web_widget_id          is not null) or
  (provider = 'chat_externo' and chat_externo_ref     is not null) or
  (provider = 'telegram'   and telegram_bot_id      is not null) or
  (provider = 'webchat'    and webchat_public_key   is not null)
);
