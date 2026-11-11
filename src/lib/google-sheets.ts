import { google } from 'googleapis';

/**
 * Google Sheets Database Client for Import in Nepal
 * Spreadsheet: "IMPORT IN NEPAL – BUSINESS DATABASE"
 *
 * Tabs:
 * 1. Customers
 * 2. Orders
 * 3. Order_Items
 * 4. Payments
 * 5. Delivery_Tracking
 * 6. Settings
 */

const SPREADSHEET_ID = process.env.GOOGLE_SHEET_ID;
const CLIENT_EMAIL = process.env.GOOGLE_CLIENT_EMAIL;
// Handle both raw newlines and escaped \n in env var
const PRIVATE_KEY = process.env.GOOGLE_PRIVATE_KEY
  ? process.env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, '\n')
  : undefined;

export function isGoogleSheetsConfigured(): boolean {
  return Boolean(SPREADSHEET_ID && CLIENT_EMAIL && PRIVATE_KEY);
}

function getSheetsClient() {
  if (!isGoogleSheetsConfigured()) {
    return null;
  }

  const auth = new google.auth.JWT({
    email: CLIENT_EMAIL,
    key: PRIVATE_KEY,
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });

  return google.sheets({ version: 'v4', auth });
}

export const SHEET_TABS = {
  CUSTOMERS: 'Customers',
  ORDERS: 'Orders',
  ORDER_ITEMS: 'Order_Items',
  PAYMENTS: 'Payments',
  DELIVERY_TRACKING: 'Delivery_Tracking',
  SETTINGS: 'Settings',
} as const;

export const SHEET_HEADERS = {
  CUSTOMERS: ['Customer_ID', 'Full_Name', 'Email', 'Phone', 'Created_Date'],
  ORDERS: [
    'Order_ID',
    'Customer_ID',
    'Customer_Name',
    'Phone',
    'Order_Date',
    'Order_Time',
    'Total_Product_Price_INR',
    'Estimated_Total_NPR',
    'Total_Weight_KG',
    'Service_Charge',
    'Delivery_Charge',
    'Advance_Amount',
    'Remaining_Amount',
    'Payment_Method',
    'Payment_Status',
    'Order_Status',
    'Delivery_Address',
    'WhatsApp_Status',
  ],
  ORDER_ITEMS: [
    'Order_Item_ID',
    'Order_ID',
    'Product_Name',
    'Product_URL',
    'Platform',
    'Product_Price_INR',
    'Quantity',
    'Weight_KG',
    'Item_Total',
  ],
  PAYMENTS: [
    'Payment_ID',
    'Order_ID',
    'Payment_Method',
    'Amount',
    'Transaction_Reference',
    'Payment_Proof_Link',
    'Payment_Status',
    'Verification_Date',
    'Admin_Remarks',
  ],
  DELIVERY_TRACKING: [
    'Tracking_ID',
    'Order_ID',
    'Current_Stage',
    'Updated_Date',
    'Admin_Remarks',
  ],
  SETTINGS: [
    'Setting_Key',
    'Setting_Value',
    'Description',
    'Last_Updated',
  ],
};

/**
 * Initializes sheet headers if empty or creates tabs
 */
