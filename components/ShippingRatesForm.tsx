"use client";

import { useState } from "react";
import { REGIONS, REGION_LABEL, type Region } from "@/lib/shipping";

const UFS_BY_REGION: Record<Region, string> = {
  N: "AC, AM, AP, PA, RO, RR, TO",
  NE: "AL, BA, CE, MA, PB, PE, PI, RN, SE",
  CO: "DF, GO, MS, MT",
  SE: "ES, MG, RJ, SP",
  S: "PR, RS, SC",
};

export default function ShippingRatesForm({ rates }: { rates: Record<Region, number> }) {
  const [values, setValues] = useState<Record<Region, string>>(
    Object.fromEntries(REGIONS.map((r) => [r, rates[r].toFixed(2).replace(".", ",")])) as Record<Region, string>
  );
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [error, setError] = useState("");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setStatus("saving");
    setError("");
    const res = await fetch("/api/shipping-rates", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setStatus("saved");
    } else {
      setStatus("error");
      setError(data.error || "Não foi possível salvar.");
    }
  }

  return (
    <form className="lith-admin-form" onSubmit={save}>
      {REGIONS.map((r) => (
        <div className="lith-form-group" key={r}>
          <label htmlFor={`rate-${r}`}>
            {REGION_LABEL[r]} <small style={{ color: "var(--text-muted)", fontWeight: 400 }}>({UFS_BY_REGION[r]})</small>
          </label>
          <input
            id={`rate-${r}`}
            className="lith-input"
            inputMode="decimal"
            value={values[r]}
            onChange={(e) => {
              setValues((v) => ({ ...v, [r]: e.target.value }));
              setStatus("idle");
            }}
            required
          />
        </div>
      ))}
      {error && <p className="lith-admin-error" style={{ marginBottom: 16 }}>{error}</p>}
      {status === "saved" && <p className="lith-form-feedback lith-form-feedback--success">Tabela salva.</p>}
      <button className="lith-btn lith-btn--primary" type="submit" disabled={status === "saving"}>
        {status === "saving" ? "Salvando..." : "Salvar tabela"}
      </button>
    </form>
  );
}
