/**
 * O cliente do chat externo vê o NOME de quem o atende — primeiro e segundo nome.
 *
 * O Chat já mostra `author.name` ("Em atendimento com …" e no balão), e o CRM já o
 * montava a partir de `envelope.authorName`. Mas esse campo só vinha de
 * `ctx.onBehalfOf`, que existe para quem envia por TOKEN "em nome de" alguém. Quem
 * digita na Fila é uma pessoa logada (`actor.type === "user"`, sem `onBehalfOf`), e o
 * nome saía `null`: o cliente via "Atendente" para sempre.
 *
 * Dois blocos: a regra pura do nome, e o envio pelo handler com a resolução do
 * nome de quem está logado. Dublê compartilhado (`tests/helpers/duble-do-handler`):
 * o gate `send-message-handler-nao-ganha-novo-duble` proíbe um dublê local.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

import { sendMessageHandler } from "@/app/api/v1/messages/_handler";
import type { HandlerCtx } from "@/lib/api/handlers/types";
import { nomeParaOCliente } from "@/lib/channels/nome-do-autor";
import type { OutboundEnvelope } from "@/lib/channels/types";
import type { SendMessageInput } from "@/lib/schemas";
import { criarDubleDoHandler } from "@/tests/helpers/duble-do-handler";

const send = vi.fn();
const nomesDosAtendentes = vi.fn();

vi.mock("@/lib/audit", () => ({ audit: vi.fn(async () => {}) }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({}) }));
vi.mock("@/lib/users/nome-do-atendente", () => ({
  nomesDosAtendentes: (...args: unknown[]) => nomesDosAtendentes(...args),
}));
vi.mock("@/lib/channels", async (orig) => {
  const real = await orig<Record<string, unknown>>();
  return {
    ...real,
    getAdapter: () => ({
      provider: "chat_externo",
      isConfigured: () => true,
      resolveRecipient: () => "identidade-do-chat",
      send,
    }),
  };
});

const ORG = "11111111-1111-4111-8111-111111111111";
const CONV = "22222222-2222-4222-8222-222222222222";
const CONTACT = "33333333-3333-4333-8333-333333333333";
const SESSION = "44444444-4444-4444-8444-444444444444";
const USER = "55555555-5555-4555-8555-555555555555";

function conversa() {
  return {
    id: CONV,
    organization_id: ORG,
    contact_id: CONTACT,
    channel_session_id: SESSION,
    is_group: false,
    group_chat_id: null,
    bot_silenced_until: null,
    provider_conversation_id: "identidade-do-chat",
    last_inbound_at: new Date().toISOString(),
    contacts: { phone_number: null, wa_identity: null, wa_lid: null, is_blocked: false },
    channel_sessions: {
      id: SESSION,
      organization_id: ORG,
      provider: "chat_externo",
      waha_session_name: null,
      status: "WORKING",
      archived_at: null,
    },
  };
}

/** Quem digita na Fila: pessoa logada, SEM `onBehalfOf` (esse é só de token). */
const ctxPessoaNaFila = {
  organization_id: ORG,
  actor: { type: "user", id: USER },
  requestId: "req-nome",
} as HandlerCtx;

function envelopeEnviado(): OutboundEnvelope {
  const chamada = send.mock.calls[0];
  if (!chamada) throw new Error("o canal não foi chamado");
  return chamada[0] as OutboundEnvelope;
}

async function enviarTexto(ctx: HandlerCtx) {
  const { supabase } = criarDubleDoHandler({ conversation: conversa() });
  await sendMessageHandler(supabase, ctx, {
    conversation_id: CONV,
    type: "text",
    body: "oi",
  } as SendMessageInput);
}

beforeEach(() => {
  send.mockReset().mockResolvedValue({ externalId: null });
  nomesDosAtendentes.mockReset().mockResolvedValue(new Map());
});

