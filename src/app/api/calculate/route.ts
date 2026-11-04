import { NextRequest, NextResponse } from 'next/server';
import { calculateLiveQuote } from '@/lib/pricing';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { priceInr, weightKg, region, quantity } = body;

    if (priceInr === undefined || isNaN(Number(priceInr))) {
      return NextResponse.json({ error: 'Valid price in INR is required' }, { status: 400 });
    }

    const hasValidWeight =
      weightKg !== undefined &&
      weightKg !== null &&
      String(weightKg).trim() !== '' &&
      !isNaN(Number(weightKg)) &&
      Number(weightKg) > 0;

    const result = await calculateLiveQuote({
      priceInr: Number(priceInr),
      weightKg: hasValidWeight ? Number(weightKg) : undefined,
      region: region === 'OUTSIDE_VALLEY' ? 'OUTSIDE_VALLEY' : 'KATHMANDU_VALLEY',
      quantity: quantity ? Number(quantity) : 1,
    });

    return NextResponse.json(result);
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'Calculation error' },
      { status: 500 }
    );
  }
}
