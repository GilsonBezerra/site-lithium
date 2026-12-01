import Link from "next/link";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";

export default function SucessoPage() {
  return (
    <>
      <Nav />
      <section className="lith-section" style={{ paddingTop: 72, textAlign: "center" }}>
        <div className="lith-container">
          <span className="lith-eyebrow">Pagamento aprovado</span>
          <h2 className="lith-heading" style={{ marginBottom: 20 }}>Valeu por comprar com a gente!</h2>
          <p className="lith-lede" style={{ margin: "0 auto 32px" }}>
            Você vai receber a confirmação por e-mail. Qualquer dúvida, fale com a gente pelo contato do site.
          </p>
          <Link href="/pedido" className="lith-btn lith-btn--primary" style={{ marginRight: 12 }}>
            Acompanhar pedido
          </Link>
          <Link href="/loja" className="lith-btn lith-btn--ghost">
            Voltar pra loja
          </Link>
        </div>
      </section>
      <Footer />
    </>
  );
}