describe("nomeParaOCliente — primeiro e segundo nome", () => {
  it.each([
    ["Murilo Souza Lima", "Murilo Souza"],
    ["Murilo Souza", "Murilo Souza"],
    ["  Murilo   Souza  ", "Murilo Souza"],
    ["Murilo", "Murilo"],
  ])("%j vira %j", (entrada, esperado) => {
    expect(nomeParaOCliente(entrada)).toBe(esperado);
  });

  it("partícula (de, da, do, das, dos) fica junto do sobrenome", () => {
    expect(nomeParaOCliente("Maria da Silva Santos")).toBe("Maria da Silva");
    expect(nomeParaOCliente("João dos Santos Filho")).toBe("João dos Santos");
    expect(nomeParaOCliente("Ana de")).toBe("Ana de");
  });

  it("sem nome utilizável devolve null, nunca um login nem um e-mail", () => {
    expect(nomeParaOCliente(null)).toBeNull();
    expect(nomeParaOCliente(undefined)).toBeNull();
    expect(nomeParaOCliente("")).toBeNull();
    expect(nomeParaOCliente("   ")).toBeNull();
    expect(nomeParaOCliente("murilo.intercert")).toBeNull();
    expect(nomeParaOCliente("murilo_intercert")).toBeNull();
    expect(nomeParaOCliente("murilo@intercert.com.br")).toBeNull();
    expect(nomeParaOCliente("Murilo Souza <murilo@x.com>")).toBeNull();
  });

  it("limita o tamanho: o nome é rótulo, não texto livre", () => {
    const longo = nomeParaOCliente(`${"A".repeat(80)} ${"B".repeat(80)}`);
    expect(longo).not.toBeNull();
    expect(Array.from(longo ?? "").length).toBeLessThanOrEqual(60);
  });
});

describe("envio pelo handler leva o nome de quem está logado", () => {
  it("pessoa na Fila: o autor é o primeiro e o segundo nome do cadastro", async () => {
    nomesDosAtendentes.mockResolvedValue(new Map([[USER, "Murilo Souza Lima"]]));

    await enviarTexto(ctxPessoaNaFila);

    expect(send).toHaveBeenCalledTimes(1);
    expect(nomesDosAtendentes).toHaveBeenCalledWith(ORG, [USER]);
    const envelope = envelopeEnviado();
    expect(envelope.authorKind).toBe("agent");
    expect(envelope.authorName).toBe("Murilo Souza");
  });

  it('cadastro sem nome: segue como null (o Chat mostra "Atendente") e o envio acontece', async () => {
    nomesDosAtendentes.mockResolvedValue(new Map([[USER, null]]));

    await enviarTexto(ctxPessoaNaFila);

    expect(send).toHaveBeenCalledTimes(1);
    expect(envelopeEnviado().authorName).toBeNull();
  });

  it("só tem login no cadastro: não expõe o login ao cliente", async () => {
    nomesDosAtendentes.mockResolvedValue(new Map([[USER, "murilo.intercert"]]));

    await enviarTexto(ctxPessoaNaFila);

    expect(envelopeEnviado().authorName).toBeNull();
  });

  it("a leitura do nome falhar NUNCA derruba a mensagem", async () => {
    nomesDosAtendentes.mockRejectedValue(new Error("rpc fora do ar"));

    await enviarTexto(ctxPessoaNaFila);

    expect(send).toHaveBeenCalledTimes(1);
    expect(envelopeEnviado().authorName).toBeNull();
  });

  it("por token em nome de alguém: o nome informado vale, sem consultar o banco de novo", async () => {
    await enviarTexto({
      ...ctxPessoaNaFila,
      onBehalfOf: { userId: USER, userName: "Fulano da Silva Costa" },
    } as HandlerCtx);

    expect(nomesDosAtendentes).not.toHaveBeenCalled();
    expect(envelopeEnviado().authorName).toBe("Fulano da Silva");
  });

  it("a IA não tem nome de atendente: não consulta e segue como `ai`", async () => {
    await enviarTexto({
      organization_id: ORG,
      actor: { type: "ai_agent", id: USER, api_token_id: USER },
      requestId: "req-ia",
    } as unknown as HandlerCtx);

    expect(nomesDosAtendentes).not.toHaveBeenCalled();
    const envelope = envelopeEnviado();
    expect(envelope.authorKind).toBe("ai");
    expect(envelope.authorName).toBeNull();
  });
});
