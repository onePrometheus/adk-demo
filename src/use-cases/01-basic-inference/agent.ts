import { LlmAgent } from '@google/adk';
import { createModel } from '../../config/llm.js';

/**
 * UC 01 — Agent d'inférence simple, sans outils ni mémoire persistante.
 */
export const basicAgent = new LlmAgent({
  name: 'basic_assistant',
  model: createModel(),
  description: 'Assistant généraliste concis.',
  instruction:
    'Tu es un assistant technique concis et précis. Réponds en français en 3 à 5 phrases maximum.',
});
