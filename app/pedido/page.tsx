import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import OrderLookup from "@/components/OrderLookup";

export const metadata = {
  title: "Acompanhar pedido — Lithium Entertainment",
  robots: { index: false },
};

export default function PedidoPage({ searchParams }: { searchParams: { codigo?: string } }) {
  return (
    <>
      <Nav />
      <main className="lith-page">
        <div className="lith-container lith-narrow">
          <h1 className="lith-heading">Acompanhar pedido</h1>
          <p className="lith-lede" style={{ margin: "16px 0 32px" }}>
            Digite o código que você recebeu na compra (ex.: LI-7K2Q9M) e o e-mail usado no pedido.
          </p>
          <OrderLookup initialCode={searchParams.codigo ?? ""} />
        </div>
      </main>
      <Footer />
    </>
  );
}
