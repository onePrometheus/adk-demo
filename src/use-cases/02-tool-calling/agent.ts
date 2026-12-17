import { LlmAgent } from "@google/adk";
import { createModel } from "../../config/llm.js";
import { tools } from "./tools.js";

/**
 * UC 02 — Agent équipé de FunctionTools typés (Zod).
 * ADK orchestre automatiquement la boucle LLM -> tool -> LLM jusqu'à la réponse finale.
 */
export const toolAgent = new LlmAgent({
  name: "tool_assistant",
  model: createModel(),
  generateContentConfig: { temperature: 0 },
  description: "Assistant capable de consulter la météo et d'effectuer des calculs.",
  instruction:
    "Tu es un assistant concis qui répond en français. Utilise systématiquement les outils disponibles pour obtenir la météo ou faire un calcul plutôt que d'inventer ou de calculer de tête.",
  tools,
});
