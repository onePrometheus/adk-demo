import { FunctionTool } from "@google/adk";
import { z } from "zod";

const WEATHER_DB: Record<
  string,
  { tempC: number; condition: string; timezone: string; coords: { lat: number; lng: number } }
> = {
  paris: {
    tempC: 14,
    condition: "nuageux",
    timezone: "UTC+1",
    coords: { lat: 48.8566, lng: 2.3522 },
  },
  tokyo: {
    tempC: 22,
    condition: "ensoleillé",
    timezone: "UTC+9",
    coords: { lat: 35.6762, lng: 139.6503 },
  },
  lyon: {
    tempC: 17,
    condition: "dégagé",
    timezone: "UTC+1",
    coords: { lat: 45.764, lng: 4.8357 },
  },
  londres: {
    tempC: 11,
    condition: "pluvieux",
    timezone: "UTC+0",
    coords: { lat: 51.5072, lng: -0.1276 },
  },
  "new york": {
    tempC: 9,
    condition: "venteux",
    timezone: "UTC-5",
    coords: { lat: 40.7128, lng: -74.006 },
  },
};

interface FlightOption {
  flightId: string;
  airline: string;
  origin: string;
  destination: string;
  durationHours: number;
  priceEur: number;
}

const FLIGHTS_DB: FlightOption[] = [
  {
    flightId: "AF276",
    airline: "Air France",
    origin: "CDG",
    destination: "HND",
    durationHours: 13.5,
    priceEur: 920,
  },
  {
    flightId: "JL046",
    airline: "Japan Airlines",
    origin: "CDG",
    destination: "HND",
    durationHours: 13.0,
    priceEur: 1_050,
  },
  {
    flightId: "NH216",
    airline: "ANA",
    origin: "CDG",
    destination: "HND",
    durationHours: 14.0,
    priceEur: 790,
  },
  {
    flightId: "AF006",
    airline: "Air France",
    origin: "CDG",
    destination: "JFK",
    durationHours: 8.5,
    priceEur: 640,
  },
  {
    flightId: "BA303",
    airline: "British Airways",
    origin: "CDG",
    destination: "LHR",
    durationHours: 1.3,
    priceEur: 145,
  },
];

export const getWeatherTool = new FunctionTool({
  name: "get_weather",
  description: "Retourne la météo actuelle simulée pour une ville.",
  parameters: z.object({
    city: z.string().min(1).describe("Nom de la ville (ex: Paris, Tokyo)."),
  }),
  execute: ({ city }) => {
    const entry = WEATHER_DB[city.trim().toLowerCase()];
    if (!entry) {
      return {
        error: `Ville inconnue (${city}). Villes disponibles : ${Object.keys(WEATHER_DB).join(", ")}.`,
      };
    }
    return { city, tempC: entry.tempC, condition: entry.condition };
  },
});

export const geocodeCityTool = new FunctionTool({
  name: "geocode_city",
  description: "Retourne les coordonnées GPS et le fuseau horaire d'une ville.",
  parameters: z.object({
    city: z.string().min(1).describe("Nom de la ville (ex: Paris, Tokyo)."),
  }),
  execute: ({ city }) => {
    const entry = WEATHER_DB[city.trim().toLowerCase()];
    if (!entry) {
      return { error: `Ville inconnue (${city}).` };
    }
    return { city, timezone: entry.timezone, ...entry.coords };
  },
});

export const searchFlightsTool = new FunctionTool({
  name: "search_flights",
  description: "Recherche les vols disponibles entre deux aéroports (codes IATA).",
  parameters: z.object({
    origin: z.string().min(3).describe("Code IATA de départ (ex: CDG)."),
    destination: z.string().min(3).describe("Code IATA d'arrivée (ex: HND)."),
  }),
  execute: ({ origin, destination }) => {
    const from = origin.trim().toUpperCase();
    const to = destination.trim().toUpperCase();
    const matches = FLIGHTS_DB.filter(
      (f) => f.origin === from && f.destination === to,
    );

    if (matches.length === 0) {
      return {
        origin: from,
        destination: to,
        flights: [],
        error: `Aucun vol trouvé entre ${from} et ${to}.`,
      };
    }

    return { origin: from, destination: to, flights: matches };
  },
});

export const bookFlightTool = new FunctionTool({
  name: "book_flight",
  description: "Réserve un vol à partir de son identifiant (flightId).",
  parameters: z.object({
    flightId: z.string().min(1).describe("Identifiant du vol (ex: NH216)."),
  }),
  execute: ({ flightId }) => {
    const id = flightId.trim().toUpperCase();
    const flight = FLIGHTS_DB.find((f) => f.flightId === id);
    if (!flight) {
      return { error: `Vol introuvable (${id}).` };
    }

    return {
      flightId: flight.flightId,
      airline: flight.airline,
      priceEur: flight.priceEur,
      confirmationId: `CONF-${flight.flightId}-2026`,
      status: "confirmed",
    };
  },
});
