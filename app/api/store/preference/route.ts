import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { Preference } from "mercadopago";
import { mpClient } from "@/lib/mercadopago";
import { prisma } from "@/lib/prisma";
import { PIX_ENABLED, isBuyable } from "@/lib/payment-config";
import { mergeRates, normalizeCep, regionOf } from "@/lib/shipping";
import { generateOrderCode } from "@/lib/order-code";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

type CartLine = { workId: string; quantity: number };
type Customer = { name?: string; email?: string; phone?: string };
type Address = {
  zip?: string;
  street?: string;
  number?: string;
  complement?: string;
  district?: string;
  city?: string;
  state?: string;
};

const clean = (v: unknown, max = 120) => (typeof v === "string" ? v.trim().slice(0, max) : "");

// Cria o pedido (com endereço e frete) e a Preference que o Payment Brick
// usa para inicializar (Pix + cartão).
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const { items, customer, address } = (body || {}) as { items?: CartLine[]; customer?: Customer; address?: Address };

  const name = clean(customer?.name);
  const email = clean(customer?.email);
  const phone = clean(customer?.phone, 30);
  const zip = normalizeCep(address?.zip);
  const ship = {
    street: clean(address?.street),
    number: clean(address?.number, 20),
    complement: clean(address?.complement),
    district: clean(address?.district),
    city: clean(address?.city),
    state: clean(address?.state, 2).toUpperCase(),
  };
  const region = regionOf(ship.state);

  if (!items || !Array.isArray(items) || items.length === 0) {
    return NextResponse.json({ error: "Seu carrinho está vazio." }, { status: 400 });
  }
  if (!name || !EMAIL_RE.test(email) || phone.replace(/\D/g, "").length < 10) {
    return NextResponse.json({ error: "Confira nome, e-mail e telefone com DDD." }, { status: 400 });
  }
  if (!zip || !ship.street || !ship.number || !ship.district || !ship.city || !region) {
    return NextResponse.json({ error: "Confira o endereço de entrega: CEP, rua, número, bairro, cidade e estado." }, { status: 400 });
  }

  const works = await prisma.work.findMany({ where: { id: { in: items.map((i) => i.workId) } } });
  const workById = new Map(works.map((w) => [w.id, w]));

  const lines: { work: (typeof works)[number]; quantity: number }[] = [];
  for (const item of items) {
    const work = workById.get(item.workId);
    const quantity = Math.max(1, Math.floor(Number(item.quantity) || 1));
    if (!work || !isBuyable(work)) {
      return NextResponse.json({ error: `A obra "${work?.title ?? item.workId}" não está disponível para venda.` }, { status: 404 });
    }
    lines.push({ work, quantity });
  }

  const shippingCost = mergeRates(await prisma.shippingRate.findMany())[region];
  const subtotal = lines.reduce((sum, l) => sum + Number(l.work.price) * l.quantity, 0);
  const amount = Math.round((subtotal + shippingCost) * 100) / 100;

  // Código único; numa colisão (raríssima) tenta de novo.
  let order: Awaited<ReturnType<typeof prisma.order.create>> | null = null;
  for (let attempt = 0; attempt < 5 && !order; attempt++) {
    try {
      order = await prisma.order.create({
        data: {
          code: generateOrderCode(),
          payerEmail: email,
          customerName: name,
          customerPhone: phone,
          shipZip: zip,
          shipStreet: ship.street,
          shipNumber: ship.number,
          shipComplement: ship.complement || null,
          shipDistrict: ship.district,
          shipCity: ship.city,
          shipState: ship.state,
          shippingCost,
          amount,
          status: "PENDING",
          items: {
            create: lines.map((l) => ({
              workId: l.work.id,
              title: l.work.title,
              unitPrice: l.work.price!,
              quantity: l.quantity,
            })),
          },
        },
      });
    } catch (err) {
      if (!(err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002")) throw err;
    }
  }
  if (!order) {
    return NextResponse.json({ error: "Não foi possível criar o pedido. Tente novamente." }, { status: 500 });
  }

  try {
    const preference = new Preference(mpClient);
    const result = await preference.create({
      body: {
        items: [
          ...lines.map((l) => ({
            id: l.work.id,
            title: l.work.title,
            description: `${l.work.title} — Lithium Entertainment`,
            quantity: l.quantity,
            unit_price: Number(l.work.price),
            currency_id: "BRL",
          })),
          { id: "frete", title: "Frete", quantity: 1, unit_price: shippingCost, currency_id: "BRL" },
        ],
        payer: { email, name },
        metadata: { order_id: order.id },
        external_reference: order.id,
        payment_methods: {
          excluded_payment_types: [{ id: "ticket" }],
          excluded_payment_methods: PIX_ENABLED ? [] : [{ id: "pix" }],
          installments: 3,
        },
        back_urls: {
          success: `${SITE_URL}/loja/sucesso`,
          failure: `${SITE_URL}/loja/erro`,
          pending: `${SITE_URL}/loja/pendente`,
        },
        notification_url: `${SITE_URL}/api/webhooks/mercadopago`,
        expires: true,
        expiration_date_to: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
      },
    });

    await prisma.order.update({ where: { id: order.id }, data: { mpPreferenceId: result.id } });

    return NextResponse.json({
      preferenceId: result.id,
      orderId: order.id,
      code: order.code,
      subtotal,
      shippingCost,
      amount,
    });
  } catch (err) {
    console.error("Erro ao criar preference do Mercado Pago:", err);
    await prisma.order.update({ where: { id: order.id }, data: { status: "REJECTED" } });
    return NextResponse.json({ error: "Não foi possível iniciar o pagamento. Tente novamente." }, { status: 500 });
  }
}
