import { LlmAgent } from "@google/adk";
import { createModel } from "../../config/llm.js";
import { tools } from "./tools.js";

/**
 * UC 03 — Agent avec Human-in-the-loop (HITL).
 * Les outils en lecture seule s'exécutent librement ; les actions sensibles
 * (send_email) mettent l'invocation en pause jusqu'à validation humaine.
 */
export const hitlAgent = new LlmAgent({
  name: "hitl_assistant",
  model: createModel(),
  generateContentConfig: { temperature: 0 },
  description:
    "Assistant financier pouvant consulter un solde et envoyer un email après validation.",
  instruction: [
    "Tu es un assistant concis qui répond en français.",
    "Utilise get_account_balance pour consulter un compte avant de rédiger un récapitulatif.",
    "Utilise send_email lorsqu'un envoi d'email est demandé.",
    "Si un outil indique qu'une action a été rejetée par l'utilisateur, ne réessaie pas et informe clairement l'utilisateur que l'action n'a pas été exécutée.",
  ].join(" "),
  tools,
});
