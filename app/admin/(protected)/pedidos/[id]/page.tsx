import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { PAYMENT_LABEL, FULFILLMENT_LABEL, PAYMENT_METHOD_LABEL } from "@/lib/order-labels";
import { formatPrice } from "@/lib/shelf";
import { trackingUrl } from "@/lib/order-mail";
import OrderActions from "@/components/OrderActions";
import CopyButton from "@/components/CopyButton";

export const dynamic = "force-dynamic";

const fmt = (d: Date | null) => (d ? d.toLocaleString("pt-BR") : "");

export default async function PedidoAdminPage({ params }: { params: { id: string } }) {
  const order = await prisma.order.findUnique({ where: { id: params.id }, include: { items: true } });
  if (!order) notFound();

  const zip = order.shipZip ? `${order.shipZip.slice(0, 5)}-${order.shipZip.slice(5)}` : "";
  const addressLines = order.shipStreet
    ? [
        order.customerName ?? "",
        `${order.shipStreet}, ${order.shipNumber}${order.shipComplement ? `, ${order.shipComplement}` : ""}`,
        `${order.shipDistrict} - ${order.shipCity}/${order.shipState}`,
        `CEP ${zip}`,
      ]
    : [];

  return (
    <>
      <p className="lith-admin-back">
        <Link href="/admin/pedidos">Voltar aos pedidos</Link>
      </p>
      <div className="lith-admin__header">
        <h1>Pedido {order.code ?? "sem código"}</h1>
        <div className="lith-admin-row__badges">
          <span className={`lith-admin-status lith-admin-status--${order.status.toLowerCase()}`}>{PAYMENT_LABEL[order.status]}</span>
          {order.status === "APPROVED" && (
            <span className={`lith-admin-status lith-admin-status--ship-${order.fulfillment.toLowerCase()}`}>
              {FULFILLMENT_LABEL[order.fulfillment]}
            </span>
          )}
        </div>
      </div>

      <div className="lith-admin-grid">
        <section className="lith-admin-panel">
          <h2>Cliente</h2>
          <dl className="lith-admin-dl">
            <dt>Nome</dt>
            <dd>{order.customerName ?? "Não informado"}</dd>
            <dt>E-mail</dt>
            <dd>
              <a href={`mailto:${order.payerEmail}`}>{order.payerEmail}</a>
            </dd>
            <dt>Celular</dt>
            <dd>
              {order.customerPhone ? (
                <a href={`https://wa.me/55${order.customerPhone.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer">
                  {order.customerPhone}
                </a>
              ) : (
                "Não informado"
              )}
            </dd>
          </dl>
        </section>

        <section className="lith-admin-panel">
          <h2>Entrega</h2>
          {addressLines.length > 0 ? (
            <>
              <address className="lith-admin-address">
                {addressLines.map((l) => (
                  <span key={l}>{l}</span>
                ))}
              </address>
              <CopyButton text={addressLines.join("\n")} label="Copiar endereço" />
            </>
          ) : (
            <p className="lith-admin-empty">Pedido feito antes do cadastro de endereço.</p>
          )}
        </section>

        <section className="lith-admin-panel">
          <h2>Itens</h2>
          <dl className="lith-admin-dl">
            {order.items.map((i) => (
              <div key={i.id} style={{ display: "contents" }}>
                <dt>
                  {i.quantity}x {i.title}
                </dt>
                <dd>{formatPrice(Number(i.unitPrice) * i.quantity)}</dd>
              </div>
            ))}
            {order.shippingCost != null && (
              <>
                <dt>Frete</dt>
                <dd>{formatPrice(order.shippingCost)}</dd>
              </>
            )}
            <dt>
              <strong>Total</strong>
            </dt>
            <dd>
              <strong>{formatPrice(order.amount)}</strong>
            </dd>
          </dl>
        </section>

        <section className="lith-admin-panel">
          <h2>Pagamento</h2>
          <dl className="lith-admin-dl">
            <dt>Situação</dt>
            <dd>{PAYMENT_LABEL[order.status]}</dd>
            <dt>Forma</dt>
            <dd>{order.paymentMethod ? PAYMENT_METHOD_LABEL[order.paymentMethod] : "Não escolhida"}</dd>
            <dt>Mercado Pago</dt>
            <dd>{order.mpPaymentId ?? "Sem pagamento"}</dd>
            <dt>Criado em</dt>
            <dd>{fmt(order.createdAt)}</dd>
          </dl>
        </section>
      </div>

      <section className="lith-admin-panel" style={{ marginTop: 20 }}>
        <h2>Envio</h2>
        {order.trackingCode && (
          <p>
            Rastreio <strong>{order.trackingCode}</strong>
            {order.shippedAt ? `, postado em ${fmt(order.shippedAt)}` : ""}.{" "}
            <a href={trackingUrl(order.trackingCode)} target="_blank" rel="noopener noreferrer">
              Ver nos Correios
            </a>
          </p>
        )}
        {order.deliveredAt && <p>Entregue em {fmt(order.deliveredAt)}.</p>}
        <OrderActions
          orderId={order.id}
          paid={order.status === "APPROVED"}
          fulfillment={order.fulfillment}
          trackingCode={order.trackingCode ?? ""}
          note={order.adminNote ?? ""}
        />
      </section>
    </>
  );
}
