import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthUser(req);
    if (!auth) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const guestToken = req.cookies.get('ion_guest_token')?.value;
    if (!guestToken) {
      const items = await prisma.cartItem.findMany({ where: { userId: auth.id } });
      return NextResponse.json({
        success: true,
        mergedCount: 0,
        items,
        totalCount: items.reduce((acc, i) => acc + i.quantity, 0),
      });
    }

    // Find items in the guest session
    const guestItems = await prisma.cartItem.findMany({
      where: { guestToken },
    });

    if (guestItems.length === 0) {
      const items = await prisma.cartItem.findMany({ where: { userId: auth.id } });
      return NextResponse.json({
        success: true,
        mergedCount: 0,
        items,
        totalCount: items.reduce((acc, i) => acc + i.quantity, 0),
      });
    }

    // Merge each guest item into the user's account cart
    for (const gi of guestItems) {
      const existingUserItem = await prisma.cartItem.findFirst({
        where: {
          userId: auth.id,
          productUrl: gi.productUrl,
          variantNotes: gi.variantNotes,
        },
      });

      if (existingUserItem) {
        await prisma.cartItem.update({
          where: { id: existingUserItem.id },
          data: { quantity: existingUserItem.quantity + gi.quantity },
        });
        await prisma.cartItem.delete({ where: { id: gi.id } });
      } else {
        await prisma.cartItem.update({
          where: { id: gi.id },
          data: {
            userId: auth.id,
            guestToken: null,
          },
        });
      }
    }

    const userCart = await prisma.cartItem.findMany({
      where: { userId: auth.id },
      orderBy: { createdAt: 'desc' },
    });

    const response = NextResponse.json({
      success: true,
      mergedCount: guestItems.length,
      items: userCart,
      totalCount: userCart.reduce((acc, i) => acc + i.quantity, 0),
    });

    // Clear guest cookie after safe merge
    response.headers.set(
      'Set-Cookie',
      'ion_guest_token=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0'
    );

    return response;
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to merge cart' }, { status: 500 });
  }
}