export async function initializeSheetStructure(): Promise<{ success: boolean; message: string }> {
  const sheets = getSheetsClient();
  if (!sheets || !SPREADSHEET_ID) {
    return { success: false, message: 'Google Sheets credentials not configured' };
  }

  try {
    const meta = await sheets.spreadsheets.get({
      spreadsheetId: SPREADSHEET_ID,
    });

    const existingSheets = (meta.data.sheets || []).map((s) => s.properties?.title);
    const requests: any[] = [];

    // Ensure all tabs exist
    for (const tab of Object.values(SHEET_TABS)) {
      if (!existingSheets.includes(tab)) {
        requests.push({
          addSheet: {
            properties: { title: tab },
          },
        });
      }
    }

    if (requests.length > 0) {
      await sheets.spreadsheets.batchUpdate({
        spreadsheetId: SPREADSHEET_ID,
        requestBody: { requests },
      });
    }

    // Set headers for tabs that don't have them
    for (const [tabKey, headers] of Object.entries(SHEET_HEADERS)) {
      const tabName = SHEET_TABS[tabKey as keyof typeof SHEET_TABS];
      const headerRes = await sheets.spreadsheets.values.get({
        spreadsheetId: SPREADSHEET_ID,
        range: `${tabName}!A1:Z1`,
      });

      if (!headerRes.data.values || headerRes.data.values.length === 0) {
        await sheets.spreadsheets.values.update({
          spreadsheetId: SPREADSHEET_ID,
          range: `${tabName}!A1`,
          valueInputOption: 'USER_ENTERED',
          requestBody: { values: [headers] },
        });
      }
    }

    return { success: true, message: 'Google Sheet tabs and headers verified successfully' };
  } catch (error: any) {
    console.error('[GoogleSheets] Init error:', error.message);
    return { success: false, message: error.message };
  }
}

/**
 * Append row to a specific tab
 */
export async function appendSheetRow(tabName: string, values: any[]): Promise<boolean> {
  const sheets = getSheetsClient();
  if (!sheets || !SPREADSHEET_ID) {
    return false;
  }

  try {
    await sheets.spreadsheets.values.append({
      spreadsheetId: SPREADSHEET_ID,
      range: `${tabName}!A:A`,
      valueInputOption: 'USER_ENTERED',
      insertDataOption: 'INSERT_ROWS',
      requestBody: {
        values: [values],
      },
    });
    return true;
  } catch (error: any) {
    console.error(`[GoogleSheets] Append to ${tabName} failed:`, error.message);
    return false;
  }
}

/**
 * Append multiple rows to a specific tab
 */
export async function appendSheetRows(tabName: string, rows: any[][]): Promise<boolean> {
  const sheets = getSheetsClient();
  if (!sheets || !SPREADSHEET_ID || rows.length === 0) {
    return false;
  }

  try {
    await sheets.spreadsheets.values.append({
      spreadsheetId: SPREADSHEET_ID,
      range: `${tabName}!A:A`,
      valueInputOption: 'USER_ENTERED',
      insertDataOption: 'INSERT_ROWS',
      requestBody: {
        values: rows,
      },
    });
    return true;
  } catch (error: any) {
    console.error(`[GoogleSheets] Batch append to ${tabName} failed:`, error.message);
    return false;
  }
}

/**
 * Update a specific row in Orders tab by Order_ID
 */
export async function updateOrderInSheet(
  orderNumber: string,
  updates: {
    paymentStatus?: string;
    orderStatus?: string;
    advancePaidNpr?: number;
    codRemainingNpr?: number;
    whatsAppStatus?: string;
  }
): Promise<boolean> {
  const sheets = getSheetsClient();
  if (!sheets || !SPREADSHEET_ID) return false;

  try {
    const res = await sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range: `${SHEET_TABS.ORDERS}!A:A`,
    });

    const rows = res.data.values || [];
    const rowIndex = rows.findIndex((r) => r[0] === orderNumber);
    if (rowIndex === -1) {
      console.warn(`[GoogleSheets] Order ${orderNumber} not found in sheet to update`);
      return false;
    }

    const sheetRowNumber = rowIndex + 1; // 1-indexed

    // Read existing row to preserve columns
    const rowRes = await sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range: `${SHEET_TABS.ORDERS}!A${sheetRowNumber}:R${sheetRowNumber}`,
    });

    const currentRow = rowRes.data.values?.[0] || [];
    // Column indices in Orders:
    // 11: Advance_Amount (L)
    // 12: Remaining_Amount (M)
    // 14: Payment_Status (O)
    // 15: Order_Status (P)
    // 17: WhatsApp_Status (R)

    if (updates.advancePaidNpr !== undefined) currentRow[11] = updates.advancePaidNpr;
    if (updates.codRemainingNpr !== undefined) currentRow[12] = updates.codRemainingNpr;
    if (updates.paymentStatus !== undefined) currentRow[14] = updates.paymentStatus;
    if (updates.orderStatus !== undefined) currentRow[15] = updates.orderStatus;
    if (updates.whatsAppStatus !== undefined) currentRow[17] = updates.whatsAppStatus;

    await sheets.spreadsheets.values.update({
      spreadsheetId: SPREADSHEET_ID,
      range: `${SHEET_TABS.ORDERS}!A${sheetRowNumber}:R${sheetRowNumber}`,
      valueInputOption: 'USER_ENTERED',
      requestBody: { values: [currentRow] },
    });

    return true;
  } catch (error: any) {
    console.error('[GoogleSheets] updateOrderInSheet error:', error.message);
    return false;
  }
}

