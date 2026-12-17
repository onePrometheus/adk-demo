import {
  InMemoryRunner,
  stringifyContent,
} from "@google/adk";
import { reviewWorkflow } from "./workflow.js";

const DEFAULT_PROMPT =
  "Migrer notre traitement synchrone d'export PDF vers une architecture asynchrone à base de file de messages et workers sans serveur.";

async function main() {
  const prompt = process.argv.slice(2).join(" ").trim() || DEFAULT_PROMPT;

  // InMemoryRunner accepte directement un Workflow comme racine exécutable.
  const runner = new InMemoryRunner({ agent: reviewWorkflow });

  console.log(`> ${prompt}\n`);

  let finalOutput = "";

  for await (const event of runner.runEphemeral({
    userId: "cli-user",
    newMessage: { role: "user", parts: [{ text: prompt }] },
  })) {
    if (event.errorCode || event.errorMessage) {
      throw new Error(
        `ADK error (${event.errorCode ?? "unknown"}): ${event.errorMessage ?? ""}`,
      );
    }

    const node = event.author ?? "workflow";
    const branch = event.branch ? ` (${event.branch})` : "";

    if (event.route !== undefined) {
      console.log(`[node:${node}${branch}] route -> ${JSON.stringify(event.route)}`);
      continue;
    }

    if (node === "final_brief") {
      const text = stringifyContent(event).trim();
      if (text) finalOutput = text;
      console.log(`[node:${node}] terminé`);
      continue;
    }

    if (node === "merge_reviews") {
      console.log(`[node:${node}] audits agrégés (fan-in OK)`);
      continue;
    }

    if (node !== reviewWorkflow.name && event.output !== undefined) {
      const preview = String(event.output).replace(/\s+/g, " ").slice(0, 110);
      console.log(`[node:${node}${branch}] ${preview}...`);
    }
  }

  if (finalOutput) {
    console.log(`\n══════════════════════════════════════════════════`);
    console.log(finalOutput);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
