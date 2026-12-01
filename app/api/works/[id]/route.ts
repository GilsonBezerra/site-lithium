import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { parsePrice } from "@/lib/price";
import { parseAmazonUrl } from "@/lib/amazon";

async function requireAdmin() {
  const session = await getServerSession(authOptions);
  return !!session;
}

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const work = await prisma.work.findUnique({
    where: { id: params.id },
    include: { credits: { orderBy: { order: "asc" } } },
  });
  if (!work) return NextResponse.json({ error: "Não encontrado" }, { status: 404 });
  return NextResponse.json(work);
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const body = await req.json();
  const { title, type, status, description, coverImage, price, saleEnabled, featured, order, credits } = body;

  const kindle = parseAmazonUrl(body.kindleUrl);
  const print = parseAmazonUrl(body.printUrl);
  if (!kindle.ok || !print.ok) {
    return NextResponse.json({ error: "Use um link https da Amazon." }, { status: 400 });
  }
  const parsedPrice = parsePrice(price);
  if (saleEnabled && parsedPrice === null) {
    return NextResponse.json({ error: "Informe o preço para colocar a obra à venda" }, { status: 400 });
  }
  if (Number.isNaN(parsedPrice)) {
    return NextResponse.json({ error: "Preço inválido. Use um formato como 39.90 ou 39,90." }, { status: 400 });
  }

  const work = await prisma.$transaction(async (tx) => {
    if (credits) {
      await tx.workCredit.deleteMany({ where: { workId: params.id } });
    }
    return tx.work.update({
      where: { id: params.id },
      data: {
        title,
        type,
        status,
        description: description || null,
        coverImage: coverImage || undefined,
        price: parsedPrice,
        // ausente = mantém; vazio = apaga
        kindleUrl: "kindleUrl" in body ? kindle.url : undefined,
        printUrl: "printUrl" in body ? print.url : undefined,
        saleEnabled: Boolean(saleEnabled),
        featured: Boolean(featured),
        order: order ?? undefined,
        ...(credits
          ? {
              credits: {
                create: credits
                  .filter((c: { role?: string; name?: string }) => c.role && c.name)
                  .map((c: { role: string; name: string }, i: number) => ({ role: c.role, name: c.name, order: i })),
              },
            }
          : {}),
      },
      include: { credits: true },
    });
  });

  return NextResponse.json(work);
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  try {
    await prisma.work.delete({ where: { id: params.id } });
  } catch (err) {
    console.error("Falha ao excluir obra", params.id, err);
    return NextResponse.json(
      { error: "Não foi possível excluir a obra. Tente de novo ou fale com o suporte." },
      { status: 500 }
    );
  }
  return NextResponse.json({ ok: true });
}
