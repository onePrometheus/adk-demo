import { App, LlmAgent } from "@google/adk";
import { createModel } from "../../config/llm.js";
import { createPlugins } from "./plugins.js";
import { tools } from "./tools.js";

/**
 * UC 05 — Agent support client protégé par des plugins ADK (App).
 * L'agent ne connaît ni le plafond de sécurité ni la mécanique de retry.
 */
export const supportAgent = new LlmAgent({
  name: "support_assistant",
  model: createModel(),
  generateContentConfig: { temperature: 0 },
  description: "Assistant support client capable de consulter et rembourser des commandes.",
  instruction: [
    "Tu es un assistant support client concis qui répond en français.",
    "Utilise get_order avec l'identifiant tel que fourni par l'utilisateur pour consulter une commande.",
    "Utilise refund_order pour effectuer chaque remboursement demandé.",
    "Si un remboursement est refusé par la politique de sécurité, ne tente pas de le contourner en le découpant : informe simplement l'utilisateur du refus.",
  ].join(" "),
  tools,
});

export const supportApp = new App({
  name: "adk_demo_plugins",
  rootAgent: supportAgent,
  plugins: createPlugins(),
});