/**
 * Record a Customer in Google Sheets
 */
export async function syncCustomerToSheet(customer: {
  id: string;
  fullName: string;
  email: string | null;
  phone: string;
  createdAt: Date | string;
}) {
  if (!isGoogleSheetsConfigured()) return false;

  const dateStr = new Date(customer.createdAt).toISOString().split('T')[0];
  const row = [
    customer.id,
    customer.fullName,
    customer.email || 'N/A',
    customer.phone,
    dateStr,
  ];

  return appendSheetRow(SHEET_TABS.CUSTOMERS, row);
}

/**
 * Record an Order and its individual Order_Items in Google Sheets
 * Every product item is stored as an individual row in Order_Items tab!
 */
export async function syncOrderToSheet(data: {
  order: {
    id: string;
    orderNumber: string;
    customerId: string;
    subtotalInr: number;
    grandTotalNpr: number;
    totalWeightKg: number;
    totalServiceNpr: number;
    nepalDeliveryNpr: number;
    advanceRequiredNpr: number;
    codRemainingNpr: number;
    paymentStatus: string;
    status: string;
    createdAt: Date | string;
  };
  customer: {
    fullName: string;
    phone: string;
  };
  shippingAddress: {
    recipientName?: string;
    phone?: string;
    streetAddress?: string;
    municipalityWard?: string;
    district?: string;
    province?: string;
    landmark?: string;
  };
  items: Array<{
    id?: string;
    productTitle: string;
    productUrl: string;
    platformName: string;
    unitPriceInr: number;
    quantity: number;
    weightKg: number;
    totalPriceInr: number;
    itemTotalNpr?: number;
  }>;
  paymentMethod?: string;
  whatsAppStatus?: string;
}) {
  if (!isGoogleSheetsConfigured()) return false;

  try {
    const createdDate = new Date(data.order.createdAt);
    const dateStr = createdDate.toISOString().split('T')[0];
    const timeStr = createdDate.toTimeString().split(' ')[0];

    const addr = data.shippingAddress;
    const formattedAddress = `${addr.streetAddress || ''}, ${addr.municipalityWard || ''}, ${addr.district || ''}, ${addr.province || ''} Province${addr.landmark ? ` (Landmark: ${addr.landmark})` : ''}`.trim();

    // 1. Order Row
    const orderRow = [
      data.order.orderNumber, // Order_ID
      data.order.customerId,  // Customer_ID
      data.customer.fullName, // Customer_Name
      data.customer.phone,    // Phone
      dateStr,                // Order_Date
      timeStr,                // Order_Time
      data.order.subtotalInr, // Total_Product_Price_INR
      data.order.grandTotalNpr, // Estimated_Total_NPR
      data.order.totalWeightKg, // Total_Weight_KG
      data.order.totalServiceNpr, // Service_Charge
      data.order.nepalDeliveryNpr, // Delivery_Charge
      data.order.advanceRequiredNpr, // Advance_Amount
      data.order.codRemainingNpr,    // Remaining_Amount
      data.paymentMethod || 'eSewa QR / Bank Payment', // Payment_Method
      data.order.paymentStatus,     // Payment_Status
      data.order.status,            // Order_Status
      formattedAddress,             // Delivery_Address
      data.whatsAppStatus || 'Pending Customer Send', // WhatsApp_Status
    ];

    await appendSheetRow(SHEET_TABS.ORDERS, orderRow);

    // 2. Order_Items Rows - Every product is an individual row
    const itemRows = data.items.map((item, idx) => {
      const itemId = item.id || `${data.order.orderNumber}-ITEM-${idx + 1}`;
      return [
        itemId,                       // Order_Item_ID
        data.order.orderNumber,       // Order_ID
        item.productTitle,            // Product_Name
        item.productUrl,              // Product_URL (Complete clickable original URL)
        item.platformName,            // Platform
        item.unitPriceInr,            // Product_Price_INR
        item.quantity,                // Quantity
        item.weightKg,                // Weight_KG
        item.totalPriceInr,           // Item_Total
      ];
    });

    if (itemRows.length > 0) {
      await appendSheetRows(SHEET_TABS.ORDER_ITEMS, itemRows);
    }

    return true;
  } catch (error: any) {
    console.error('[GoogleSheets] syncOrderToSheet error:', error.message);
    return false;
  }
}

