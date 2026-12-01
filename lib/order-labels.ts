export const PAYMENT_LABEL: Record<string, string> = {
  PENDING: "Aguardando pagamento",
  APPROVED: "Pago",
  REJECTED: "Pagamento recusado",
  CANCELLED: "Cancelado",
};

export const FULFILLMENT_LABEL: Record<string, string> = {
  NEW: "A separar",
  PREPARING: "Em separação",
  SHIPPED: "Enviado",
  DELIVERED: "Entregue",
};

export const PAYMENT_METHOD_LABEL: Record<string, string> = {
  PIX: "Pix",
  CREDIT_CARD: "Cartão de crédito",
};
