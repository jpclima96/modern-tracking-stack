# ADR 0006 — Newsletter em três formatos

- **Status:** Substituído pelo [ADR 0007](./0007-newsletter-roteiro-e-texto-ditado.md) a partir da edição #05
- **Data:** 2026-12-07
- **Altera:** seção 16 do `CLAUDE.md` (convenção de arquivo da newsletter)

## Contexto

O projeto é conduzido inteiramente pelo celular. Markdown não cola bem no
editor de newsletter do LinkedIn (símbolos como `#` e `**` aparecem crus), e o
público da newsletter inclui pessoas não técnicas. Na edição #03 foram criadas,
sob demanda, uma versão técnica e uma versão amigável em texto puro.

## Decisão

A partir da Fase 3, cada edição da newsletter é entregue em três arquivos:

| Arquivo | Para quê |
|---------|----------|
| `NN-slug.md` | Artigo técnico canônico, com a estrutura da seção 16 |
| `NN-slug.tecnico.txt` | O mesmo artigo técnico em texto puro, pronto para colar |
| `NN-slug.linkedin.txt` | Versão amigável para não técnicos, em texto puro |

As versões `.txt` não usam sintaxe Markdown e evitam construções genéricas de
IA (como "não é X, é Y").

## Consequências

- O autor publica direto do celular, misturando as duas versões em texto.
- Três arquivos por edição exigem cuidado para não divergirem: o `.md` é a
  fonte; os `.txt` são derivados dele e escritos na mesma entrega.
- As edições #01 e #02 continuam só em `.md` até que se decida o contrário.

## Alternativas consideradas

- **Só `.md`**: obriga conversão manual no celular.
- **Só `.txt`**: perde a estrutura canônica e a legibilidade no GitHub.
- **Gerar os `.txt` por script a partir do `.md`**: resolveria a versão técnica,
  mas não a amigável, que é uma reescrita, não uma conversão.
