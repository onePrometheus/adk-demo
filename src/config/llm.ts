import {
  BaseLlm,
  type BaseLlmConnection,
  type LlmRequest,
  type LlmResponse,
} from "@google/adk";

// Charge .env automatiquement en Node 22+ (sans écraser les variables déjà exportées).
try {
  process.loadEnvFile();
} catch {
  // Pas de fichier .env présent : on continue avec process.env tel quel.
}

export interface ModelOptions {
  model?: string;
  temperature?: number;
  baseUrl?: string;
}

interface OllamaMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

interface OllamaChatResponse {
  message?: {
    role?: string;
    content?: string;
  };
}

/**
 * Adaptateur minimaliste de BaseLlm pour Ollama (/api/chat).
 * Permet d'exécuter Google ADK 100 % en local sans clé API.
 */
class OllamaLlm extends BaseLlm {
  static override readonly supportedModels = [/.*/];

  private readonly baseUrl: string;
  private readonly temperature?: number;

  constructor(options: {
    model: string;
    baseUrl: string;
    temperature?: number;
  }) {
    super({ model: options.model });
    this.baseUrl = options.baseUrl.replace(/\/$/, "");
    this.temperature = options.temperature;
  }

  override async *generateContentAsync(
    llmRequest: LlmRequest,
    _stream = false,
    abortSignal?: AbortSignal,
  ): AsyncGenerator<LlmResponse, void> {
    const messages = toOllamaMessages(llmRequest);

    const response = await fetch(`${this.baseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: abortSignal,
      body: JSON.stringify({
        model: this.model,
        messages,
        stream: false,
        options:
          this.temperature !== undefined
            ? { temperature: this.temperature }
            : undefined,
      }),
    });

    if (!response.ok) {
      const body = await response.text().catch(() => "");
      throw new Error(
        `Ollama error (${response.status}): ${body || response.statusText}`,
      );
    }

    const data = (await response.json()) as OllamaChatResponse;
    const text = data.message?.content ?? "";

    yield {
      content: {
        role: "model",
        parts: [{ text }],
      },
      turnComplete: true,
    };
  }

  override async connect(_llmRequest: LlmRequest): Promise<BaseLlmConnection> {
    throw new Error(
      "OllamaLlm does not support live bidirectional connections.",
    );
  }
}

function toOllamaMessages(llmRequest: LlmRequest): OllamaMessage[] {
  const messages: OllamaMessage[] = [];

  const sysInstruction = llmRequest.config?.systemInstruction;
  if (typeof sysInstruction === "string" && sysInstruction.trim()) {
    messages.push({ role: "system", content: sysInstruction });
  } else if (
    sysInstruction &&
    typeof sysInstruction === "object" &&
    "parts" in sysInstruction
  ) {
    const text = (sysInstruction.parts ?? [])
      .map((p) => ("text" in p && p.text ? p.text : ""))
      .join("\n")
      .trim();
    if (text) messages.push({ role: "system", content: text });
  }

  for (const content of llmRequest.contents) {
    const role = content.role === "model" ? "assistant" : "user";
    const text = (content.parts ?? [])
      .map((p) => ("text" in p && p.text ? p.text : ""))
      .join("\n");
    if (text) {
      messages.push({ role, content: text });
    }
  }

  return messages;
}

/**
 * Retourne un modèle ADK prêt à l'emploi :
 * - Gemini API (string résolue par ADK) si GOOGLE_API_KEY / GEMINI_API_KEY est présent
 * - Ollama local (ministral-3:3b) par défaut sinon
 */
export function createModel(overrides: ModelOptions = {}): string | BaseLlm {
  const hasGeminiKey = Boolean(
    process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY,
  );
  console.log("> Passage par les API Gemini:", hasGeminiKey);

  if (hasGeminiKey) {
    return (
      overrides.model ?? process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite"
    );
  }

  return new OllamaLlm({
    model: overrides.model ?? process.env.OLLAMA_MODEL ?? "ministral-3:3b",
    baseUrl:
      overrides.baseUrl ??
      process.env.OLLAMA_BASE_URL ??
      "http://localhost:11434",
    temperature: overrides.temperature,
  });
}
