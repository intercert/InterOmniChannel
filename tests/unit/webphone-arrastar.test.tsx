/**
 * O BOTÃO DO TELEFONE SE ARRASTA: segurar, mover, soltar — e a posição fica.
 *
 * Duas camadas: a regra pura (prender na janela, ler o que foi guardado) e o botão
 * montado de verdade no `WebphoneDock`. O jsdom não faz layout (todo retângulo vem
 * zerado), então o que se prova aqui é a LÓGICA do gesto — limiar de arrasto, clique
 * engolido, posição guardada e recuperada, volta ao canto —, não a geometria na tela.
 * Isso é da prova no navegador.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/i18n/useT", () => ({ useT: () => (texto: string) => texto }));
vi.mock("@/lib/api/client", () => ({ apiClient: { get: vi.fn() } }));

import { CtxDoWebphone, SEM_WEBPHONE, type ContextoDoWebphone } from "@/components/webphone/contexto";
import {
  CHAVE_DA_POSICAO,
  LIMIAR_DO_ARRASTO,
  MARGEM,
  lerPosicaoGuardada,
  prenderNaJanela,
} from "@/components/webphone/useArrastar";
import { WebphoneDock } from "@/components/webphone/WebphoneDock";

const janela = { largura: 1000, altura: 700 };
const botao = { largura: 48, altura: 48 };

describe("prenderNaJanela", () => {
  it("posição dentro da janela fica como está", () => {
    expect(prenderNaJanela({ x: 100, y: 200 }, botao, janela)).toEqual({ x: 100, y: 200 });
  });

  it("nunca sai da janela: encosta na margem, de qualquer lado", () => {
    expect(prenderNaJanela({ x: -50, y: -50 }, botao, janela)).toEqual({ x: MARGEM, y: MARGEM });
    expect(prenderNaJanela({ x: 5000, y: 5000 }, botao, janela)).toEqual({
      x: janela.largura - botao.largura - MARGEM,
      y: janela.altura - botao.altura - MARGEM,
    });
  });

  it("janela menor que o botão não produz posição negativa", () => {
    expect(prenderNaJanela({ x: 10, y: 10 }, botao, { largura: 20, altura: 20 })).toEqual({ x: MARGEM, y: MARGEM });
  });
});

describe("lerPosicaoGuardada", () => {
  beforeEach(() => window.localStorage.clear());

  it("sem nada guardado, não há posição", () => {
    expect(lerPosicaoGuardada()).toBeNull();
  });

  it("lê o par guardado", () => {
    window.localStorage.setItem(CHAVE_DA_POSICAO, JSON.stringify({ x: 10, y: 20 }));
    expect(lerPosicaoGuardada()).toEqual({ x: 10, y: 20 });
  });

  it.each(["isto não é json", "null", "42", '{"x":"1","y":2}', '{"x":1}', '{"x":null,"y":null}'])(
    "lixo guardado (%s) vira 'nada guardado', nunca um erro",
    (lixo) => {
      window.localStorage.setItem(CHAVE_DA_POSICAO, lixo);
      expect(lerPosicaoGuardada()).toBeNull();
    },
  );
});

function montar() {
  const valor: ContextoDoWebphone = {
    ...SEM_WEBPHONE,
    disponivel: true,
    registro: "registrado",
    capacidades: { controlesDeAudio: true, atendePeloCrm: true },
    discar: vi.fn(() => true),
  };
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const Envolver = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={cliente}>
      <CtxDoWebphone.Provider value={valor}>{children}</CtxDoWebphone.Provider>
    </QueryClientProvider>
  );
  return render(<WebphoneDock />, { wrapper: Envolver });
}

const botaoDoTelefone = () => screen.getByRole("button", { name: "Abrir o telefone" });
const caixaDoBotao = () => screen.getByTestId("webphone-botao");

/** Segura o botão em (0,0) e leva o ponteiro até (x,y); `soltar` termina o gesto. */
function arrastarAte(x: number, y: number, soltar = true) {
  const alvo = botaoDoTelefone();
  fireEvent.pointerDown(alvo, { pointerId: 1, button: 0, clientX: 0, clientY: 0 });
  fireEvent.pointerMove(alvo, { pointerId: 1, clientX: x, clientY: y });
  if (soltar) fireEvent.pointerUp(alvo, { pointerId: 1, clientX: x, clientY: y });
}

