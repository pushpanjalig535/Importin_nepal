import { prisma } from './prisma';

export interface OrderNotificationData {
  orderId: string;
  orderNumber: string;
  customerName: string;
  customerPhone?: string;
  customerEmail?: string;
  grandTotalNpr: number;
  paymentMethod?: string;
  paymentStatus: string;
  itemCount: number;
}

/**
 * Creates an in-app admin notification and triggers email notification workflow.
 * Idempotent: Checks orderNumber so retried requests never produce duplicate notifications or emails.
 */
export async function notifyAdminNewOrder(data: OrderNotificationData): Promise<void> {
  try {
    // 1. Prevent duplicate notifications on order creation retries
    const existing = await prisma.adminNotification.findFirst({
      where: {
        orderId: data.orderId,
        type: 'NEW_ORDER',
      },
    });

    if (existing) {
      return; // Already notified
    }

    const title = `New Order Placed: ${data.orderNumber}`;
    const message = `${data.customerName} placed order for NPR ${data.grandTotalNpr.toLocaleString()} (${data.itemCount} items) • Status: ${data.paymentStatus}`;

    // 2. Save in-app notification to database
    await prisma.adminNotification.create({
      data: {
        orderId: data.orderId,
        orderNumber: data.orderNumber,
        type: 'NEW_ORDER',
        title,
        message,
        isRead: false,
      },
    });

    // 3. Dispatch Email Notification
    await sendAdminOrderEmail(data);
  } catch (error: any) {
    console.error('[Notification] Failed to record admin notification:', error.message);
  }
}

/**
 * Sends an email notification to the business owner / admin
 */
export async function sendAdminOrderEmail(data: OrderNotificationData): Promise<void> {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  const adminEmail = process.env.ADMIN_NOTIFICATION_EMAIL || 'importinnepal5@gmail.com';
  const orderAdminLink = `${appUrl}/admin?order=${data.orderNumber}`;

  const emailSubject = `🔔 [New Order] ${data.orderNumber} - NPR ${data.grandTotalNpr.toLocaleString()} from ${data.customerName}`;
  const emailHtml = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff;">
      <div style="background-color: #0F2C59; padding: 16px; border-radius: 8px; text-align: center; color: #ffffff;">
        <h2 style="margin: 0; font-size: 20px;">🇳🇵 Import in Nepal — New Order Alert</h2>
      </div>

      <div style="padding: 20px 0;">
        <p style="font-size: 15px; color: #334155;">A new customer order has been placed on your website:</p>

        <table style="width: 100%; border-collapse: collapse; font-size: 14px; margin-top: 12px;">
          <tr style="border-bottom: 1px solid #f1f5f9;">
            <td style="padding: 10px 0; color: #64748b; font-weight: bold;">Order ID:</td>
            <td style="padding: 10px 0; color: #0f172a; font-weight: bold; font-family: monospace;">${data.orderNumber}</td>
          </tr>
          <tr style="border-bottom: 1px solid #f1f5f9;">
            <td style="padding: 10px 0; color: #64748b; font-weight: bold;">Customer Name:</td>
            <td style="padding: 10px 0; color: #0f172a; font-weight: bold;">${data.customerName}</td>
          </tr>
          <tr style="border-bottom: 1px solid #f1f5f9;">
            <td style="padding: 10px 0; color: #64748b; font-weight: bold;">Customer Contact:</td>
            <td style="padding: 10px 0; color: #0f172a;">${data.customerPhone || 'N/A'}</td>
          </tr>
          <tr style="border-bottom: 1px solid #f1f5f9;">
            <td style="padding: 10px 0; color: #64748b; font-weight: bold;">Total Landed Amount:</td>
            <td style="padding: 10px 0; color: #059669; font-weight: bold; font-size: 16px;">NPR ${data.grandTotalNpr.toLocaleString()}</td>
          </tr>
          <tr style="border-bottom: 1px solid #f1f5f9;">
            <td style="padding: 10px 0; color: #64748b; font-weight: bold;">Payment Method:</td>
            <td style="padding: 10px 0; color: #0f172a;">${data.paymentMethod || 'eSewa QR / Bank Transfer'}</td>
          </tr>
          <tr style="border-bottom: 1px solid #f1f5f9;">
            <td style="padding: 10px 0; color: #64748b; font-weight: bold;">Payment Status:</td>
            <td style="padding: 10px 0; color: #d97706; font-weight: bold;">${data.paymentStatus}</td>
          </tr>
        </table>

        <div style="text-align: center; margin-top: 25px;">
          <a href="${orderAdminLink}" style="background-color: #025aa1; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">
            Open Order in Admin Dashboard
          </a>
        </div>
      </div>

      <div style="border-top: 1px solid #e2e8f0; padding-top: 12px; font-size: 12px; color: #94a3b8; text-align: center;">
        Import in Nepal Automated Operations Dispatch • <a href="${appUrl}" style="color: #64748b;">${appUrl}</a>
      </div>
    </div>
  `;

  // Resend or SMTP integration
  const resendApiKey = process.env.RESEND_API_KEY;
  if (resendApiKey && resendApiKey !== 'your_resend_api_key_here') {
    try {
      await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: process.env.EMAIL_FROM || 'orders@importinnepal.com',
          to: adminEmail,
          subject: emailSubject,
          html: emailHtml,
        }),
      });
      console.log(`[Email] Admin notification email dispatched via Resend to ${adminEmail}`);
      return;
    } catch (e: any) {
      console.error('[Email] Failed to send via Resend:', e.message);
    }
  }

  // Development / Staging Email Audit Logger
  console.log(`\n==================================================`);
  console.log(`[EMAIL AUDIT LOG] ADMIN NOTIFICATION DISPATCH`);
  console.log(`To: ${adminEmail}`);
  console.log(`Subject: ${emailSubject}`);
  console.log(`Order Link: ${orderAdminLink}`);
  console.log(`Provider: Local Console Logger (Configure RESEND_API_KEY or SMTP credentials in .env to deliver live emails)`);
  console.log(`==================================================\n`);
}
