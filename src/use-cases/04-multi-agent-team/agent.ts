import {
  AgentTool,
  App,
  GlobalInstructionPlugin,
  LlmAgent,
  type BasePlugin,
} from "@google/adk";
import { z } from "zod";
import { createModel } from "../../config/llm.js";
import {
  bookFlightTool,
  geocodeCityTool,
  getWeatherTool,
  searchFlightsTool,
} from "./tools.js";

/**
 * Sous-agent météo : s'exécute en session isolée, sans interaction utilisateur,
 * et peut être appelé en parallèle sur plusieurs villes par le coordinateur.
 */
export const weatherAgent = new LlmAgent({
  name: "weather_checker",
  model: createModel(),
  generateContentConfig: { temperature: 0 },
  description:
    "Vérifie la météo actuelle et le fuseau horaire d'une ville donnée.",
  instruction:
    "Utilise get_weather et geocode_city pour la ville demandée, puis résume en une phrase factuelle (température, conditions, fuseau horaire).",
  inputSchema: z.object({
    city: z.string().min(1).describe("Nom de la ville à consulter."),
  }),
  tools: [getWeatherTool, geocodeCityTool],
});

/**
 * Sous-agent vols : orchestre plusieurs outils (recherche -> réservation)
 * et retourne un objet structuré validé par outputSchema au coordinateur.
 */
export const flightAgent = new LlmAgent({
  name: "flight_booker",
  model: createModel(),
  generateContentConfig: { temperature: 0 },
  description:
    "Recherche les vols disponibles entre deux aéroports et réserve l'option adaptée.",
  instruction: [
    "Utilise search_flights pour trouver les vols entre origin et destination.",
    "Sélectionne le vol le moins cher si strategy vaut 'cheapest' (par défaut) ou le plus rapide si strategy vaut 'fastest'.",
    "Réserve-le ensuite avec book_flight et renvoie le résultat structuré.",
  ].join(" "),
  inputSchema: z.object({
    origin: z.string().min(3).describe("Code IATA de départ (ex: CDG)."),
    destination: z.string().min(3).describe("Code IATA d'arrivée (ex: HND)."),
    strategy: z
      .enum(["cheapest", "fastest"])
      .optional()
      .describe("Critère de sélection du vol (cheapest par défaut)."),
  }),
  outputSchema: z.object({
    flightId: z.string().describe("Identifiant du vol réservé."),
    airline: z.string().describe("Compagnie aérienne."),
    confirmationId: z.string().describe("Numéro de confirmation."),
    priceEur: z.number().describe("Prix total en euros."),
    status: z.string().describe("Statut de la réservation."),
  }),
  tools: [searchFlightsTool, bookFlightTool],
});

/**
 * UC 04 — Coordinateur d'équipe multi-agents.
 *
 * Aucun outil métier direct : il délègue à weather_checker et flight_booker via AgentTool
 * (équivalent TypeScript ADK 2.6 de la délégation automatique par sous-agents avec
 * retour automatique au parent, contexte isolé et appels parallèles).
 */
export const travelPlannerAgent = new LlmAgent({
  name: "travel_planner",
  model: createModel(),
  generateContentConfig: { temperature: 0 },
  description:
    "Coordinateur de voyage qui délègue météo et réservation de vol à des sous-agents spécialisés.",
  instruction: [
    "Tu coordonnes la préparation du voyage en déléguant aux sous-agents spécialisés :",
    "- weather_checker pour la météo et le fuseau horaire (appelle-le pour chaque ville mentionnée) ;",
    "- flight_booker pour rechercher et réserver un vol.",
    "Ne devine jamais une météo, un horaire ou un prix : délègue systématiquement puis synthétise clairement le plan de voyage.",
  ].join("\n"),
  tools: [
    new AgentTool({ agent: weatherAgent }),
    new AgentTool({ agent: flightAgent }),
  ],
});

const TEAM_GLOBAL_INSTRUCTION =
  "Règle globale d'équipe : réponds toujours en français, de manière concise et factuelle, en t'appuyant uniquement sur les résultats des outils.";

/**
 * Encapsule le coordinateur dans un App ADK avec GlobalInstructionPlugin,
 * propagé automatiquement aux sous-agents invoqués via AgentTool.
 */
export function createTravelApp(extraPlugins: BasePlugin[] = []): App {
  return new App({
    name: "travel_planner_team",
    rootAgent: travelPlannerAgent,
    plugins: [
      new GlobalInstructionPlugin(TEAM_GLOBAL_INSTRUCTION),
      ...extraPlugins,
    ],
  });
}
