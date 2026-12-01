import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { PAYMENT_LABEL, FULFILLMENT_LABEL } from "@/lib/order-labels";
import { formatPrice } from "@/lib/shelf";

export const dynamic = "force-dynamic";

const FILTERS = {
  despachar: { label: "A despachar", where: { status: "APPROVED", fulfillment: { in: ["NEW", "PREPARING"] } } },
  enviados: { label: "Enviados", where: { status: "APPROVED", fulfillment: "SHIPPED" } },
  pendentes: { label: "Aguardando pagamento", where: { status: "PENDING" } },
  todos: { label: "Todos", where: {} },
} satisfies Record<string, { label: string; where: Prisma.OrderWhereInput }>;

type FilterKey = keyof typeof FILTERS;

export default async function PedidosPage({ searchParams }: { searchParams: { filtro?: string } }) {
  const key: FilterKey = searchParams.filtro && searchParams.filtro in FILTERS ? (searchParams.filtro as FilterKey) : "despachar";

  const [orders, counts] = await Promise.all([
    prisma.order.findMany({
      where: FILTERS[key].where,
      include: { items: true },
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
    Promise.all((Object.keys(FILTERS) as FilterKey[]).map((k) => prisma.order.count({ where: FILTERS[k].where }))),
  ]);

  return (
    <>
      <div className="lith-admin__header">
        <h1>Pedidos</h1>
        <a href="/admin/frete" className="lith-btn lith-btn--ghost lith-btn--sm">
          Tabela de frete
        </a>
      </div>

      <nav className="lith-admin-tabs" aria-label="Filtrar pedidos">
        {(Object.keys(FILTERS) as FilterKey[]).map((k, i) => (
          <Link key={k} href={`/admin/pedidos?filtro=${k}`} aria-current={k === key ? "page" : undefined}>
            {FILTERS[k].label} <span>{counts[i]}</span>
          </Link>
        ))}
      </nav>

      <div className="lith-admin-list">
        {orders.map((order) => (
          <Link className="lith-admin-row" key={order.id} href={`/admin/pedidos/${order.id}`}>
            <div className="lith-admin-row__body">
              <p className="lith-admin-row__title">
                {order.code ?? "Sem código"} · {order.customerName ?? order.payerEmail}
              </p>
              <p className="lith-admin-row__meta">
                {order.items.map((item) => `${item.quantity}x ${item.title}`).join(", ")} · {formatPrice(order.amount)} ·{" "}
                {new Date(order.createdAt).toLocaleString("pt-BR")}
                {order.shipCity ? ` · ${order.shipCity}/${order.shipState}` : ""}
              </p>
            </div>
            <div className="lith-admin-row__badges">
              <span className={`lith-admin-status lith-admin-status--${order.status.toLowerCase()}`}>{PAYMENT_LABEL[order.status]}</span>
              {order.status === "APPROVED" && (
                <span className={`lith-admin-status lith-admin-status--ship-${order.fulfillment.toLowerCase()}`}>
                  {FULFILLMENT_LABEL[order.fulfillment]}
                </span>
              )}
            </div>
          </Link>
        ))}
        {orders.length === 0 && <p className="lith-admin-empty">Nenhum pedido nesta lista.</p>}
      </div>
    </>
  );
}
