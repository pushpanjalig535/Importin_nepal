export interface DeliveryAddressNormalized {
  isRecorded: boolean;
  recipientName: string;
  phone: string;
  alternatePhone?: string;
  province: string;
  district: string;
  municipalityWard: string;
  streetAddress: string;
  landmark?: string;
  city?: string;
  postalCode?: string;
  formatted: string;
}

/**
 * Safely parses and normalizes an order's shipping address snapshot.
 * Prevents missing address fields, handles unrecorded historical orders cleanly,
 * and produces consistent structured objects for customer tracking and admin portal.
 */
export function parseDeliveryAddress(
  shippingAddressSnapshot?: string | null,
  fallbackCustomer?: any
): DeliveryAddressNormalized {
  if (!shippingAddressSnapshot) {
    return {
      isRecorded: false,
      recipientName: fallbackCustomer?.fullName || 'Not recorded',
      phone: fallbackCustomer?.phone || 'Not recorded',
      alternatePhone: '',
      province: 'Not provided',
      district: 'Not provided',
      municipalityWard: 'Not provided',
      streetAddress: 'Customer Pickup / Delivery address not yet recorded',
      landmark: '',
      city: '',
      postalCode: '',
      formatted: 'Customer Pickup / Delivery address not yet recorded',
    };
  }

  try {
    const raw =
      typeof shippingAddressSnapshot === 'string'
        ? JSON.parse(shippingAddressSnapshot)
        : shippingAddressSnapshot;

    // Check if it was explicitly marked as unrecorded or completely blank
    if (
      raw.isRecorded === false ||
      (!raw.streetAddress && !raw.district && !raw.municipalityWard)
    ) {
      return {
        isRecorded: false,
        recipientName: raw.recipientName || fallbackCustomer?.fullName || 'Not recorded',
        phone: raw.phone || fallbackCustomer?.phone || 'Not recorded',
        alternatePhone: raw.alternatePhone || '',
        province: raw.province || 'Not provided',
        district: raw.district || 'Not provided',
        municipalityWard: raw.municipalityWard || 'Not provided',
        streetAddress: raw.streetAddress || 'Customer Pickup / Delivery address not yet recorded',
        landmark: raw.landmark || '',
        city: raw.city || '',
        postalCode: raw.postalCode || '',
        formatted: raw.formatted || 'Customer Pickup / Delivery address not yet recorded',
      };
    }

    const parts = [
      raw.streetAddress,
      raw.landmark ? `(Landmark: ${raw.landmark})` : '',
      raw.municipalityWard,
      raw.district,
      raw.province ? `${raw.province} Province` : '',
    ].filter(Boolean);

    return {
      isRecorded: true,
      recipientName: raw.recipientName || fallbackCustomer?.fullName || '',
      phone: raw.phone || fallbackCustomer?.phone || '',
      alternatePhone: raw.alternatePhone || '',
      province: raw.province || '',
      district: raw.district || '',
      municipalityWard: raw.municipalityWard || '',
      streetAddress: raw.streetAddress || '',
      landmark: raw.landmark || '',
      city: raw.city || raw.district || '',
      postalCode: raw.postalCode || '',
      formatted: parts.join(', '),
    };
  } catch {
    return {
      isRecorded: false,
      recipientName: fallbackCustomer?.fullName || 'Not recorded',
      phone: fallbackCustomer?.phone || 'Not recorded',
      alternatePhone: '',
      province: 'Not provided',
      district: 'Not provided',
      municipalityWard: 'Not provided',
      streetAddress: 'Customer Pickup / Delivery address not yet recorded',
      landmark: '',
      city: '',
      postalCode: '',
      formatted: 'Customer Pickup / Delivery address not yet recorded',
    };
  }
}
