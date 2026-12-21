# Building a Modern Tracking Stack #04 — Data Quality começa na coleta

Nas edições anteriores, escrevi o contrato de tracking e a Data Layer que o
implementa. Faltava alguém para conferir. Um contrato que ninguém verifica vale
tanto quanto uma planilha. Nesta fase construí o validador: um programa em
Node.js que recebe eventos capturados e diz, um por um, se eles respeitam o
contrato — e, quando não respeitam, diz exatamente por quê.

## O problema

Na maioria das empresas, a qualidade dos dados de tracking é verificada tarde.
O evento é coletado, enviado ao GA4, exportado para o warehouse, transformado, e
só então alguém olha um dashboard e estranha um número. A essa altura, o dado
ruim já está em todas as camadas, e corrigir significa reprocessar, explicar a
diferença para o time de negócio e torcer para ninguém ter tomado decisão com
base nele.

Os erros que causam isso costumam ser pequenos e previsíveis:

- um parâmetro obrigatório que não foi enviado;
- um número que chegou como texto (`"2"` em vez de `2`);
- um nome de evento fora do padrão (`addToCart` em vez de `add_to_cart`);
- uma moeda escrita por extenso (`"reais"` em vez de `BRL`);
- uma quantidade zero ou um valor negativo;
- um dado pessoal, como e-mail, enviado onde não deveria.

Todos esses erros podem ser detectados no momento em que o evento é produzido.
Deixar para descobrir no warehouse é escolher o lugar mais caro para encontrá-los.

## O conceito

**Data Quality na fronteira** significa validar o dado no ponto em que ele entra
no sistema, antes de se espalhar. É o mesmo princípio de validar a entrada de uma
API: o servidor não aceita qualquer coisa e "limpa depois"; ele recusa o que não
cumpre o contrato e devolve um erro explicando o motivo.

Dois tipos de verificação se complementam:

- **Estrutura**: o evento existe? Tem os parâmetros obrigatórios? Os tipos estão
  certos? Há algo fora do contrato?
- **Valor**: o conteúdo faz sentido? Moeda no formato ISO-4217, quantidade maior
  que zero, valor não negativo.

E uma terceira ideia, importante para quem vai usar o resultado: um validador só
é útil se o erro for **legível**. "Evento inválido" não ajuda ninguém;
"`params.quantity`: deveria ser integer" diz exatamente o que corrigir.

## Como implementei no Modern Tracking Stack

Primeiro, ampliei o contrato. O `tracking-plan/events.yaml` passou a aceitar duas
regras opcionais por parâmetro: `pattern` (para textos) e `minimum` (para
números). Apliquei só o necessário:

```yaml
currency:
  type: string
  required: true
  pattern: "^[A-Z]{3}$"
quantity:
  type: integer
  required: true
  minimum: 1
```

As regras seguem para o `schema.json` pelo mesmo gerador da Fase 1, que agora
também recusa combinações sem sentido, como `minimum` num campo de texto. Essa
mudança ficou registrada no ADR 0005.

Depois, o validador, `qa/validate-events.js`. Ele lê um arquivo com uma lista de
eventos no formato da Data Layer, aplica o `schema.json` e imprime um relatório.
Ele não contém nenhuma regra de tracking: tudo vem do contrato. O código só faz
duas coisas — aplicar o schema e traduzir os erros para frases curtas em
português.

Para testar, montei dois conjuntos de eventos. Um com uma sessão completa e
válida (seis eventos, da visualização da página até a compra). Outro com sete
erros reais de coleta, um por evento. O resultado do segundo:

```
✗ #0 add_to_cart → params.value: obrigatório e ausente
✗ #1 add_to_cart → params.quantity: deveria ser integer
✗ #2 purchase → params.email: fora do contrato
✗ #3 addToCart → event: valor não existe no contrato
✗ #4 view_item → params.currency: formato inválido (esperado ^[A-Z]{3}$)
✗ #5 add_to_cart → params.quantity: deve ser >= 1
✗ #6 purchase → params.value: deve ser >= 0

7 eventos · 0 válidos · 7 inválidos
```

Cada evento inválido foi recusado com exatamente um motivo, e o motivo certo. O
caso #2 merece atenção: um `purchase` com o e-mail do cliente foi barrado sem que
eu escrevesse nenhuma regra sobre PII. Ele caiu porque o contrato, desde a Fase
1, recusa qualquer parâmetro não declarado. Proteção de privacidade, nesse caso,
saiu de graça de uma decisão de design anterior.

O validador termina com código de saída 1 quando encontra qualquer evento
inválido. Isso o torna um portão: quando o CI chegar (Fase 8), um evento fora do
contrato vai bloquear a entrega.

Por fim, testes automatizados com o runner nativo do Node (`node:test`), sem
nenhuma dependência nova. São cinco testes: a sessão válida é aceita; os
payloads gerados na Fase 2 são aceitos; cada um dos sete erros é recusado com a
mensagem exata esperada; uma entrada que não é lista é rejeitada; e a linha de
comando devolve 0 para válidos e 1 para inválidos. Os cinco passam.

