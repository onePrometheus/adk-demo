import {
  InMemoryRunner,
  getFunctionCalls,
  getFunctionResponses,
  isFinalResponse,
  stringifyContent,
} from "@google/adk";
import { supportApp } from "./agent.js";

// Scénario conçu pour déclencher les 2 plugins en un seul run :
// 1) "1042" (sans "ORD-") -> erreur interceptée par ReflectAndRetryToolPlugin -> auto-correction en "ORD-1042"
// 2) remboursement 180 EUR -> bloqué par SecurityPlugin (> 100 EUR)
// 3) remboursement 45 EUR sur ORD-1007 -> autorisé par SecurityPlugin
const DEFAULT_PROMPT =
  "Consulte la commande 1042 puis rembourse-la intégralement (180 EUR), et rembourse aussi 45 EUR sur la commande ORD-1007.";

async function main() {
  const prompt = process.argv.slice(2).join(" ").trim() || DEFAULT_PROMPT;
  const runner = new InMemoryRunner({ app: supportApp });

  console.log(`> ${prompt}\n`);

  for await (const event of runner.runEphemeral({
    userId: "cli-user",
    newMessage: { role: "user", parts: [{ text: prompt }] },
  })) {
    if (event.errorCode || event.errorMessage) {
      throw new Error(
        `ADK error (${event.errorCode ?? "unknown"}): ${event.errorMessage ?? ""}`,
      );
    }

    for (const call of getFunctionCalls(event)) {
      console.log(`[tool_call] ${call.name}(${JSON.stringify(call.args ?? {})})`);
    }

    for (const res of getFunctionResponses(event)) {
      console.log(`[tool_result] ${res.name} -> ${JSON.stringify(res.response)}`);
    }

    if (isFinalResponse(event)) {
      const text = stringifyContent(event).trim();
      if (text) console.log(`\n${text}`);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
