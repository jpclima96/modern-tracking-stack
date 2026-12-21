# ADR 0007 — Newsletter: roteiro + texto ditado pelo autor

- **Status:** Aceito
- **Data:** 2026-12-07
- **Substitui:** [ADR 0006](./0006-newsletter-em-tres-formatos.md), a partir da edição #05

## Contexto

Até a edição #04, o Claude escrevia o artigo completo (em `.md` e em duas
versões `.txt`). Ao publicar a #04 no Substack, o detector de IA da plataforma
(Pangram) classificou o texto como 100% gerado por IA — o que é verdade.

A newsletter apresenta o trabalho do autor. Publicar texto inteiramente gerado
como se fosse escrita própria engana o leitor, e tentar "disfarçar" o texto
para passar no detector seria a mesma coisa por outro caminho. O projeto, as
decisões e os testes são do autor; a redação também deve ser.

## Decisão

A partir da edição #05, o fluxo da newsletter passa a ser:

1. **Roteiro (Claude).** Depois da implementação da fase, o Claude escreve
   `NN-slug.roteiro.md`: fatos da fase em tópicos curtos, resultados reais dos
   testes, decisões, trade-offs e perguntas para guiar o ditado. O roteiro
   **não** traz prosa pronta para publicar.
2. **Ditado (autor).** O autor grava no celular, com as próprias palavras, e
   cola a transcrição na conversa.
3. **Revisão leve (Claude).** Só pontuação, maiúsculas, erros de digitação,
   grafia de termos técnicos mal transcritos, quebra em parágrafos e vícios de
   fala repetidos. Nenhuma frase é acrescentada ou reescrita. Erros de fato são
   apontados ao autor, não corrigidos em silêncio.
4. **Texto final.** Salvo como `NN-slug.txt`, em texto puro, pronto para colar.

## Consequências

- O texto publicado é do autor. Quando o detector marcar "com assistência de
  IA", a marcação é verdadeira, e o autor pode declarar o processo no botão de
  declaração do Substack.
- A etapa CRIAR CONTEÚDO do Claude termina com o roteiro. O texto ditado é um
  passo do autor e não bloqueia a fase seguinte; o andamento de cada edição
  fica registrado em `content/newsletter/README.md`.
- As edições #01 a #04 permanecem como foram escritas, como registro histórico.

## Alternativas consideradas

- **Manter o artigo gerado e declarar a assistência**: honesto, mas o texto
  continuaria sendo do Claude, e a voz da newsletter não seria a do autor.
- **Reescrever o texto para não ser detectado**: recusada. Serviria apenas para
  esconder a autoria do leitor.
- **Autor escrever do zero, sem roteiro**: mais trabalho no celular e maior
  risco de afirmar algo que o projeto não sustenta. O roteiro dá a base factual.
