import { NextRequest, NextResponse } from 'next/server';
import { scrapeProductDetails } from '@/lib/scraper';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { url } = body;

    if (!url || typeof url !== 'string') {
      return NextResponse.json({ error: 'Valid product URL is required' }, { status: 400 });
    }

    const result = await scrapeProductDetails(url);
    return NextResponse.json(result);
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'Failed to process product link' },
      { status: 500 }
    );
  }
}
