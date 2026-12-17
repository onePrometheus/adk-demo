import {
  InMemoryRunner,
  getFunctionCalls,
  getFunctionResponses,
  isFinalResponse,
  stringifyContent,
} from "@google/adk";
import { toolAgent } from "./agent.js";

const DEFAULT_PROMPT =
  "Quelle météo fait-il à Paris et à Tokyo ? Calcule aussi l'écart de température entre les deux villes.";

async function main() {
  const prompt = process.argv.slice(2).join(" ").trim() || DEFAULT_PROMPT;
  const runner = new InMemoryRunner({ agent: toolAgent });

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
