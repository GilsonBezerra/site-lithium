import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { normalizeOrderCode } from "@/lib/order-code";

// Consulta do cliente: código do pedido + e-mail da compra. Os dois
// precisam bater; a resposta de erro é a mesma nos dois casos para não
// revelar quais códigos existem.
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const code = normalizeOrderCode(body?.code);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";

  const notFound = NextResponse.json(
    { error: "Não encontramos um pedido com esse código e e-mail. Confira os dois e tente de novo." },
    { status: 404 }
  );
  if (!code || !email) return notFound;

  const order = await prisma.order.findUnique({ where: { code }, include: { items: true } });
  if (!order || order.payerEmail.trim().toLowerCase() !== email) return notFound;

  return NextResponse.json({
    code: order.code,
    createdAt: order.createdAt,
    status: order.status,
    fulfillment: order.fulfillment,
    trackingCode: order.trackingCode,
    shippedAt: order.shippedAt,
    deliveredAt: order.deliveredAt,
    items: order.items.map((i) => ({ title: i.title, quantity: i.quantity, unitPrice: Number(i.unitPrice) })),
    shippingCost: order.shippingCost != null ? Number(order.shippingCost) : null,
    amount: Number(order.amount),
    shipCity: order.shipCity,
    shipState: order.shipState,
  });
}
