/**
 * O nome de quem atende, como o CLIENTE o vê: primeiro e segundo nome.
 *
 * O cadastro guarda o nome completo (`full_name`). O que sai para o cliente de um
 * canal que mostra o atendente (o chat externo: "Em atendimento com …") é o
 * primeiro e o segundo nome — o bastante para a pessoa saber com quem fala, sem
 * entregar o nome inteiro de um funcionário a quem a empresa não conhece.
 *
 * Duas regras que o cadastro real exige:
 *
 * - **Partícula fica com o sobrenome.** "Maria da Silva Santos" vira "Maria da
 *   Silva", não "Maria da": cortar na segunda palavra deixaria um rótulo sem
 *   sentido para quem tem de, da, do, das ou dos no nome.
 * - **Login e e-mail não são nome.** Um cadastro que só tem `murilo.intercert`
 *   (ou um endereço de e-mail) não pode aparecer assim para o cliente: sem nome
 *   utilizável a resposta é `null` e o Chat mostra "Atendente", como sempre.
 *
 * Função pura, sem canal e sem banco: o nome é rótulo, nunca condição de envio.
 */

/** Partículas que se ligam ao sobrenome seguinte. */
const PARTICULAS = new Set(["de", "da", "do", "das", "dos", "di", "du"]);

/** Tamanho máximo do rótulo — nome não é texto livre. */
const MAX_CARACTERES = 60;

export function nomeParaOCliente(nomeCompleto: string | null | undefined): string | null {
  if (typeof nomeCompleto !== "string") return null;

  const palavras = nomeCompleto.trim().split(/\s+/).filter(Boolean);
  if (palavras.length === 0) return null;

  // E-mail em qualquer lugar do campo: o cadastro não tem nome, tem um endereço.
  if (palavras.some((p) => p.includes("@") || p.includes("<") || p.includes(">"))) return null;

  // Uma palavra só com cara de identificador (murilo.intercert, murilo_x, joao2).
  if (palavras.length === 1 && /[._\d]/.test(palavras[0]!)) return null;

  const escolhidas: string[] = [palavras[0]!];
  const segunda = palavras[1];
  if (segunda) {
    escolhidas.push(segunda);
    const terceira = palavras[2];
    if (PARTICULAS.has(segunda.toLowerCase()) && terceira) escolhidas.push(terceira);
  }

  const nome = escolhidas.join(" ");
  const caracteres = Array.from(nome);
  return caracteres.length > MAX_CARACTERES ? caracteres.slice(0, MAX_CARACTERES).join("") : nome;
}
