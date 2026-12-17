import { createInterface, type Interface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import {
  InMemoryRunner,
  REQUEST_CONFIRMATION_FUNCTION_CALL_NAME,
  getFunctionCalls,
  getFunctionResponses,
  isFinalResponse,
  stringifyContent,
} from "@google/adk";
import { hitlAgent } from "./agent.js";
import type { HitlConfirmationPayload } from "./tools.js";

const DEFAULT_PROMPT =
  "Vérifie le solde du compte ACC-001 puis envoie un email récapitulatif à finance@acme.fr.";

interface PendingConfirmation {
  confirmationCallId: string;
  toolName: string;
  args: Record<string, unknown>;
}

interface ConfirmationDecision {
  confirmed: boolean;
  payload?: HitlConfirmationPayload;
}

async function promptDecision(
  rl: Interface,
  pending: PendingConfirmation,
): Promise<ConfirmationDecision> {
  console.log("\n──────────────────────────────────────────────────");
  console.log(`[HITL] Validation requise pour : ${pending.toolName}`);
  for (const [key, value] of Object.entries(pending.args)) {
    console.log(`  ${key}: ${JSON.stringify(value)}`);
  }
  console.log("──────────────────────────────────────────────────");

  while (true) {
    const choice = (
      await rl.question("Action [a=approve / e=edit / r=reject] : ")
    )
      .trim()
      .toLowerCase();

    if (choice === "a" || choice === "approve" || choice === "y" || choice === "yes") {
      return { confirmed: true };
    }

    if (choice === "e" || choice === "edit") {
      console.log("Laissez vide pour conserver la valeur actuelle :");
      const patch: Record<string, unknown> = {};
      for (const [key, current] of Object.entries(pending.args)) {
        const next = (await rl.question(`  ${key} [${String(current)}] : `)).trim();
        if (next) patch[key] = next;
      }
      return {
        confirmed: true,
        payload: Object.keys(patch).length > 0 ? { patch } : undefined,
      };
    }

    if (choice === "r" || choice === "reject" || choice === "n" || choice === "no") {
      const reason = (await rl.question("Motif du rejet (optionnel) : ")).trim();
      return {
        confirmed: false,
        payload: reason ? { reason } : undefined,
      };
    }

    console.log("Choix invalide. Tapez a (approve), e (edit) ou r (reject).");
  }
}

async function main() {
  const prompt = process.argv.slice(2).join(" ").trim() || DEFAULT_PROMPT;
  const appName = "adk-demo-hitl";
  const userId = "cli-user";

  // Le HITL nécessite une session persistée entre la pause et la reprise (runAsync, pas runEphemeral).
  const runner = new InMemoryRunner({ agent: hitlAgent, appName });
  const session = await runner.sessionService.createSession({ appName, userId });

  const rl = createInterface({ input, output });
  console.log(`> ${prompt}\n`);

  try {
    let nextMessage:
      | { role: "user"; parts: Array<Record<string, unknown>> }
      | undefined = {
      role: "user",
      parts: [{ text: prompt }],
    };

    while (nextMessage) {
      const pendingConfirmations: PendingConfirmation[] = [];

      for await (const event of runner.runAsync({
        userId,
        sessionId: session.id,
        newMessage: nextMessage,
      })) {
        if (event.errorCode || event.errorMessage) {
          throw new Error(
            `ADK error (${event.errorCode ?? "unknown"}): ${event.errorMessage ?? ""}`,
          );
        }

        for (const call of getFunctionCalls(event)) {
          if (call.name === REQUEST_CONFIRMATION_FUNCTION_CALL_NAME && call.id) {
            const original = (call.args?.originalFunctionCall ?? {}) as {
              name?: string;
              args?: Record<string, unknown>;
            };
            pendingConfirmations.push({
              confirmationCallId: call.id,
              toolName: original.name ?? "unknown",
              args: original.args ?? {},
            });
            continue;
          }
          console.log(`[tool_call] ${call.name}(${JSON.stringify(call.args ?? {})})`);
        }

        for (const res of getFunctionResponses(event)) {
          console.log(
            `[tool_result] ${res.name} -> ${JSON.stringify(res.response)}`,
          );
        }

        if (isFinalResponse(event)) {
          const text = stringifyContent(event).trim();
          if (text) console.log(`\n${text}`);
        }
      }

      if (pendingConfirmations.length === 0) {
        nextMessage = undefined;
        continue;
      }

      // On renvoie la décision humaine via un functionResponse adk_request_confirmation :
      // ADK reprend automatiquement l'appel d'outil suspendu avec toolContext.toolConfirmation.
      const responseParts: Array<Record<string, unknown>> = [];
      for (const pending of pendingConfirmations) {
        const decision = await promptDecision(rl, pending);
        responseParts.push({
          functionResponse: {
            id: pending.confirmationCallId,
            name: REQUEST_CONFIRMATION_FUNCTION_CALL_NAME,
            response: decision,
          },
        });
      }

      nextMessage = { role: "user", parts: responseParts };
      console.log("");
    }
  } finally {
    rl.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
