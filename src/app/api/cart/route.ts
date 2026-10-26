import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import crypto from 'crypto';

export const dynamic = 'force-dynamic';

function getOrSetGuestToken(req: NextRequest): { token: string; setCookieHeader?: string } {
  const existingCookie = req.cookies.get('ion_guest_token')?.value;
  if (existingCookie && existingCookie.trim()) {
    return { token: existingCookie.trim() };
  }
  const newToken = `gst_${crypto.randomUUID()}`;
  return {
    token: newToken,
    setCookieHeader: `ion_guest_token=${newToken}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 30}`,
  };
}

export async function GET(req: NextRequest) {
  try {
    const auth = await getAuthUser(req);
    let items: any[] = [];
    let setCookieHeader: string | undefined;

    if (auth) {
      items = await prisma.cartItem.findMany({
        where: { userId: auth.id },
        orderBy: { createdAt: 'desc' },
      });
    } else {
      const guest = getOrSetGuestToken(req);
      setCookieHeader = guest.setCookieHeader;
      items = await prisma.cartItem.findMany({
        where: { guestToken: guest.token },
        orderBy: { createdAt: 'desc' },
      });
    }

    const totalCount = items.reduce((acc, i) => acc + i.quantity, 0);

    const response = NextResponse.json({
      items,
      totalCount,
      authenticated: !!auth,
    });

    if (setCookieHeader) {
      response.headers.set('Set-Cookie', setCookieHeader);
    }

    return response;
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to fetch cart' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthUser(req);
    const body = await req.json();

    const {
      platformName,
      productTitle,
      productUrl,
      productImageUrl,
      variantNotes,
      unitPriceInr,
      quantity,
      weightKg,
    } = body;

    if (!productTitle || !unitPriceInr) {
      return NextResponse.json({ error: 'Product title and price are required' }, { status: 400 });
    }

    const cleanQty = Math.max(1, parseInt(quantity, 10) || 1);
    const cleanPrice = Math.max(0, parseFloat(unitPriceInr) || 0);
    const cleanWeight = Number(weightKg);
    if (weightKg === undefined || weightKg === null || String(weightKg).trim() === '' || !Number.isFinite(cleanWeight) || cleanWeight <= 0) {
      return NextResponse.json(
        { error: 'A valid product weight in kg is required before adding an item to the cart.' },
        { status: 400 }
      );
    }

    let setCookieHeader: string | undefined;
    let whereClause: any;

    if (auth) {
      whereClause = {
        userId: auth.id,
        productUrl: productUrl || '',
        variantNotes: variantNotes || null,
      };
    } else {
      const guest = getOrSetGuestToken(req);
      setCookieHeader = guest.setCookieHeader;
      whereClause = {
        guestToken: guest.token,
        productUrl: productUrl || '',
        variantNotes: variantNotes || null,
      };
    }

    // Check if item already exists in this customer's cart
    const existing = await prisma.cartItem.findFirst({
      where: whereClause,
    });

    let savedItem;
    if (existing) {
      savedItem = await prisma.cartItem.update({
        where: { id: existing.id },
        data: {
          quantity: existing.quantity + cleanQty,
          unitPriceInr: cleanPrice,
          weightKg: cleanWeight,
          productImageUrl: productImageUrl || existing.productImageUrl,
        },
      });
    } else {
      savedItem = await prisma.cartItem.create({
        data: {
          userId: auth ? auth.id : null,
          guestToken: auth ? null : whereClause.guestToken,
          platformName: platformName || 'Indian Store',
          productTitle: productTitle.trim(),
          productUrl: productUrl || '',
          productImageUrl: productImageUrl || '',
          variantNotes: variantNotes || null,
          unitPriceInr: cleanPrice,
          quantity: cleanQty,
          weightKg: cleanWeight,
        },
      });
    }

    // Fetch refreshed cart for this user/guest
    const allItems = await prisma.cartItem.findMany({
      where: auth ? { userId: auth.id } : { guestToken: whereClause.guestToken },
      orderBy: { createdAt: 'desc' },
    });

    const response = NextResponse.json({
      success: true,
      item: savedItem,
      items: allItems,
      totalCount: allItems.reduce((acc, i) => acc + i.quantity, 0),
    });

    if (setCookieHeader) {
      response.headers.set('Set-Cookie', setCookieHeader);
    }

    return response;
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to add item to cart' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await getAuthUser(req);
    const body = await req.json();
    const { id, quantity } = body;

    if (!id || quantity === undefined) {
      return NextResponse.json({ error: 'Item ID and quantity are required' }, { status: 400 });
    }

    const cleanQty = Math.max(1, parseInt(quantity, 10));

    // Verify ownership: customer can only update their own cart item
    const item = await prisma.cartItem.findUnique({ where: { id } });
    if (!item) {
      return NextResponse.json({ error: 'Cart item not found' }, { status: 404 });
    }

    if (auth) {
      if (item.userId !== auth.id) {
        return NextResponse.json({ error: 'Unauthorized to modify this cart item' }, { status: 403 });
      }
    } else {
      const guest = getOrSetGuestToken(req);
      if (item.guestToken !== guest.token) {
        return NextResponse.json({ error: 'Unauthorized to modify this cart item' }, { status: 403 });
      }
    }

    await prisma.cartItem.update({
      where: { id },
      data: { quantity: cleanQty },
    });

    const allItems = await prisma.cartItem.findMany({
      where: auth ? { userId: auth.id } : { guestToken: item.guestToken },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({
      success: true,
      items: allItems,
      totalCount: allItems.reduce((acc, i) => acc + i.quantity, 0),
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to update cart item' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = await getAuthUser(req);
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (id) {
      // Delete single item with ownership check
      const item = await prisma.cartItem.findUnique({ where: { id } });
      if (!item) {
        return NextResponse.json({ success: true });
      }

      if (auth) {
        if (item.userId !== auth.id) {
          return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
        }
      } else {
        const guest = getOrSetGuestToken(req);
        if (item.guestToken !== guest.token) {
          return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
        }
      }

      await prisma.cartItem.delete({ where: { id } });
    } else {
      // Clear entire cart for current session
      if (auth) {
        await prisma.cartItem.deleteMany({ where: { userId: auth.id } });
      } else {
        const guest = getOrSetGuestToken(req);
        await prisma.cartItem.deleteMany({ where: { guestToken: guest.token } });
      }
    }

    const allItems = await prisma.cartItem.findMany({
      where: auth ? { userId: auth.id } : { guestToken: req.cookies.get('ion_guest_token')?.value || '' },
    });

    return NextResponse.json({
      success: true,
      items: allItems,
      totalCount: allItems.reduce((acc, i) => acc + i.quantity, 0),
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to delete cart item' }, { status: 500 });
  }
}
