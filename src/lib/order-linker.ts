import { prisma } from './prisma';
import { normalizePhoneNumber, arePhonesEquivalent } from './phone';

export interface LinkResult {
  linkedCount: number;
  ambiguousCount: number;
  ordersLinked: string[];
  ordersFlagged: string[];
}

/**
 * Connects eligible historical orders to a customer upon successful phone OTP verification.
 * Enforces anti-fraud and identity ambiguity guards.
 */
export async function linkHistoricalOrdersToCustomer(
  userId: string,
  verifiedPhone: string
): Promise<LinkResult> {
  const norm = normalizePhoneNumber(verifiedPhone);
  if (!norm.isValid) {
    return { linkedCount: 0, ambiguousCount: 0, ordersLinked: [], ordersFlagged: [] };
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, fullName: true, phone: true },
  });

  if (!user) {
    return { linkedCount: 0, ambiguousCount: 0, ordersLinked: [], ordersFlagged: [] };
  }

  // 1. Fetch all orders in the database
  const allOrders = await prisma.order.findMany({
    include: {
      customer: {
        select: { id: true, fullName: true, phone: true, isPhoneVerified: true },
      },
    },
  });

  const ordersLinked: string[] = [];
  const ordersFlagged: string[] = [];

  for (const order of allOrders) {
    // If order is already owned by this user, continue
    if (order.customerId === user.id) {
      continue;
    }

    // Parse shipping address snapshot to inspect phone number on the order
    let orderPhone = '';
    let recipientName = '';
    try {
      const snap = JSON.parse(order.shippingAddressSnapshot || '{}');
      orderPhone = snap.phone || '';
      recipientName = snap.recipientName || '';
    } catch (e) {}

    // Also check current order customer phone
    const customerPhone = order.customer?.phone || '';
    const customerName = order.customer?.fullName || '';

    // Check if phone matches the verified phone
    const matchesOrderPhone = orderPhone && arePhonesEquivalent(orderPhone, norm.e164);
    const matchesCustomerPhone = customerPhone && arePhonesEquivalent(customerPhone, norm.e164);

    if (!matchesOrderPhone && !matchesCustomerPhone) {
      continue; // Phone does not match
    }

    // SECURITY GUARD 1: If order is already owned by another verified customer account, do not overwrite!
    if (order.customer && order.customer.id !== user.id && order.customer.isPhoneVerified) {
      // Conflict: another account already verified this phone
      await prisma.order.update({
        where: { id: order.id },
        data: {
          linkingStatus: 'AMBIGUOUS_REVIEW',
          linkingReviewNotes: `Conflicting claim: Account ${user.id} (${user.fullName}) verified phone ${norm.e164}, but order is already held by verified account ${order.customer.id} (${order.customer.fullName}).`,
        },
      });
      ordersFlagged.push(order.orderNumber);
      continue;
    }

    // SECURITY GUARD 2: Name Ambiguity Check
    // If names are drastically different (e.g. completely different family/first names), flag for admin review
    const targetName = (recipientName || customerName || '').toLowerCase().trim();
    const currentUserName = (user.fullName || '').toLowerCase().trim();

    const nameTokens1 = targetName.split(/\s+/).filter(Boolean);
    const nameTokens2 = currentUserName.split(/\s+/).filter(Boolean);

    // Check if at least one token (first name or last name) overlaps
    const hasNameOverlap =
      nameTokens1.length === 0 ||
      nameTokens2.length === 0 ||
      nameTokens1.some((t1) => nameTokens2.some((t2) => t1 === t2 || t1.includes(t2) || t2.includes(t1)));

    if (!hasNameOverlap && targetName !== 'historical customer' && targetName !== 'customer') {
      // Ambiguous match: Phone matches, but name is noticeably different
      await prisma.order.update({
        where: { id: order.id },
        data: {
          customerId: user.id, // assign so customer can see it, but flag it
          linkingStatus: 'AMBIGUOUS_REVIEW',
          linkingReviewNotes: `Ambiguous match: Order recipient was "${recipientName || customerName}", but verified account is "${user.fullName}". Flagged for admin verification.`,
        },
      });
      ordersFlagged.push(order.orderNumber);
    } else {
      // Confirmed Match: Link safely
      await prisma.order.update({
        where: { id: order.id },
        data: {
          customerId: user.id,
          linkingStatus: 'VERIFIED',
          linkingReviewNotes: `Automatically linked after phone verification of ${norm.e164}.`,
        },
      });
      ordersLinked.push(order.orderNumber);
    }
  }

  return {
    linkedCount: ordersLinked.length,
    ambiguousCount: ordersFlagged.length,
    ordersLinked,
    ordersFlagged,
  };
}
