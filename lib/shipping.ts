// Frete fixo por região, calculado pela UF do endereço de entrega.
// Os valores padrão são uma estimativa de PAC para um pacote pequeno
// (uma HQ); o painel em /admin/frete sobrescreve qualquer um deles.

export const REGIONS = ["N", "NE", "CO", "SE", "S"] as const;
export type Region = (typeof REGIONS)[number];

export const REGION_LABEL: Record<Region, string> = {
  N: "Norte",
  NE: "Nordeste",
  CO: "Centro-Oeste",
  SE: "Sudeste",
  S: "Sul",
};

export const DEFAULT_RATES: Record<Region, number> = {
  N: 38,
  NE: 32,
  CO: 28,
  SE: 22,
  S: 25,
};

const UF_REGION: Record<string, Region> = {
  AC: "N", AP: "N", AM: "N", PA: "N", RO: "N", RR: "N", TO: "N",
  AL: "NE", BA: "NE", CE: "NE", MA: "NE", PB: "NE", PE: "NE", PI: "NE", RN: "NE", SE: "NE",
  DF: "CO", GO: "CO", MT: "CO", MS: "CO",
  ES: "SE", MG: "SE", RJ: "SE", SP: "SE",
  PR: "S", RS: "S", SC: "S",
};

export const UFS = Object.keys(UF_REGION).sort();

export function regionOf(uf: string | null | undefined): Region | null {
  if (!uf) return null;
  return UF_REGION[uf.trim().toUpperCase()] ?? null;
}

// Junta os valores salvos no banco com os padrões.
export function mergeRates(saved: { region: string; price: unknown }[]): Record<Region, number> {
  const rates = { ...DEFAULT_RATES };
  for (const row of saved) {
    if ((REGIONS as readonly string[]).includes(row.region)) rates[row.region as Region] = Number(row.price);
  }
  return rates;
}

// "01310-100" ou "01310100" -> "01310100"; qualquer outra coisa -> null.
export function normalizeCep(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const digits = raw.replace(/\D/g, "");
  return digits.length === 8 ? digits : null;
}
