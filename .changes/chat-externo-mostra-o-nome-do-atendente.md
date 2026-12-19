---
impacto: nada_mudou
secao: corrigido
titulo: O chat fora do WhatsApp mostra ao cliente o nome de quem está atendendo
---

No canal de chat fora do WhatsApp, o cliente via sempre "Atendente", mesmo com uma pessoa
respondendo. O Chat já sabia mostrar o nome ("Em atendimento com …" e no balão da mensagem), mas
o CRM só o enviava quando um token mandava a mensagem em nome de alguém — e quem responde pela
Fila é uma pessoa logada, sem esse "em nome de". Agora o CRM manda o nome de quem digitou.

O cliente vê o **primeiro e o segundo nome** do cadastro: "Murilo Souza Lima" aparece como
"Murilo Souza", e "Maria da Silva Santos" como "Maria da Silva". Cadastro sem nome, ou que só
tem o login ou o e-mail, continua aparecendo como "Atendente": o login nunca vai para o cliente.
A IA continua sem nome de atendente. Se o nome não puder ser lido, a mensagem sai do mesmo jeito.

Não exige nenhuma ação de quem opera: não há migration, e o Chat não precisa de atualização.
