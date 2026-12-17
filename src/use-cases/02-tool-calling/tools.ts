import { FunctionTool } from "@google/adk";
import { z } from "zod";

const WEATHER_DB: Record<string, { tempC: number; condition: string }> = {
  paris: { tempC: 14, condition: "nuageux" },
  lyon: { tempC: 17, condition: "ensoleillé" },
  tokyo: { tempC: 22, condition: "dégagé" },
  "new york": { tempC: 9, condition: "pluvieux" },
};

export const getWeatherTool = new FunctionTool({
  name: "get_weather",
  description: "Retourne la météo actuelle simulée pour une ville donnée.",
  parameters: z.object({
    city: z.string().describe("Nom de la ville (ex: Paris, Tokyo, Lyon)."),
    unit: z
      .enum(["celsius", "fahrenheit"])
      .optional()
      .describe("Unité de température souhaitée (celsius par défaut)."),
  }),
  execute: ({ city, unit = "celsius" }) => {
    const entry = WEATHER_DB[city.trim().toLowerCase()];
    if (!entry) {
      return {
        city,
        error: `Ville inconnue. Villes disponibles : ${Object.keys(WEATHER_DB).join(", ")}.`,
      };
    }

    const temperature =
      unit === "fahrenheit"
        ? Math.round(((entry.tempC * 9) / 5 + 32) * 10) / 10
        : entry.tempC;

    return {
      city,
      temperature,
      unit,
      condition: entry.condition,
    };
  },
});

export const calculateTool = new FunctionTool({
  name: "calculate",
  description: "Effectue une opération arithmétique simple sur deux nombres.",
  parameters: z.object({
    operation: z
      .enum(["add", "sub", "mul", "div"])
      .describe("Opération : add, sub, mul ou div."),
    a: z.number().describe("Premier opérande."),
    b: z.number().describe("Second opérande."),
  }),
  execute: ({ operation, a, b }) => {
    if (operation === "div" && b === 0) {
      return { error: "Division par zéro impossible." };
    }

    const ops = {
      add: a + b,
      sub: a - b,
      mul: a * b,
      div: a / b,
    };

    return { operation, a, b, result: ops[operation] };
  },
});

export const tools = [getWeatherTool, calculateTool];
