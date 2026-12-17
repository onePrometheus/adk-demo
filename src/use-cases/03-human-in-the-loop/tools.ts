import { FunctionTool } from "@google/adk";
import { z } from "zod";

export interface HitlConfirmationPayload {
  patch?: Record<string, unknown>;
  reason?: string;
}

const ACCOUNTS: Record<string, { owner: string; balanceEur: number }> = {
  "ACC-001": { owner: "Acme SAS", balanceEur: 12_450 },
  "ACC-002": { owner: "Studio Nova", balanceEur: 3_820 },
};

/**
 * Outil en lecture seule : s'exécute immédiatement sans interruption HITL.
 */
export const getAccountBalanceTool = new FunctionTool({
  name: "get_account_balance",
  description: "Consulte le solde actuel d'un compte bancaire (lecture seule).",
  parameters: z.object({
    accountId: z
      .string()
      .min(1)
      .describe("Identifiant du compte (ex: ACC-001, ACC-002)."),
  }),
  execute: ({ accountId }) => {
    const key = accountId.trim().toUpperCase();
    const account = ACCOUNTS[key];
    if (!account) {
      return {
        error: `Compte introuvable (${key}). Comptes disponibles : ${Object.keys(ACCOUNTS).join(", ")}.`,
      };
    }

    return {
      accountId: key,
      owner: account.owner,
      balanceEur: account.balanceEur,
      currency: "EUR",
    };
  },
});

export const sendEmailSchema = z.object({
  to: z.string().min(1).describe("Adresse email du destinataire."),
  subject: z.string().min(1).describe("Objet de l'email."),
  body: z.string().min(1).describe("Corps du message."),
});

/**
 * Outil sensible : déclenche une pause HITL via toolContext.requestConfirmation().
 * À la reprise, toolContext.toolConfirmation transporte la décision humaine
 * (approve, edit via payload.patch, ou reject via confirmed=false + payload.reason).
 */
export const sendEmailTool = new FunctionTool({
  name: "send_email",
  description:
    "Envoie un email à un destinataire externe. Action sensible soumise à validation humaine.",
  parameters: sendEmailSchema,
  execute: (args, toolContext) => {
    if (!toolContext) {
      throw new Error("Contexte d'outil manquant pour la validation HITL.");
    }

    // Passe 1 : aucune décision humaine encore reçue -> on met le run en pause.
    if (!toolContext.toolConfirmation) {
      toolContext.requestConfirmation({
        hint: "Valider l'envoi de l'email (approve / edit / reject).",
        payload: args,
      });
      toolContext.actions.skipSummarization = true;
      return {
        status: "pending_confirmation",
        message: "En attente de validation humaine.",
      };
    }

    const payload = toolContext.toolConfirmation.payload as
      | HitlConfirmationPayload
      | undefined;

    // Passe 2 (rejet) : retour explicite pour empêcher le modèle d'halluciner un succès.
    if (!toolContext.toolConfirmation.confirmed) {
      const reason = payload?.reason?.trim();
      return {
        status: "rejected",
        message: `Action rejetée par l'utilisateur (outil non exécuté)${reason ? ` : ${reason}` : "."}`,
      };
    }

    // Passe 2 (approbation ou édition) : fusionner le patch avec les args initiaux
    // puis re-valider avec Zod pour préserver tous les champs requis.
    const hasPatch =
      payload?.patch !== undefined && Object.keys(payload.patch).length > 0;
    const finalArgs = hasPatch
      ? sendEmailSchema.parse({ ...args, ...payload.patch })
      : args;

    return {
      status: "sent",
      edited: hasPatch,
      ...finalArgs,
    };
  },
});

export const tools = [getAccountBalanceTool, sendEmailTool];
