// Charge .env automatiquement en Node 22+ (sans écraser les variables déjà exportées).
try {
  process.loadEnvFile();
} catch {
  // Pas de fichier .env présent : on continue avec process.env tel quel.
}

export interface ModelOptions {
  model?: string;
}

const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

/**
 * Retourne l'identifiant du modèle Gemini résolu nativement par ADK.
 * Requiert GOOGLE_API_KEY ou GEMINI_API_KEY dans l'environnement (.env).
 */
export function createModel(overrides: ModelOptions = {}): string {
  if (!process.env.GOOGLE_API_KEY && !process.env.GEMINI_API_KEY) {
    throw new Error(
      "Variable GOOGLE_API_KEY (ou GEMINI_API_KEY) manquante. Configurez votre fichier .env.",
    );
  }

  return overrides.model ?? process.env.GEMINI_MODEL ?? DEFAULT_GEMINI_MODEL;
}
