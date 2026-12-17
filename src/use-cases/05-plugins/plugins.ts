import {
  PolicyOutcome,
  ReflectAndRetryToolPlugin,
  SecurityPlugin,
  type BasePolicyEngine,
  type PolicyCheckResult,
  type ToolCallPolicyContext,
} from "@google/adk";

const MAX_AUTO_REFUND_EUR = 100;

/**
 * Moteur de politique transversal branché sur SecurityPlugin.
 * Bloque tout remboursement dépassant le plafond sans toucher au code de refund_order.
 */
class RefundPolicyEngine implements BasePolicyEngine {
  async evaluate({
    tool,
    toolArgs,
  }: ToolCallPolicyContext): Promise<PolicyCheckResult> {
    if (tool.name !== "refund_order") {
      return { outcome: PolicyOutcome.ALLOW };
    }

    const amount = Number(toolArgs.amountEur ?? 0);
    if (amount > MAX_AUTO_REFUND_EUR) {
      return {
        outcome: PolicyOutcome.DENY,
        reason: `Remboursement de ${amount} EUR refusé par la politique de sécurité (plafond automatique : ${MAX_AUTO_REFUND_EUR} EUR). Escalade manager requise.`,
      };
    }

    return { outcome: PolicyOutcome.ALLOW };
  }
}

export function createPlugins() {
  return [
    // 1. Sécurité : évalue chaque appel d'outil avant exécution via BasePolicyEngine.
    new SecurityPlugin({ policyEngine: new RefundPolicyEngine() }),

    // 2. Résilience : intercepte les exceptions d'outils et guide le LLM pour corriger son appel.
    new ReflectAndRetryToolPlugin({
      maxRetries: 2,
      throwExceptionIfRetryExceeded: false,
    }),
  ];
}
