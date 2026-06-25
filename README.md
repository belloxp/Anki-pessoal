# Curva — flashcards com curva do esquecimento

App de flashcards (estilo Anki) para aprender idiomas, com repetição espaçada.
Frente/verso, exemplo, estudo nos dois sentidos (reconhecer ↔ produzir) e
agendamento por curva do esquecimento. É um **PWA**: dá pra instalar no iPhone/Android
como app, com ícone na tela inicial. Os dados sincronizam num **Postgres (Neon)**.

## Como funciona a curva (repetição espaçada)

Cada resposta reagenda o cartão (algoritmo tipo SM-2):

| Botão     | Efeito |
|-----------|--------|
| **Errei** | Volta hoje (reaprender) e reduz a facilidade (ease). |
| **Difícil** | Intervalo cresce devagar; reduz um pouco o ease. |
| **Bom**   | Intervalo expande: 1d → 3d → ~8d → ~20d → ~50d… |
| **Fácil** | Expande mais rápido e aumenta o ease. |

A lógica tem teste automatizado: `npm test` (roda 17 verificações sobre o
agendamento real extraído do `index.html`).

## Rodar local

```bash
npm install
cp .env.example .env          # e preencha a DATABASE_URL do Neon
npm run db:setup              # cria a tabela kv (uma vez)
npm run dev                   # http://localhost:4321
```

## Deploy

O segredo do banco **nunca** fica no código — vai numa variável de ambiente `DATABASE_URL`.
O repositório já está pronto para os dois caminhos:

### Vercel (recomendado, via GitHub)
1. Suba o repo no GitHub e importe em vercel.com.
2. Em **Settings → Environment Variables**, adicione `DATABASE_URL` com a string do Neon.
3. Deploy. A função `api/kv.js` cuida da sincronização.

### Railway / Render / qualquer host Node
- Comando de start: `npm start` (sobe o `server.mjs`, que serve o site + `/api/kv`).
- Defina a variável `DATABASE_URL`.

## Instalar no iPhone

Abra a URL no **Safari** → botão **Compartilhar** → **Adicionar à Tela de Início**.
O app abre em tela cheia, com ícone próprio. (O próprio app mostra essa dica.)

## Estrutura

```
index.html              app inteiro (UI + lógica da curva) — PWA
manifest.webmanifest    metadados do PWA (nome, ícones, cores)
sw.js                   service worker (funciona offline)
api/kv.js               função serverless (Vercel) — key/value no Neon
server.mjs              servidor Node de produção (Railway/Render) — mesmo /api/kv
icon-*.png              ícones do app (gerados por `npm run icons`)
scripts/                dev-server, gerador de ícones, testes, setup do banco
```

## Segurança

- `DATABASE_URL` só existe no servidor (env var) — nunca chega ao navegador.
- A API `/api/kv` não tem autenticação (app de uso pessoal). Mantenha a URL do
  deploy privada, ou adicione um token se for compartilhar.
