# adk-demo

Démonstrateur minimaliste **Google ADK** (`@google/adk`, TypeScript) — un concept par cas d'usage.

## Prérequis

- Node.js 22+
- En local (par défaut) : [Ollama](https://ollama.com) avec `ministral-3:3b` (`ollama pull ministral-3:3b`)
- Ou Gemini API : exporter `GOOGLE_API_KEY` (voir `.env.example`)

## Commandes

```bash
npm run typecheck
npm run uc:01 -- "Ton prompt personnalisé"
```

## Cas d'usage

| UC | Script | Concept |
|---|---|---|
| **01** | `npm run uc:01` | Inférence simple (`LlmAgent` + `InMemoryRunner`) |
