import { FunctionTool } from "@google/adk";
import { z } from "zod";

const ORDERS: Record<
  string,
  { customer: string; item: string; totalEur: number; status: string }
> = {
  "ORD-1042": {
    customer: "Alice Martin",
    item: "Casque studio pro",
    totalEur: 180,
    status: "delivered",
  },
  "ORD-1007": {
    customer: "Bob Leroy",
    item: "Clavier mécanique",
    totalEur: 95,
    status: "delivered",
  },
};

/**
 * Outil volontairement strict sur le format : lève une exception si le préfixe "ORD-" manque.
 * ReflectAndRetryToolPlugin intercepte cette erreur pour guider le LLM vers le bon format.
 */
export const getOrderTool = new FunctionTool({
  name: "get_order",
  description: "Consulte les détails d'une commande client par son identifiant.",
  parameters: z.object({
    orderId: z.string().min(1).describe("Identifiant de commande."),
  }),
  execute: ({ orderId }) => {
    const normalized = orderId.trim().toUpperCase();
    if (!/^ORD-\d+$/.test(normalized)) {
      throw new Error(
        `Format d'identifiant invalide ("${orderId}"). Attendu : préfixe "ORD-" suivi de chiffres (ex: "ORD-1042").`,
      );
    }

    const order = ORDERS[normalized];
    if (!order) {
      return { error: `Commande introuvable : ${normalized}.` };
    }

    return { orderId: normalized, ...order };
  },
});

/**
 * Outil de remboursement : aucune règle de sécurité n'est codée ici.
 * Le plafond est appliqué de façon transversale par SecurityPlugin sur l'App.
 */
export const refundOrderTool = new FunctionTool({
  name: "refund_order",
  description: "Effectue un remboursement sur une commande client.",
  parameters: z.object({
    orderId: z.string().min(1).describe("Identifiant de commande (ex: ORD-1007)."),
    // Note : éviter .positive() avec Zod v4 + Gemini API (émet exclusiveMinimum, rejeté par l'API).
    amountEur: z.number().describe("Montant positif à rembourser en euros."),
  }),
  execute: ({ orderId, amountEur }) => {
    if (amountEur <= 0) {
      throw new Error(`Le montant à rembourser doit être strictement positif (reçu : ${amountEur}).`);
    }
    const normalized = orderId.trim().toUpperCase();
    if (!ORDERS[normalized]) {
      return { error: `Commande introuvable : ${normalized}.` };
    }

    return {
      status: "refunded",
      orderId: normalized,
      amountEur,
      reference: `REF-${normalized}-${amountEur}`,
    };
  },
});

export const tools = [getOrderTool, refundOrderTool];
