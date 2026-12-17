import {
  BasePlugin,
  InMemoryRunner,
  isFinalResponse,
  stringifyContent,
  type BaseTool,
  type Context,
} from "@google/adk";
import { createTravelApp, travelPlannerAgent } from "./agent.js";

const DEFAULT_PROMPT =
  "Prépare mon voyage de Paris (CDG) à Tokyo (HND) : vérifie la météo et le fuseau horaire à Paris et à Tokyo, puis recherche et réserve le vol le moins cher.";

/**
 * Plugin léger propagé aux sous-agents par AgentTool :
 * rend visibles les délégations du coordinateur et les appels d'outils internes des sous-agents.
 */
class TeamTracePlugin extends BasePlugin {
  constructor() {
    super("team_trace");
  }

  override async beforeToolCallback({
    tool,
    toolArgs,
    toolContext,
  }: {
    tool: BaseTool;
    toolArgs: Record<string, unknown>;
    toolContext: Context;
  }) {
    if (tool.name === "set_model_response") return undefined;
    const indent = toolContext.agentName === travelPlannerAgent.name ? "" : "  ";
    console.log(
      `${indent}[${toolContext.agentName}] [tool_call] ${tool.name}(${JSON.stringify(toolArgs)})`,
    );
    return undefined;
  }

  override async afterToolCallback({
    tool,
    toolContext,
    result,
  }: {
    tool: BaseTool;
    toolArgs: Record<string, unknown>;
    toolContext: Context;
    result: Record<string, unknown>;
  }) {
    if (tool.name === "set_model_response") return undefined;
    const indent = toolContext.agentName === travelPlannerAgent.name ? "" : "  ";
    console.log(
      `${indent}[${toolContext.agentName}] [tool_result] ${tool.name} -> ${JSON.stringify(result)}`,
    );
    return undefined;
  }
}

async function main() {
  const prompt = process.argv.slice(2).join(" ").trim() || DEFAULT_PROMPT;
  const app = createTravelApp([new TeamTracePlugin()]);
  const runner = new InMemoryRunner({ app });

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
