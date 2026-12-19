"use client";
/**
 * ARRASTAR O BOTÃO DO TELEFONE — segurar e mover para onde não atrapalha.
 *
 * O botão de repouso nasce no canto inferior direito e, ali, tapa o que quem
 * atende precisa ler (o botão de enviar do Inbox, por exemplo). Aqui ele passa a
 * ser levado pela mão: segurar, mover e soltar. A posição fica guardada no
 * navegador de quem moveu (`localStorage`), então vale na próxima tela e no
 * próximo dia — e nunca vai para o servidor: é gosto de uma pessoa neste
 * computador, não dado da organização.
 *
 * Três cuidados que o arrasto exige:
 *
 *  - **Toque curto abre, movimento arrasta.** O mesmo gesto é o clique que abre o
 *    discador. Só passa a ser arrasto depois de `LIMIAR_DO_ARRASTO` pixels; e o
 *    clique que o navegador dispara ao soltar um arrasto é engolido, senão cada
 *    movimento abriria o teclado.
 *  - **Nunca sai da tela.** A posição é presa à janela com uma margem, e é presa
 *    de novo quando a janela muda de tamanho (monitor trocado, janela reduzida):
 *    um botão guardado fora da tela seria um telefone perdido.
 *  - **Sem posição guardada, nada muda.** `posicao === null` é o canto de sempre
 *    (a classe CSS original), inclusive quando a janela é redimensionada.
 *
 * Sem dependência de biblioteca: eventos de ponteiro cobrem mouse, caneta e toque.
 */
import { useCallback, useEffect, useRef, useState, type MouseEvent, type PointerEvent } from "react";

export const CHAVE_DA_POSICAO = "webphone:posicao-do-botao";

/** Margem mínima entre o botão e a borda da janela. */
export const MARGEM = 8;
/** Quanto o ponteiro precisa andar para o gesto deixar de ser clique e virar arrasto. */
export const LIMIAR_DO_ARRASTO = 5;
/** O botão é um círculo de `size-12` (48 px): a medida é fixa, não precisa ser lida do DOM. */
export const LADO_DO_BOTAO = 48;

export interface PosicaoDoBotao {
  /** Distância da borda ESQUERDA da janela até a esquerda do botão, em px. */
  x: number;
  /** Distância da borda de CIMA da janela até o topo do botão, em px. */
  y: number;
}

/** Prende `valor` a `[minimo, maximo]`; janela menor que o botão fica no mínimo. */
function prender(valor: number, minimo: number, maximo: number): number {
  return Math.max(minimo, Math.min(valor, Math.max(minimo, maximo)));
}

export function prenderNaJanela(
  p: PosicaoDoBotao,
  botao: { largura: number; altura: number },
  janela: { largura: number; altura: number },
): PosicaoDoBotao {
  return {
    x: prender(p.x, MARGEM, janela.largura - botao.largura - MARGEM),
    y: prender(p.y, MARGEM, janela.altura - botao.altura - MARGEM),
  };
}

const BOTAO = { largura: LADO_DO_BOTAO, altura: LADO_DO_BOTAO };
const janelaAtual = () => ({ largura: window.innerWidth, altura: window.innerHeight });

/** Lê o que foi guardado; qualquer coisa que não seja `{x, y}` numérico é "nada guardado". */
export function lerPosicaoGuardada(): PosicaoDoBotao | null {
  try {
    const bruto = window.localStorage.getItem(CHAVE_DA_POSICAO);
    if (!bruto) return null;
    const lido = JSON.parse(bruto) as unknown;
    if (!lido || typeof lido !== "object") return null;
    const { x, y } = lido as { x?: unknown; y?: unknown };
    if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y)) return null;
    return { x, y };
  } catch {
    // Armazenamento bloqueado (navegação privada, política da empresa): o botão fica no canto.
    return null;
  }
}

function guardarPosicao(p: PosicaoDoBotao | null): void {
  try {
    if (p) window.localStorage.setItem(CHAVE_DA_POSICAO, JSON.stringify(p));
    else window.localStorage.removeItem(CHAVE_DA_POSICAO);
  } catch {
    /* sem armazenamento: a posição vale só até recarregar */
  }
}

