"use client";
import { ID_DO_ENCAIXE_DA_CONEXAO_CAIDA } from "@/components/app/ConexaoCaidaBanner";
import { AlertsBell } from "./AlertsBell";
import { AvisoDePropostaEmDestaque } from "./AvisoDePropostaEmDestaque";
import { MobileSidebar } from "./MobileSidebar";
import { TenantSwitcher } from "./TenantSwitcher";
import { UserMenu } from "./UserMenu";
import { SearchTrigger } from "./SearchTrigger";
import { BotaoDoPainelDoModulo, PainelDoModuloProvider } from "@/components/modulo/PainelDoModulo";

export function TopBar() {
  return (
    <PainelDoModuloProvider>
      {/* ⚠️ A PEGADA É DE 64px (`h-16`).

          Inbox, Funis e Casos calculam a própria altura como `100dvh - 4rem - …` (ver
          `InboxLayout.tsx`, "TopBar (h-16)"). Mudar esta altura sem mudar essas contas
          estoura todas elas em silêncio. Ele é uma faixa encostada nas bordas, com a
          linha de baixo alinhada à da barra lateral (as duas têm 64px de topo). */}
      <header className="sticky top-[var(--faixas-de-cima,0px)] z-20 h-16 border-b bg-card" data-casca="topo">
        <div className="flex h-full items-center justify-between gap-2 px-3 md:gap-4 md:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <MobileSidebar />
            <TenantSwitcher />
          </div>
          {/*
            A BUSCA NUNCA FICA COM 0 px DE COLUNA.

            Em 320px o grupo da direita (avisos + menu do usuário) ocupa 200px
            fixos e o da esquerda 92px: sobravam 0px para esta coluna, e o botão
            de 42px transbordava 13px sobre o seletor de organização e 13px
            sobre o sino (medido com `getBoundingClientRect`, issue #5096).
            `min-w-11` só abaixo de 360px: é o piso de largura que o botão
            precisa, e o desenho de 360px para cima continua idêntico.
          */}
          <div className="flex min-w-0 flex-1 justify-start max-[359px]:min-w-11">
            <div
              className="flex min-w-0 flex-1 max-[359px]:min-w-11 md:max-w-md"
              data-testid="topo-busca"
            >
              <SearchTrigger />
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {/* O ENCAIXE do aviso de WhatsApp desconectado (`ConexaoCaidaBanner`):
                o chip aparece aqui, no lugar de uma faixa que tomava a altura da tela.
                Vazio, não ocupa nada (`empty:hidden`). */}
            <div id={ID_DO_ENCAIXE_DA_CONEXAO_CAIDA} className="flex min-w-0 items-center empty:hidden" />
            <BotaoDoPainelDoModulo />
            <AlertsBell />
            <AvisoDePropostaEmDestaque />
            <UserMenu />
          </div>
        </div>
      </header>
    </PainelDoModuloProvider>
  );
}
