import { prisma } from "@/lib/prisma";
import { mergeRates } from "@/lib/shipping";
import ShippingRatesForm from "@/components/ShippingRatesForm";

export const dynamic = "force-dynamic";

export default async function FretePage() {
  const rates = mergeRates(await prisma.shippingRate.findMany());

  return (
    <>
      <div className="lith-admin__header">
        <h1>Tabela de frete</h1>
      </div>
      <p className="lith-admin-empty" style={{ marginBottom: 24 }}>
        Valor fixo cobrado por pedido, conforme o estado de entrega. Vale para os próximos pedidos; os já feitos
        mantêm o frete da época.
      </p>
      <ShippingRatesForm rates={rates} />
    </>
  );
}