describe("o botão do telefone no Dock", () => {
  beforeEach(() => window.localStorage.clear());

  it("sem posição guardada fica no canto de sempre", () => {
    montar();
    expect(caixaDoBotao().className).toContain("bottom-4");
    expect(caixaDoBotao().className).toContain("right-4");
    expect(caixaDoBotao().style.left).toBe("");
  });

  it("segurar e mover leva o botão, e a posição fica guardada", () => {
    montar();
    arrastarAte(300, 200);
    expect(caixaDoBotao().style.left).toBe("300px");
    expect(caixaDoBotao().style.top).toBe("200px");
    expect(caixaDoBotao().className).not.toContain("bottom-4");
    expect(JSON.parse(window.localStorage.getItem(CHAVE_DA_POSICAO) ?? "null")).toEqual({ x: 300, y: 200 });
  });

  it("o clique que vem logo depois de um arrasto NÃO abre o teclado", () => {
    montar();
    arrastarAte(300, 200);
    fireEvent.click(botaoDoTelefone());
    expect(screen.queryByPlaceholderText("Número para ligar")).toBeNull();
  });

  it("um toque sem movimento continua abrindo o teclado, e o botão não sai do lugar", () => {
    montar();
    arrastarAte(LIMIAR_DO_ARRASTO - 1, 0);
    fireEvent.click(botaoDoTelefone());
    expect(screen.getByPlaceholderText("Número para ligar")).toBeTruthy();
    expect(caixaDoBotao().style.left).toBe("");
    expect(window.localStorage.getItem(CHAVE_DA_POSICAO)).toBeNull();
  });

  it("depois de arrastar, o próximo clique de verdade abre o teclado", () => {
    montar();
    arrastarAte(300, 200);
    fireEvent.click(botaoDoTelefone());
    fireEvent.click(botaoDoTelefone());
    expect(screen.getByPlaceholderText("Número para ligar")).toBeTruthy();
  });

  it("volta a abrir onde foi deixado (posição guardada)", () => {
    window.localStorage.setItem(CHAVE_DA_POSICAO, JSON.stringify({ x: 120, y: 90 }));
    montar();
    expect(caixaDoBotao().style.left).toBe("120px");
    expect(caixaDoBotao().style.top).toBe("90px");
  });

  it("não sai da janela, por mais longe que o ponteiro vá", () => {
    montar();
    arrastarAte(-500, -500);
    expect(caixaDoBotao().style.left).toBe(`${MARGEM}px`);
    expect(caixaDoBotao().style.top).toBe(`${MARGEM}px`);
  });

  it("duplo clique devolve o botão ao canto e esquece a posição", () => {
    window.localStorage.setItem(CHAVE_DA_POSICAO, JSON.stringify({ x: 120, y: 90 }));
    montar();
    fireEvent.doubleClick(botaoDoTelefone());
    expect(caixaDoBotao().className).toContain("bottom-4");
    expect(window.localStorage.getItem(CHAVE_DA_POSICAO)).toBeNull();
  });

  it("o discador abre para o lado em que há espaço", () => {
    // Perto do topo e da esquerda: abre para baixo e para a direita.
    window.localStorage.setItem(CHAVE_DA_POSICAO, JSON.stringify({ x: 20, y: 20 }));
    montar();
    fireEvent.click(botaoDoTelefone());
    const painel = screen.getByPlaceholderText("Número para ligar").closest("div.absolute") as HTMLElement;
    expect(painel.className).toContain("top-full");
    expect(painel.className).toContain("left-0");
  });
});
