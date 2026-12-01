import { randomInt } from "crypto";

// Sem 0/O, 1/I/L: o cliente digita esse código, então nada de letras
// que se confundem.
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

export function generateOrderCode(): string {
  let body = "";
  for (let i = 0; i < 6; i++) body += ALPHABET[randomInt(ALPHABET.length)];
  return `LI-${body}`;
}

// Aceita "li-7k2q9m", " LI 7K2Q9M " etc. e devolve "LI-7K2Q9M", ou null.
export function normalizeOrderCode(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const compact = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const body = compact.startsWith("LI") ? compact.slice(2) : compact;
  if (body.length !== 6 || body.split("").some((c) => !ALPHABET.includes(c))) return null;
  return `LI-${body}`;
}
