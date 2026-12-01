import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { parsePrice } from "@/lib/price";
import { REGIONS, REGION_LABEL } from "@/lib/shipping";

// Salva a tabela de frete por região (só admin).
export async function PUT(req: NextRequest) {
  if (!(await getServerSession(authOptions))) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }
  const body = (await req.json().catch(() => null)) as Record<string, string> | null;
  if (!body) return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });

  const rows: { region: string; price: number }[] = [];
  for (const region of REGIONS) {
    const price = parsePrice(body[region]);
    if (price === null || Number.isNaN(price)) {
      return NextResponse.json({ error: `Informe um valor válido para ${REGION_LABEL[region]}.` }, { status: 400 });
    }
    rows.push({ region, price });
  }

  await prisma.$transaction(
    rows.map((r) =>
      prisma.shippingRate.upsert({ where: { region: r.region }, update: { price: r.price }, create: r })
    )
  );
  return NextResponse.json({ ok: true });
}
