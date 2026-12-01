"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { initMercadoPago, Payment } from "@mercadopago/sdk-react";
import type { IPaymentFormData } from "@mercadopago/sdk-react/esm/bricks/payment/type";
import type { CartItem } from "@/lib/cart-context";
import { UFS } from "@/lib/shipping";

let mpInitialized = false;

const brl = (n: number) => `R$ ${n.toFixed(2).replace(".", ",")}`;

type Form = {
  name: string;
  email: string;
  phone: string;
  zip: string;
  street: string;
  number: string;
  complement: string;
  district: string;
  city: string;
  state: string;
};

const EMPTY: Form = { name: "", email: "", phone: "", zip: "", street: "", number: "", complement: "", district: "", city: "", state: "" };
const SAVED_KEY = "lithium-checkout";

export default function CheckoutSheet({
  items,
  total,
  onSuccess,
}: {
  items: CartItem[];
  total: number;
  onSuccess: () => void;
}) {
  const [form, setForm] = useState<Form>(EMPTY);
  const [shipping, setShipping] = useState<{ price: number; region: string } | null>(null);
  const [step, setStep] = useState<"dados" | "brick" | "pix" | "done">("dados");
  const [preferenceId, setPreferenceId] = useState("");
  const [orderId, setOrderId] = useState("");
  const [code, setCode] = useState("");
  const [amount, setAmount] = useState(0);
  const [pix, setPix] = useState<{ qrCode?: string; qrCodeBase64?: string } | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const publicKey = process.env.NEXT_PUBLIC_MP_PUBLIC_KEY;
    if (publicKey && !mpInitialized) {
      initMercadoPago(publicKey, { locale: "pt-BR" });
      mpInitialized = true;
    }
    // Quem já comprou não precisa digitar o endereço de novo.
    try {
      const saved = localStorage.getItem(SAVED_KEY);
      if (saved) setForm({ ...EMPTY, ...JSON.parse(saved) });
    } catch {
      // sem dados salvos
    }
  }, []);

  // Frete muda com o estado.
  useEffect(() => {
    if (!form.state) {
      setShipping(null);
      return;
    }
    let cancelled = false;
    fetch(`/api/store/shipping?uf=${form.state}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => !cancelled && setShipping(data))
      .catch(() => !cancelled && setShipping(null));
    return () => {
      cancelled = true;
    };
  }, [form.state]);

  const set = (field: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [field]: e.target.value }));

  // Preenche rua, bairro, cidade e estado pelo CEP (ViaCEP).
  async function fillFromZip() {
    const digits = form.zip.replace(/\D/g, "");
    if (digits.length !== 8) return;
    try {
      const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
      const data = await res.json();
      if (data.erro) {
        setError("CEP não encontrado. Confira ou preencha o endereço à mão.");
        return;
      }
      setError("");
      setForm((f) => ({
        ...f,
        street: data.logradouro || f.street,
        district: data.bairro || f.district,
        city: data.localidade || f.city,
        state: data.uf || f.state,
      }));
    } catch {
      // Sem internet para o ViaCEP: a pessoa preenche à mão.
    }
  }

  async function startCheckout(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const { name, email, phone, ...address } = form;
      const res = await fetch("/api/store/preference", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: items.map((i) => ({ workId: i.workId, quantity: i.quantity })),
          customer: { name, email, phone },
          address,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Não foi possível iniciar o pagamento.");
      try {
        localStorage.setItem(SAVED_KEY, JSON.stringify(form));
      } catch {
        // armazenamento indisponível
      }
      setPreferenceId(data.preferenceId);
      setOrderId(data.orderId);
      setCode(data.code);
      setAmount(data.amount);
      setStep("brick");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível iniciar o pagamento.");
    } finally {
      setLoading(false);
    }
  }

  async function handleBrickSubmit({ formData }: IPaymentFormData) {
    setError("");
    const res = await fetch("/api/store/payment", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...formData, orderId, payerEmail: form.email }),
    });
    const data = await res.json();

    if (!res.ok) {
      setError(data.error || "Pagamento recusado.");
      return;
    }

    if (data.pixQrCode) {
      setPix({ qrCode: data.pixQrCode, qrCodeBase64: data.pixQrCodeBase64 });
      setStep("pix");
    } else {
      setStep("done");
    }
    onSuccess();
  }

  const orderLink = code ? `/pedido?codigo=${encodeURIComponent(code)}` : "/pedido";

  return (
    <div className="lith-checkout">
      {step === "dados" && (
        <form onSubmit={startCheckout}>
          <fieldset className="lith-fieldset">
            <legend>Seus dados</legend>
            <div className="lith-form-group">
              <label htmlFor="co-name">Nome completo</label>
              <input id="co-name" className="lith-input" value={form.name} onChange={set("name")} autoComplete="name" required />
            </div>
            <div className="lith-form-group">
              <label htmlFor="co-email">E-mail</label>
              <input id="co-email" className="lith-input" type="email" value={form.email} onChange={set("email")} autoComplete="email" required />
            </div>
            <div className="lith-form-group">
              <label htmlFor="co-phone">Celular com DDD</label>
              <input id="co-phone" className="lith-input" type="tel" value={form.phone} onChange={set("phone")} autoComplete="tel" required />
            </div>
          </fieldset>

          <fieldset className="lith-fieldset">
            <legend>Entrega</legend>
            <div className="lith-form-group">
              <label htmlFor="co-zip">CEP</label>
              <input
                id="co-zip"
                className="lith-input"
                inputMode="numeric"
                value={form.zip}
                onChange={set("zip")}
                onBlur={fillFromZip}
                autoComplete="postal-code"
                required
              />
            </div>
            <div className="lith-form-group">
              <label htmlFor="co-street">Rua</label>
              <input id="co-street" className="lith-input" value={form.street} onChange={set("street")} autoComplete="address-line1" required />
            </div>
            <div className="lith-form-row">
              <div className="lith-form-group">
                <label htmlFor="co-number">Número</label>
                <input id="co-number" className="lith-input" value={form.number} onChange={set("number")} required />
              </div>
              <div className="lith-form-group">
                <label htmlFor="co-complement">Complemento</label>
                <input id="co-complement" className="lith-input" value={form.complement} onChange={set("complement")} autoComplete="address-line2" />
              </div>
            </div>
            <div className="lith-form-group">
              <label htmlFor="co-district">Bairro</label>
              <input id="co-district" className="lith-input" value={form.district} onChange={set("district")} required />
            </div>
            <div className="lith-form-row">
              <div className="lith-form-group">
                <label htmlFor="co-city">Cidade</label>
                <input id="co-city" className="lith-input" value={form.city} onChange={set("city")} autoComplete="address-level2" required />
              </div>
              <div className="lith-form-group">
                <label htmlFor="co-state">Estado</label>
                <select id="co-state" className="lith-input" value={form.state} onChange={set("state")} required>
                  <option value="">UF</option>
                  {UFS.map((uf) => (
                    <option key={uf} value={uf}>
                      {uf}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </fieldset>

          <dl className="lith-summary">
            <dt>Produtos</dt>
            <dd>{brl(total)}</dd>
            <dt>Frete{shipping ? ` (${shipping.region})` : ""}</dt>
            <dd>{shipping ? brl(shipping.price) : "Informe o CEP"}</dd>
            <dt className="lith-summary__total">Total</dt>
            <dd className="lith-summary__total">{shipping ? brl(total + shipping.price) : "—"}</dd>
          </dl>

          {error && <p className="lith-admin-error" style={{ marginBottom: 16 }}>{error}</p>}
          <button className="lith-btn lith-btn--primary lith-btn--block" type="submit" disabled={loading}>
            {loading ? "Preparando..." : "Ir para o pagamento"}
          </button>
        </form>
      )}

      {step === "brick" && preferenceId && (
        <>
          <p style={{ marginBottom: 16, color: "var(--text-muted)" }}>
            Pedido {code}. Total com frete: <strong style={{ color: "var(--text)" }}>{brl(amount)}</strong>
          </p>
          {error && <p className="lith-admin-error" style={{ marginBottom: 16 }}>{error}</p>}
          <Payment
            initialization={{ amount, preferenceId }}
            onSubmit={handleBrickSubmit}
            onError={() => setError("Erro ao processar o pagamento.")}
            customization={{
              paymentMethods: {
                creditCard: "all",
                bankTransfer: "all",
                maxInstallments: 3,
              },
            }}
          />
        </>
      )}

      {step === "pix" && pix && (
        <div style={{ textAlign: "center" }}>
          <p style={{ marginBottom: 16 }}>Escaneie o QR Code ou copie o código Pix abaixo:</p>
          {pix.qrCodeBase64 && (
            <img
              src={`data:image/png;base64,${pix.qrCodeBase64}`}
              alt="QR Code Pix"
              style={{ width: 220, height: 220, margin: "0 auto 16px" }}
            />
          )}
          <textarea
            className="lith-input"
            readOnly
            rows={3}
            value={pix.qrCode}
            onClick={(e) => (e.target as HTMLTextAreaElement).select()}
          />
          <OrderCodeNote code={code} href={orderLink} />
        </div>
      )}

      {step === "done" && (
        <div>
          <p>Pagamento em processamento. Assim que for aprovado, mandamos a confirmação para {form.email}.</p>
          <OrderCodeNote code={code} href={orderLink} />
        </div>
      )}
    </div>
  );
}

function OrderCodeNote({ code, href }: { code: string; href: string }) {
  return (
    <div className="lith-order-code">
      <p>Guarde o código do seu pedido:</p>
      <strong>{code}</strong>
      <Link href={href} className="lith-link">
        Acompanhar o pedido
      </Link>
    </div>
  );
}
