import crypto from 'crypto';
import { prisma } from './prisma';
import { normalizePhoneNumber } from './phone';

export interface SendOtpResult {
  success: boolean;
  message: string;
  cooldownSeconds?: number;
  devOtp?: string; // Only provided in development environment
}

export interface VerifyOtpResult {
  success: boolean;
  message: string;
  phone?: string;
  attemptsRemaining?: number;
}

/**
 * Hash OTP using SHA-256 with a salt to ensure no plaintext OTP is stored in database
 */
export function hashOtp(otp: string, phone: string): string {
  const secret = process.env.JWT_SECRET || 'import_in_nepal_otp_salt_secret';
  return crypto.createHmac('sha256', secret).update(`${phone}:${otp}`).digest('hex');
}

/**
 * Send an OTP to the given phone number with rate limiting and cooldown enforcement
 */
export async function sendOtpToPhone(
  rawPhone: string,
  ipAddress?: string
): Promise<SendOtpResult> {
  const norm = normalizePhoneNumber(rawPhone);
  if (!norm.isValid) {
    return { success: false, message: norm.error || 'Invalid phone number format' };
  }

  const phone = norm.e164;
  const now = new Date();

  // 1. Cooldown Check: Ensure at least 60 seconds have elapsed since last OTP
  const recentOtp = await prisma.phoneOtp.findFirst({
    where: { phone },
    orderBy: { createdAt: 'desc' },
  });

  if (recentOtp) {
    const elapsedSeconds = Math.floor((now.getTime() - recentOtp.createdAt.getTime()) / 1000);
    const COOLDOWN_PERIOD = 60; // 60 seconds
    if (elapsedSeconds < COOLDOWN_PERIOD) {
      const waitRemaining = COOLDOWN_PERIOD - elapsedSeconds;
      return {
        success: false,
        message: `Please wait ${waitRemaining} seconds before requesting another code.`,
        cooldownSeconds: waitRemaining,
      };
    }
  }

  // 2. Hourly Rate Limit: Maximum 5 OTP requests per phone number per hour
  const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
  const requestsLastHour = await prisma.phoneOtp.count({
    where: {
      phone,
      createdAt: { gte: oneHourAgo },
    },
  });

  if (requestsLastHour >= 5) {
    return {
      success: false,
      message: 'Too many OTP requests for this phone number. Please try again after 1 hour.',
    };
  }

  // 3. Generate Cryptographically Secure 6-Digit OTP
  const otp = crypto.randomInt(100000, 1000000).toString(); // Guaranteed 6 digits
  const otpHash = hashOtp(otp, phone);
  const expiresAt = new Date(now.getTime() + 5 * 60 * 1000); // 5 minutes validity

  // Invalidate any existing unused OTPs for this phone
  await prisma.phoneOtp.updateMany({
    where: { phone, isUsed: false },
    data: { isUsed: true },
  });

  // Store hashed OTP in database
  await prisma.phoneOtp.create({
    data: {
      phone,
      otpHash,
      expiresAt,
      attempts: 0,
      isUsed: false,
      ipAddress: ipAddress || '127.0.0.1',
    },
  });

  // 4. Dispatch SMS via Configured Provider
  const smsText = `Your Import in Nepal verification code is ${otp}. Valid for 5 minutes. Do not share this code.`;

  let providerUsed = 'DEV_MOCK';
  const sparrowToken = process.env.SPARROW_SMS_TOKEN;
  const twilioSid = process.env.TWILIO_ACCOUNT_SID;
  const twilioToken = process.env.TWILIO_AUTH_TOKEN;

  if (sparrowToken && sparrowToken !== 'your_sparrow_sms_token_here') {
    // A. Sparrow SMS (Nepal Official Gateway)
    try {
      const sparrowSender = process.env.SPARROW_SMS_IDENTITY || 'TheAlert';
      const sparrowUrl = `http://api.sparrowsms.com/v2/sms/?token=${encodeURIComponent(
        sparrowToken
      )}&from=${encodeURIComponent(sparrowSender)}&to=${encodeURIComponent(
        norm.national
      )}&text=${encodeURIComponent(smsText)}`;

      const res = await fetch(sparrowUrl, { method: 'GET' });
      const sparrowData = await res.json();
      providerUsed = 'SPARROW_SMS';
      console.log(`[SMS] Sent via Sparrow SMS to ${phone}. Response:`, sparrowData);
    } catch (e: any) {
      console.error('[SMS] Sparrow SMS Error:', e.message);
    }
  } else if (twilioSid && twilioToken && twilioSid !== 'your_twilio_sid_here') {
    // B. Twilio SMS
    try {
      const twilioFrom = process.env.TWILIO_PHONE_NUMBER || '+1234567890';
      const authHeader = Buffer.from(`${twilioSid}:${twilioToken}`).toString('base64');
      const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`;

      const params = new URLSearchParams();
      params.append('From', twilioFrom);
      params.append('To', phone);
      params.append('Body', smsText);

      await fetch(twilioUrl, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authHeader}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: params.toString(),
      });
      providerUsed = 'TWILIO';
      console.log(`[SMS] Sent via Twilio to ${phone}`);
    } catch (e: any) {
      console.error('[SMS] Twilio Error:', e.message);
    }
  } else {
    // C. Development Sandbox / Audit Logger
    console.log(`\n==================================================`);
    console.log(`[SMS AUDIT LOG] OTP DISPATCH FOR: ${phone}`);
    console.log(`[CODE]: >>> ${otp} <<< (Expires in 5 minutes)`);
    console.log(`[PROVIDER]: Development Sandbox (Set SPARROW_SMS_TOKEN or TWILIO_ACCOUNT_SID in .env for live carrier delivery)`);
    console.log(`==================================================\n`);
  }

  return {
    success: true,
    message: `Verification code sent to ${phone}.`,
    cooldownSeconds: 60,
    devOtp: process.env.NODE_ENV !== 'production' ? otp : undefined,
  };
}

/**
 * Verifies an OTP code against the database record with attempt protection
 */
export async function verifyOtpCode(rawPhone: string, inputOtp: string): Promise<VerifyOtpResult> {
  const norm = normalizePhoneNumber(rawPhone);
  if (!norm.isValid) {
    return { success: false, message: 'Invalid phone number format' };
  }

  const phone = norm.e164;
  const cleanOtp = String(inputOtp || '').trim();

  if (!cleanOtp || cleanOtp.length !== 6 || !/^\d{6}$/.test(cleanOtp)) {
    return { success: false, message: 'Please enter a valid 6-digit numeric OTP code.' };
  }

  // Find active OTP record
  const otpRecord = await prisma.phoneOtp.findFirst({
    where: {
      phone,
      isUsed: false,
    },
    orderBy: { createdAt: 'desc' },
  });

  if (!otpRecord) {
    return {
      success: false,
      message: 'No active verification code found. Please request a new code.',
    };
  }

  // Check Expiration
  const now = new Date();
  if (now > otpRecord.expiresAt) {
    await prisma.phoneOtp.update({
      where: { id: otpRecord.id },
      data: { isUsed: true },
    });
    return {
      success: false,
      message: 'Verification code has expired. Please request a new code.',
    };
  }

  // Check Max Attempts (Brute-force protection: 5 attempts max)
  const MAX_ATTEMPTS = 5;
  if (otpRecord.attempts >= MAX_ATTEMPTS) {
    await prisma.phoneOtp.update({
      where: { id: otpRecord.id },
      data: { isUsed: true },
    });
    return {
      success: false,
      message: 'Too many incorrect attempts. This code is now invalid. Please request a new one.',
    };
  }

  // Verify Hash
  const computedHash = hashOtp(cleanOtp, phone);
  if (computedHash !== otpRecord.otpHash) {
    const newAttempts = otpRecord.attempts + 1;
    await prisma.phoneOtp.update({
      where: { id: otpRecord.id },
      data: {
        attempts: newAttempts,
        isUsed: newAttempts >= MAX_ATTEMPTS,
      },
    });

    const attemptsRemaining = MAX_ATTEMPTS - newAttempts;
    return {
      success: false,
      message:
        attemptsRemaining > 0
          ? `Incorrect code. ${attemptsRemaining} attempt${attemptsRemaining > 1 ? 's' : ''} remaining.`
          : 'Too many incorrect attempts. Code has been invalidated.',
      attemptsRemaining,
    };
  }

  // Success: Mark OTP as used
  await prisma.phoneOtp.update({
    where: { id: otpRecord.id },
    data: { isUsed: true },
  });

  return {
    success: true,
    message: 'Phone number verified successfully.',
    phone,
  };
}
