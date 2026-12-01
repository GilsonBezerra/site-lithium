import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { sendShippedEmail } from "@/lib/order-mail";

type Action =
  | { action: "prepare" }
  | { action: "ship"; trackingCode?: string }
  | { action: "deliver" }
  | { action: "reopen" }
  | { action: "note"; note?: string };

// Andamento do envio, feito pelo painel. Só pedidos pagos andam.
export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  if (!(await getServerSession(authOptions))) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }
  const body = (await req.json().catch(() => null)) as Action | null;
  const order = await prisma.order.findUnique({ where: { id: params.id } });
  if (!order || !body) return NextResponse.json({ error: "Pedido não encontrado." }, { status: 404 });

  if (body.action === "note") {
    const note = typeof body.note === "string" ? body.note.trim().slice(0, 2000) : "";
    await prisma.order.update({ where: { id: order.id }, data: { adminNote: note || null } });
    return NextResponse.json({ ok: true });
  }

  if (order.status !== "APPROVED") {
    return NextResponse.json({ error: "Só dá para despachar pedidos com pagamento aprovado." }, { status: 409 });
  }

  switch (body.action) {
    case "prepare":
      await prisma.order.update({ where: { id: order.id }, data: { fulfillment: "PREPARING" } });
      break;
    case "ship": {
      const tracking = typeof body.trackingCode === "string" ? body.trackingCode.trim().toUpperCase().replace(/\s/g, "") : "";
      if (!/^[A-Z0-9]{8,20}$/.test(tracking)) {
        return NextResponse.json({ error: "Informe o código de rastreio dos Correios (ex.: AB123456789BR)." }, { status: 400 });
      }
      await prisma.order.update({
        where: { id: order.id },
        data: { fulfillment: "SHIPPED", trackingCode: tracking, shippedAt: new Date() },
      });
      await sendShippedEmail(order.id);
      break;
    }
    case "deliver":
      await prisma.order.update({ where: { id: order.id }, data: { fulfillment: "DELIVERED", deliveredAt: new Date() } });
      break;
    case "reopen":
      // Desfaz um "Enviado"/"Entregue" marcado por engano; mantém o rastreio.
      await prisma.order.update({ where: { id: order.id }, data: { fulfillment: "PREPARING", deliveredAt: null } });
      break;
    default:
      return NextResponse.json({ error: "Ação desconhecida." }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
