"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Props = {
  orderId: string;
  paid: boolean;
  fulfillment: string;
  trackingCode: string;
  note: string;
};

export default function OrderActions({ orderId, paid, fulfillment, trackingCode, note }: Props) {
  const router = useRouter();
  const [tracking, setTracking] = useState(trackingCode);
  const [noteText, setNoteText] = useState(note);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function send(body: Record<string, string>, done: string) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Não foi possível salvar.");
      setMessage(done);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível salvar.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="lith-order-actions">
      {!paid && <p className="lith-admin-empty">O envio só libera depois que o pagamento for aprovado.</p>}

      {paid && fulfillment === "NEW" && (
        <button className="lith-btn lith-btn--primary" disabled={busy} onClick={() => send({ action: "prepare" }, "Pedido em separação.")}>
          Começar a separar
        </button>
      )}

      {paid && (fulfillment === "NEW" || fulfillment === "PREPARING") && (
        <form
          className="lith-order-actions__ship"
          onSubmit={(e) => {
            e.preventDefault();
            send({ action: "ship", trackingCode: tracking }, "Pedido enviado. O cliente recebeu o rastreio por e-mail.");
          }}
        >
          <div className="lith-form-group">
            <label htmlFor="tracking">Código de rastreio dos Correios</label>
            <input
              id="tracking"
              className="lith-input"
              placeholder="AB123456789BR"
              value={tracking}
              onChange={(e) => setTracking(e.target.value)}
              required
            />
          </div>
          <button className="lith-btn lith-btn--primary" type="submit" disabled={busy}>
            Marcar como enviado
          </button>
        </form>
      )}

      {paid && fulfillment === "SHIPPED" && (
        <div className="lith-order-actions__row">
          <button className="lith-btn lith-btn--primary" disabled={busy} onClick={() => send({ action: "deliver" }, "Pedido marcado como entregue.")}>
            Marcar como entregue
          </button>
          <button className="lith-btn lith-btn--ghost" disabled={busy} onClick={() => send({ action: "reopen" }, "Pedido voltou para separação.")}>
            Desfazer envio
          </button>
        </div>
      )}

      {paid && fulfillment === "DELIVERED" && (
        <button className="lith-btn lith-btn--ghost" disabled={busy} onClick={() => send({ action: "reopen" }, "Pedido voltou para separação.")}>
          Desfazer entrega
        </button>
      )}

      <form
        className="lith-order-actions__note"
        onSubmit={(e) => {
          e.preventDefault();
          send({ action: "note", note: noteText }, "Anotação salva.");
        }}
      >
        <div className="lith-form-group">
          <label htmlFor="note">Anotação interna (o cliente não vê)</label>
          <textarea id="note" className="lith-input" rows={3} value={noteText} onChange={(e) => setNoteText(e.target.value)} />
        </div>
        <button className="lith-btn lith-btn--ghost lith-btn--sm" type="submit" disabled={busy}>
          Salvar anotação
        </button>
      </form>

      {message && <p className="lith-form-feedback lith-form-feedback--success">{message}</p>}
      {error && <p className="lith-admin-error">{error}</p>}
    </div>
  );
}
