import { prisma } from './prisma';

/**
 * Merges anonymous guest cart items into an authenticated user account cart.
 * If an item with the same product URL and variant exists, sums the quantity;
 * otherwise transfers ownership of the item to the user.
 */
export async function mergeGuestCartIntoUser(userId: string, guestToken?: string | null): Promise<number> {
  if (!guestToken) return 0;

  try {
    const guestItems = await prisma.cartItem.findMany({
      where: { guestToken },
    });

    if (guestItems.length === 0) return 0;

    let mergedCount = 0;

    for (const gi of guestItems) {
      const existing = await prisma.cartItem.findFirst({
        where: {
          userId,
          productUrl: gi.productUrl,
          variantNotes: gi.variantNotes,
        },
      });

      if (existing) {
        await prisma.cartItem.update({
          where: { id: existing.id },
          data: { quantity: existing.quantity + gi.quantity },
        });
        await prisma.cartItem.delete({ where: { id: gi.id } });
      } else {
        await prisma.cartItem.update({
          where: { id: gi.id },
          data: {
            userId,
            guestToken: null,
          },
        });
      }
      mergedCount++;
    }

    return mergedCount;
  } catch (error) {
    console.error('[Cart] Error merging guest cart:', error);
    return 0;
  }
}