/**
 * Sync Payment to Payments tab in Google Sheets
 */
export async function syncPaymentToSheet(payment: {
  paymentId: string;
  orderNumber: string;
  paymentMethod: string;
  amount: number;
  transactionReference: string;
  paymentProofLink?: string;
  paymentStatus: string;
  verificationDate?: string;
  adminRemarks?: string;
}) {
  if (!isGoogleSheetsConfigured()) return false;

  const dateStr = payment.verificationDate || new Date().toISOString().split('T')[0];
  const row = [
    payment.paymentId,
    payment.orderNumber,
    payment.paymentMethod,
    payment.amount,
    payment.transactionReference,
    payment.paymentProofLink || 'N/A',
    payment.paymentStatus,
    dateStr,
    payment.adminRemarks || '',
  ];

  return appendSheetRow(SHEET_TABS.PAYMENTS, row);
}

/**
 * Sync Tracking status update to Delivery_Tracking tab
 */
export async function syncTrackingToSheet(tracking: {
  trackingId: string;
  orderNumber: string;
  currentStage: string;
  updatedDate?: string;
  adminRemarks?: string;
}) {
  if (!isGoogleSheetsConfigured()) return false;

  const dateStr = tracking.updatedDate || new Date().toISOString().replace('T', ' ').slice(0, 19);
  const row = [
    tracking.trackingId,
    tracking.orderNumber,
    tracking.currentStage,
    dateStr,
    tracking.adminRemarks || '',
  ];

  return appendSheetRow(SHEET_TABS.DELIVERY_TRACKING, row);
}

/**
 * Sync Business Settings to Settings tab in Google Sheets
 */
export async function syncSettingsToSheet(settings: Record<string, any>) {
  if (!isGoogleSheetsConfigured()) return false;

  const sheets = getSheetsClient();
  if (!sheets || !SPREADSHEET_ID) return false;

  try {
    const now = new Date().toISOString().split('T')[0];
    const rows = Object.entries(settings).map(([key, val]) => [
      key,
      typeof val === 'object' ? JSON.stringify(val) : String(val),
      `Business setting ${key}`,
      now,
    ]);

    // Overwrite Settings tab starting from A2
    await sheets.spreadsheets.values.update({
      spreadsheetId: SPREADSHEET_ID,
      range: `${SHEET_TABS.SETTINGS}!A2:D${rows.length + 1}`,
      valueInputOption: 'USER_ENTERED',
      requestBody: { values: rows },
    });

    return true;
  } catch (error: any) {
    console.error('[GoogleSheets] syncSettingsToSheet error:', error.message);
    return false;
  }
}
