# Newsletter — Building a Modern Tracking Stack

Uma edição por fase do projeto. Desde a edição #05, o texto publicado é do
autor: o Claude escreve um roteiro com os fatos da fase, o autor dita o texto
no celular e o Claude faz só uma revisão leve
([ADR 0007](../../docs/decisions/0007-newsletter-roteiro-e-texto-ditado.md);
regras completas na seção 16 do `CLAUDE.md`).

## Como ditar pelo celular

1. Abra o `NN-slug.roteiro.md` da fase e leia os tópicos e as perguntas.
2. Abra qualquer campo de texto (Notas, ou a própria conversa) e toque no
   microfone do teclado.
3. Fale como se estivesse explicando a fase para um colega. Pode seguir a ordem
   do roteiro ou não. Não precisa falar pontuação.
4. Cole a transcrição na conversa com o Claude.
5. O Claude devolve o texto revisado, salvo em `NN-slug.txt`, e a lista do que
   alterou. Erros de fato ou trechos confusos voltam como pergunta para você.

Dica: dá para ditar em partes (uma seção por vez) e colar tudo junto no final.

## Edições

| # | Fase | Arquivos | Situação |
|---|------|----------|----------|
| 01 | 0 — Fundação | `01-tracking-nao-comeca-no-gtm.md` | Escrita pelo Claude (formato antigo) |
| 02 | 1 — Tracking Plan | `02-tracking-plan-como-contrato-de-dados.md` | Escrita pelo Claude (formato antigo) |
| 03 | 2 — GTM + dataLayer | `03-datalayer-como-api.md`, `.tecnico.txt`, `.linkedin.txt` | Escrita pelo Claude (formato antigo) |
| 04 | 3 — QA de eventos | `04-data-quality-comeca-na-coleta.md`, `.tecnico.txt`, `.linkedin.txt` | Escrita pelo Claude (formato antigo) |
| 05 | 4 — Ingestão | `05-ingestao-ga4-airbyte.roteiro.md` | Roteiro pronto — aguardando ditado |
| 06 | 5 — dbt staging | `06-dbt-staging-offline.roteiro.md` | Roteiro pronto — aguardando ditado |
| 07 | 6 — Marts e métricas | `07-marts-roas-atribuicao.roteiro.md` | Roteiro pronto — aguardando ditado |
| 08 | 7 — Data Quality avançada | `08-data-quality-no-warehouse.roteiro.md` | Roteiro pronto — aguardando ditado |

Situações possíveis a partir da #05: **roteiro pronto** → **texto recebido** →
**texto revisado** → **publicado**.