## Arquitetura

O fluxo de validação usa o mesmo contrato que já gerava o schema e a Data Layer:

```
events.yaml ──► schema.json ──► validate-events.js ──► relatório
 (regras)        (gerado)            ▲                  ✓ / ✗ + motivo
                                     │                  exit 0 / 1
                          eventos capturados (JSON)
```

Agora o contrato governa quatro coisas: o schema, a especificação da Data Layer,
os exemplos e a validação de eventos reais. Mudou uma regra no YAML, as quatro
mudam juntas.

## Decisões e trade-offs

**Regras de valor no contrato, não no código.** Seria rápido escrever
`if (currency.length !== 3)` dentro do validador. Mas aí a regra viveria em dois
lugares, e o contrato deixaria de ser a fonte de verdade. Coloquei as regras no
YAML e deixei o validador burro de propósito.

**Poucas regras, e só as que um evento sozinho consegue verificar.** Há regras
de qualidade importantes que não cabem aqui: um `transaction_id` repetido, por
exemplo, só aparece comparando vários eventos. Essas ficam para a Fase 7, no
dbt, onde os dados estão juntos. Na coleta, verifico o que dá para verificar
olhando um evento de cada vez.

**Mensagens traduzidas em vez de erros crus.** A biblioteca de validação (Ajv)
devolve erros técnicos, e às vezes redundantes. Por causa da forma como o schema
escolhe as regras de cada evento (`if/then`), um único problema gera dois erros:
o real e um genérico dizendo que o evento "deve corresponder ao schema do
then". Conferi isso na prática antes de decidir: o validador descarta o erro
genérico e traduz o real. Custa algumas linhas de código e deixa o relatório
legível para quem precisa corrigir o tracking.

**Entrada por arquivo, não por captura automática.** Considerei abrir a página
de demonstração num navegador, clicar nos botões e validar o que fosse
empurrado. Seria mais realista, mas traria o navegador como dependência do QA.
Um arquivo JSON roda offline, em qualquer máquina e no CI. A captura automática
pode vir depois, alimentando o mesmo validador.

Um detalhe honesto: o primeiro `npm test` falhou. Eu tinha apontado o runner de
testes para a pasta `test/`, e o Node tentou executá-la como se fosse um módulo.
A correção foi apontar para os arquivos (`test/*.test.js`).

## O que aprendi

- **Um bom contrato paga dividendos depois.** A regra "nenhum parâmetro fora do
  contrato", decidida na Fase 1, barrou um vazamento de e-mail na Fase 3 sem
  nenhuma linha nova de código.
- **Validador útil é validador legível.** O trabalho de traduzir os erros foi
  pequeno, e é ele que transforma o QA de um bloqueio em uma instrução de
  correção.
- **Saber o que não validar também é decisão.** Separar regras de um evento
  (coleta) de regras entre eventos (warehouse) evita forçar a ferramenta errada
  a resolver o problema.

## Conclusão

Qualidade de dados costuma ser tratada como uma tarefa do time de dados, feita no
warehouse, depois que o problema já aconteceu. Boa parte dos erros de tracking,
porém, pode ser barrada no momento em que o evento nasce, com um contrato claro e
um validador que explica o que está errado. Data Quality começa na coleta; o
warehouse fica com o que só ele consegue ver.

## Próxima parte

Com contrato, Data Layer e validação prontos, os dados precisam chegar ao
warehouse. Na próxima edição, entro na ingestão: o export do GA4 para o BigQuery
e uma conexão real no Airbyte para trazer dados complementares — e como manter
isso reproduzível num projeto que roda offline.

---

### Descrição curta para o LinkedIn

A maioria dos erros de tracking é descoberta no dashboard, quando já se espalhou
por todas as camadas. Na edição #04 da série "Building a Modern Tracking Stack",
mostro um validador em Node.js que confere cada evento contra o contrato no
momento da coleta — e recusa, com o motivo exato, parâmetros faltando, tipos
errados, moedas mal formatadas e até um e-mail de cliente enviado por engano.

### Sugestão de imagem de capa

Uma esteira levando eventos em direção a um armazém. Antes do armazém, um posto
de inspeção: alguns eventos passam com um ✓; outros são separados com uma
etiqueta curta dizendo o motivo ("currency: formato inválido", "email: fora do
contrato").

### Sugestão de diagrama técnico

`events.yaml → schema.json → validate-events.js → relatório (✓/✗ + motivo,
exit 0/1)`, com uma entrada lateral "eventos capturados (JSON)" chegando ao
validador e uma seta pontilhada para o futuro CI.

### 3 títulos alternativos

1. Data Quality começa na coleta, não no warehouse
2. Um validador que explica o erro: QA de eventos em Node.js
3. Como um contrato de tracking barrou um vazamento de e-mail sem uma linha nova de código
