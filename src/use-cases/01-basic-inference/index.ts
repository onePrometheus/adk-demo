import { InMemoryRunner, isFinalResponse, stringifyContent } from '@google/adk';
import { basicAgent } from './agent.js';

const DEFAULT_PROMPT =
  'Explique en quoi Google ADK diffère d’un simple appel direct à une API de LLM.';

async function main() {
  const prompt = process.argv.slice(2).join(' ').trim() || DEFAULT_PROMPT;

  // InMemoryRunner embarque les services en mémoire (session, artifacts, memory).
  const runner = new InMemoryRunner({ agent: basicAgent });

  console.log(`> ${prompt}\n`);

  // runEphemeral crée une session jetable le temps d'un tour unique.
  for await (const event of runner.runEphemeral({
    userId: 'cli-user',
    newMessage: { role: 'user', parts: [{ text: prompt }] },
  })) {
    if (event.errorCode || event.errorMessage) {
      throw new Error(
        `ADK error (${event.errorCode ?? 'unknown'}): ${event.errorMessage ?? ''}`,
      );
    }
    if (isFinalResponse(event)) {
      const text = stringifyContent(event).trim();
      if (text) console.log(text);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
