# adk-demo

Démonstrateur minimaliste **Google ADK** (`@google/adk`, TypeScript) — un concept par cas d'usage.

## Prérequis

- Node.js 22+
- Une clé API Gemini (`GOOGLE_API_KEY`) dans `.env` (voir `.env.example`)

## Commandes

```bash
npm run typecheck
npm run uc:01 -- "Ton prompt personnalisé"
npm run uc:02 -- "Ton prompt personnalisé"
npm run uc:03 -- "Ton prompt personnalisé"
npm run uc:04 -- "Ton prompt personnalisé"
npm run uc:05 -- "Ton prompt personnalisé"
npm run uc:06 -- "Ton prompt personnalisé"
```

## Cas d'usage

| UC | Script | Concept |
|---|---|---|
| **01** | `npm run uc:01` | Inférence simple (`LlmAgent` + `InMemoryRunner`) |
| **02** | `npm run uc:02` | Appel d'outils (`LlmAgent` + `FunctionTool` Zod) |
| **03** | `npm run uc:03` | Human-in-the-loop (`ToolConfirmation` : `approve` / `edit` / `reject`) |
| **04** | `npm run uc:04` | Équipe multi-agents (`AgentTool` + `App` + `GlobalInstructionPlugin`) |
| **05** | `npm run uc:05` | Plugins transversaux (`SecurityPlugin` + `ReflectAndRetryToolPlugin`) |
| **06** | `npm run uc:06` | Workflow en graphe (`Workflow`, `FunctionNode`, boucle, fan-out parallèle & `JoinNode`) |
