"use client";

import { useState } from "react";
import { PAYMENT_LABEL } from "@/lib/order-labels";

type OrderView = {
  code: string;
  createdAt: string;
  status: string;
  fulfillment: string;
  trackingCode: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  items: { title: string; quantity: number; unitPrice: number }[];
  shippingCost: number | null;
  amount: number;
  shipCity: string | null;
  shipState: string | null;
};

const brl = (n: number) => `R$ ${n.toFixed(2).replace(".", ",")}`;
const date = (d: string | null) => (d ? new Date(d).toLocaleDateString("pt-BR") : "");

// Etapas que o cliente vê, na ordem em que acontecem.
function steps(o: OrderView) {
  const paid = o.status === "APPROVED";
  const order = ["NEW", "PREPARING", "SHIPPED", "DELIVERED"];
  const at = order.indexOf(o.fulfillment);
  return [
    { label: "Pedido recebido", done: true, when: date(o.createdAt) },
    { label: "Pagamento aprovado", done: paid, when: "" },
    { label: "Em separação", done: paid && at >= 1, when: "" },
    { label: "Enviado", done: paid && at >= 2, when: date(o.shippedAt) },
    { label: "Entregue", done: paid && at >= 3, when: date(o.deliveredAt) },
  ];
}

export default function OrderLookup({ initialCode }: { initialCode: string }) {
  const [code, setCode] = useState(initialCode);
  const [email, setEmail] = useState("");
  const [order, setOrder] = useState<OrderView | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function lookup(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/pedido", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setOrder(data);
    } catch (err) {
      setOrder(null);
      setError(err instanceof Error && err.message ? err.message : "Não foi possível consultar agora. Tente de novo.");
    } finally {
      setLoading(false);
    }
  }

  const stopped = order && (order.status === "REJECTED" || order.status === "CANCELLED");

  return (
    <>
      <form onSubmit={lookup} className="lith-lookup">
        <div className="lith-form-group">
          <label htmlFor="pd-code">Código do pedido</label>
          <input id="pd-code" className="lith-input" value={code} onChange={(e) => setCode(e.target.value)} required />
        </div>
        <div className="lith-form-group">
          <label htmlFor="pd-email">E-mail da compra</label>
          <input id="pd-email" className="lith-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div className="lith-form-group">
          <button className="lith-btn lith-btn--primary" type="submit" disabled={loading}>
            {loading ? "Consultando..." : "Consultar"}
          </button>
        </div>
      </form>

      {error && <p className="lith-admin-error">{error}</p>}

      {order && (
        <section className="lith-order" aria-live="polite">
          <h2>Pedido {order.code}</h2>

          {stopped ? (
            <p className="lith-order__alert">
              {PAYMENT_LABEL[order.status]}. Se você já pagou, fale com a gente pelo contato do site informando o código.
            </p>
          ) : (
            <ol className="lith-steps">
              {steps(order).map((s) => (
                <li key={s.label} className={s.done ? "is-done" : ""}>
                  <span>{s.label}</span>
                  {s.done && s.when && <small>{s.when}</small>}
                </li>
              ))}
            </ol>
          )}

          {order.trackingCode && (
            <p className="lith-order__tracking">
              Rastreio: <strong>{order.trackingCode}</strong>{" "}
              <a
                className="lith-link"
                href={`https://rastreamento.correios.com.br/app/index.php?objeto=${encodeURIComponent(order.trackingCode)}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                Rastrear nos Correios
              </a>
            </p>
          )}

          <dl className="lith-summary">
            {order.items.map((i) => (
              <div key={i.title} style={{ display: "contents" }}>
                <dt>
                  {i.quantity}x {i.title}
                </dt>
                <dd>{brl(i.unitPrice * i.quantity)}</dd>
              </div>
            ))}
            {order.shippingCost != null && (
              <>
                <dt>Frete{order.shipCity ? ` para ${order.shipCity}/${order.shipState}` : ""}</dt>
                <dd>{brl(order.shippingCost)}</dd>
              </>
            )}
            <dt className="lith-summary__total">Total</dt>
            <dd className="lith-summary__total">{brl(order.amount)}</dd>
          </dl>
        </section>
      )}
    </>
  );
}
