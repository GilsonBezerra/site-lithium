import { prisma } from "./prisma";
import { transporter } from "./mailer";
import { formatPrice } from "./shelf";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://www.lithiumentertainment.com.br";
const FROM = `"Lithium Entertainment" <${process.env.SMTP_USER}>`;

function esc(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function trackingUrl(code: string): string {
  return `https://rastreamento.correios.com.br/app/index.php?objeto=${encodeURIComponent(code)}`;
}

function lookupUrl(code: string): string {
  return `${SITE_URL}/pedido?codigo=${encodeURIComponent(code)}`;
}

// Manda a confirmação uma única vez por pedido, mesmo que o cartão
// (resposta imediata) e o webhook do Mercado Pago cheguem juntos.
export async function sendOrderConfirmation(orderId: string): Promise<void> {
  const claimed = await prisma.order.updateMany({
    where: { id: orderId, status: "APPROVED", confirmationSentAt: null, code: { not: null } },
    data: { confirmationSentAt: new Date() },
  });
  if (claimed.count === 0) return;

  const order = await prisma.order.findUnique({ where: { id: orderId }, include: { items: true } });
  if (!order?.code) return;

  const lines = order.items.map((i) => `${i.quantity}x ${i.title}: ${formatPrice(Number(i.unitPrice) * i.quantity)}`);
  try {
    await transporter.sendMail({
      from: FROM,
      to: order.payerEmail,
      subject: `Pedido ${order.code} confirmado`,
      text: [
        `Olá, ${order.customerName ?? ""}!`,
        "",
        `Recebemos o pagamento do seu pedido ${order.code}.`,
        ...lines,
        order.shippingCost != null ? `Frete: ${formatPrice(order.shippingCost)}` : "",
        `Total: ${formatPrice(order.amount)}`,
        "",
        `Acompanhe o pedido em ${lookupUrl(order.code)}`,
        "Use o código do pedido e este e-mail.",
      ].join("\n"),
      html: `
        <p>Olá, ${esc(order.customerName)}!</p>
        <p>Recebemos o pagamento do seu pedido <strong>${esc(order.code)}</strong>.</p>
        <ul>${lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>
        ${order.shippingCost != null ? `<p>Frete: ${esc(formatPrice(order.shippingCost))}</p>` : ""}
        <p><strong>Total: ${esc(formatPrice(order.amount))}</strong></p>
        <p><a href="${esc(lookupUrl(order.code))}">Acompanhe o pedido</a> com o código ${esc(order.code)} e este e-mail.</p>
      `,
    });
  } catch (err) {
    // Libera para uma nova tentativa no próximo aviso do Mercado Pago.
    console.error("Falha ao enviar confirmação do pedido", orderId, err);
    await prisma.order.update({ where: { id: orderId }, data: { confirmationSentAt: null } });
  }
}

export async function sendShippedEmail(orderId: string): Promise<void> {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order?.code || !order.trackingCode) return;
  try {
    await transporter.sendMail({
      from: FROM,
      to: order.payerEmail,
      subject: `Pedido ${order.code} enviado`,
      text: [
        `Olá, ${order.customerName ?? ""}!`,
        "",
        `Seu pedido ${order.code} foi postado nos Correios.`,
        `Código de rastreio: ${order.trackingCode}`,
        `Rastreie em ${trackingUrl(order.trackingCode)}`,
        "",
        `Acompanhe também em ${lookupUrl(order.code)}`,
      ].join("\n"),
      html: `
        <p>Olá, ${esc(order.customerName)}!</p>
        <p>Seu pedido <strong>${esc(order.code)}</strong> foi postado nos Correios.</p>
        <p>Código de rastreio: <strong>${esc(order.trackingCode)}</strong><br>
        <a href="${esc(trackingUrl(order.trackingCode))}">Rastrear nos Correios</a></p>
        <p><a href="${esc(lookupUrl(order.code))}">Acompanhe o pedido no site</a>.</p>
      `,
    });
  } catch (err) {
    console.error("Falha ao enviar aviso de envio", orderId, err);
  }
}
