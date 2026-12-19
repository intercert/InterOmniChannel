---
impacto: nada_mudou
secao: corrigido
titulo: A ligação fecha no CRM quando o cliente desliga
---

Quando quem estava do outro lado desligava, o CRM podia continuar mostrando a ligação como em
andamento, com o cronômetro correndo, até o atendente desligar à mão.

Nos dois modos da telefonia o CRM agora percebe o fim sozinho:

- **Telefone pela central (Click to Call):** a ligação vale como encerrada quando a central
  informa o horário de término ou um status de fim — não só quando ela vira a chave
  `active`. E, se a central deixa de reconhecer uma ligação que já tinha mostrado viva, o CRM a
  fecha em alguns segundos como atendida, em vez de esperar até 90 segundos.
- **Telefone no navegador:** se uma conversa que já tinha áudio fica 20 segundos sem receber
  nenhum pacote, a ligação é dada como morta e encerrada. Chamada em espera não entra nessa regra.

O cartão de fechamento ("Como foi a ligação?") aparece normalmente e a ligação é gravada no
histórico com a duração.