export interface Arrastavel {
  /** `null` = canto padrão (classes CSS). */
  posicao: PosicaoDoBotao | null;
  /** Há um arrasto em curso — a tela troca o cursor. */
  arrastando: boolean;
  /** Espalhar no elemento que se segura. */
  alca: {
    onPointerDown: (e: PointerEvent<HTMLElement>) => void;
    onPointerMove: (e: PointerEvent<HTMLElement>) => void;
    onPointerUp: (e: PointerEvent<HTMLElement>) => void;
    onPointerCancel: (e: PointerEvent<HTMLElement>) => void;
    onClickCapture: (e: MouseEvent<HTMLElement>) => void;
  };
  /** Volta ao canto de sempre e esquece a posição guardada. */
  voltarAoCanto: () => void;
}

export function useArrastar(): Arrastavel {
  // A posição guardada entra já no primeiro desenho. O Dock só existe depois de a tela
  // saber (por rede) que há ramal, ou seja, nunca no HTML do servidor: não há o que divergir.
  const [posicao, setPosicao] = useState<PosicaoDoBotao | null>(() => {
    if (typeof window === "undefined") return null;
    const guardada = lerPosicaoGuardada();
    return guardada ? prenderNaJanela(guardada, BOTAO, janelaAtual()) : null;
  });
  const [arrastando, setArrastando] = useState(false);
  /** O gesto em curso: onde o ponteiro começou e onde o botão estava. */
  const gesto = useRef<{ id: number; px: number; py: number; x: number; y: number; moveu: boolean } | null>(null);
  /** Quando um arrasto acaba, o clique que vem logo depois deve ser ignorado. */
  const engolirClique = useRef(false);
  /** A última posição desenhada no arrasto: é a que se guarda ao soltar. */
  const ultima = useRef<PosicaoDoBotao | null>(null);

  // Janela que encolhe não pode deixar o botão para fora.
  const guardado = posicao !== null;
  useEffect(() => {
    if (!guardado) return;
    const aoRedimensionar = () => {
      setPosicao((atual) => {
        if (!atual) return atual;
        const presa = prenderNaJanela(atual, BOTAO, janelaAtual());
        return presa.x === atual.x && presa.y === atual.y ? atual : presa;
      });
    };
    window.addEventListener("resize", aoRedimensionar);
    return () => window.removeEventListener("resize", aoRedimensionar);
  }, [guardado]);

  const onPointerDown = useCallback(
    (e: PointerEvent<HTMLElement>) => {
      // Só o botão principal (mouse) ou o toque; o botão direito abre o menu do navegador.
      if (e.button !== 0) return;
      const caixa = e.currentTarget.getBoundingClientRect();
      // Sem layout (testes), o ponto de partida é o que a tela já mostra.
      gesto.current = {
        id: e.pointerId,
        px: e.clientX,
        py: e.clientY,
        x: caixa.left,
        y: caixa.top,
        moveu: false,
      };
      engolirClique.current = false;
    },
    [],
  );

  const onPointerMove = useCallback((e: PointerEvent<HTMLElement>) => {
    const g = gesto.current;
    if (!g || g.id !== e.pointerId) return;
    const dx = e.clientX - g.px;
    const dy = e.clientY - g.py;
    if (!g.moveu) {
      if (Math.hypot(dx, dy) < LIMIAR_DO_ARRASTO) return;
      g.moveu = true;
      setArrastando(true);
      // O ponteiro fica preso ao botão: arrastar rápido não o perde no meio do caminho.
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        /* ponteiro que já acabou */
      }
    }
    const nova = prenderNaJanela({ x: g.x + dx, y: g.y + dy }, BOTAO, janelaAtual());
    ultima.current = nova;
    setPosicao(nova);
  }, []);

  const terminar = useCallback((e: PointerEvent<HTMLElement>) => {
    const g = gesto.current;
    if (!g || g.id !== e.pointerId) return;
    gesto.current = null;
    if (!g.moveu) return;
    engolirClique.current = true;
    setArrastando(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      /* já solto */
    }
    const final = ultima.current;
    if (final) guardarPosicao({ x: Math.round(final.x), y: Math.round(final.y) });
  }, []);

  const onClickCapture = useCallback((e: MouseEvent<HTMLElement>) => {
    if (!engolirClique.current) return;
    engolirClique.current = false;
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const voltarAoCanto = useCallback(() => {
    guardarPosicao(null);
    setPosicao(null);
  }, []);

  return {
    posicao,
    arrastando,
    alca: { onPointerDown, onPointerMove, onPointerUp: terminar, onPointerCancel: terminar, onClickCapture },
    voltarAoCanto,
  };
}
