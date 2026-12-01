import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { mergeRates, regionOf, REGION_LABEL } from "@/lib/shipping";

// Frete para a UF informada: GET /api/store/shipping?uf=SP
export async function GET(req: NextRequest) {
  const region = regionOf(req.nextUrl.searchParams.get("uf"));
  if (!region) return NextResponse.json({ error: "Estado inválido." }, { status: 400 });
  const rates = mergeRates(await prisma.shippingRate.findMany());
  return NextResponse.json({ region: REGION_LABEL[region], price: rates[region] });
}
