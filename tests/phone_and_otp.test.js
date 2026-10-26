const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

// Replicate normalization logic for pure unit testing
const SUPPORTED_COUNTRIES = [
  { name: 'Nepal', code: '+977', flag: '🇳🇵', sample: '9841234567', digits: 10 },
  { name: 'India', code: '+91', flag: '🇮🇳', sample: '9876543210', digits: 10 },
  { name: 'United States', code: '+1', flag: '🇺🇸', sample: '2025550143', digits: 10 },
  { name: 'United Kingdom', code: '+44', flag: '🇬🇧', sample: '7911123456', digits: 10 },
  { name: 'United Arab Emirates', code: '+971', flag: '🇦🇪', sample: '501234567', digits: 9 },
  { name: 'Australia', code: '+61', flag: '🇦🇺', sample: '412345678', digits: 9 },
  { name: 'Japan', code: '+81', flag: '🇯🇵', sample: '9012345678', digits: 10 },
];

function normalizePhoneNumber(rawPhone, defaultCountryCode = '+977') {
  if (!rawPhone) {
    return { e164: '', national: '', countryCode: '', isValid: false, error: 'Phone number is required' };
  }

  let cleaned = String(rawPhone).trim().replace(/[\s\-\(\)\.]/g, '');
  let countryCode = defaultCountryCode;
  let national = cleaned;

  if (cleaned.startsWith('+')) {
    const matchedCountry = SUPPORTED_COUNTRIES.find((c) => cleaned.startsWith(c.code));
    if (matchedCountry) {
      countryCode = matchedCountry.code;
      national = cleaned.substring(matchedCountry.code.length);
    } else {
      const match = cleaned.match(/^(\+\d{1,4})(\d+)$/);
      if (match) {
        countryCode = match[1];
        national = match[2];
      }
    }
  } else if (cleaned.startsWith('00')) {
    cleaned = '+' + cleaned.substring(2);
    return normalizePhoneNumber(cleaned, defaultCountryCode);
  } else if (cleaned.startsWith('977') && cleaned.length >= 13) {
    countryCode = '+977';
    national = cleaned.substring(3);
  } else if (cleaned.startsWith('0') && cleaned.length === 11) {
    national = cleaned.substring(1);
  }

  national = national.replace(/\D/g, '');

  if (countryCode === '+977') {
    if (national.length !== 10) {
      return {
        e164: countryCode + national,
        national,
        countryCode,
        isValid: false,
        error: 'Nepal mobile numbers must be exactly 10 digits',
      };
    }
    if (!national.startsWith('98') && !national.startsWith('97') && !national.startsWith('96')) {
      return {
        e164: countryCode + national,
        national,
        countryCode,
        isValid: false,
        error: 'Nepal mobile numbers must start with 98, 97, or 96',
      };
    }
  } else {
    if (national.length < 7 || national.length > 15) {
      return {
        e164: countryCode + national,
        national,
        countryCode,
        isValid: false,
        error: 'Invalid phone number length',
      };
    }
  }

  return { e164: `${countryCode}${national}`, national, countryCode, isValid: true };
}

function arePhonesEquivalent(p1, p2) {
  const n1 = normalizePhoneNumber(p1);
  const n2 = normalizePhoneNumber(p2);
  if (!n1.isValid || !n2.isValid) {
    const d1 = String(p1).replace(/\D/g, '');
    const d2 = String(p2).replace(/\D/g, '');
    return d1.length >= 9 && d2.length >= 9 && d1.slice(-9) === d2.slice(-9);
  }
  return n1.e164 === n2.e164;
}

function hashOtp(phone, otp, secret = 'dev_test_secret') {
  return crypto.createHmac('sha256', secret).update(`${phone}:${otp}`).digest('hex');
}

describe('Import in Nepal — Phone Normalization & OTP Security Suite', () => {
  test('Normalizes standard 10-digit Nepal mobile number to E.164', () => {
    const res = normalizePhoneNumber('9851144990');
    assert.strictEqual(res.isValid, true);
    assert.strictEqual(res.e164, '+9779851144990');
    assert.strictEqual(res.countryCode, '+977');
    assert.strictEqual(res.national, '9851144990');
  });

  test('Normalizes formatted Nepal phone with spaces, hyphens, and +977 prefix', () => {
    const res = normalizePhoneNumber('+977-980-195-0786');
    assert.strictEqual(res.isValid, true);
    assert.strictEqual(res.e164, '+9779801950786');
  });

  test('Normalizes leading 0 formatted Nepal phone (09841234567)', () => {
    const res = normalizePhoneNumber('09841234567');
    assert.strictEqual(res.isValid, true);
    assert.strictEqual(res.e164, '+9779841234567');
  });

  test('Normalizes international phone numbers correctly (India +91, US +1)', () => {
    const india = normalizePhoneNumber('+91 98765 43210');
    assert.strictEqual(india.isValid, true);
    assert.strictEqual(india.e164, '+919876543210');

    const us = normalizePhoneNumber('+1 (202) 555-0143');
    assert.strictEqual(us.isValid, true);
    assert.strictEqual(us.e164, '+12025550143');
  });

  test('Rejects invalid Nepal numbers (wrong length or starting digit)', () => {
    const tooShort = normalizePhoneNumber('984123');
    assert.strictEqual(tooShort.isValid, false);

    const wrongPrefix = normalizePhoneNumber('9141234567');
    assert.strictEqual(wrongPrefix.isValid, false);
  });

  test('arePhonesEquivalent verifies identical phone numbers across different formats', () => {
    assert.strictEqual(arePhonesEquivalent('9851144990', '+977-9851144990'), true);
    assert.strictEqual(arePhonesEquivalent('+977 980 195 0786', '9801950786'), true);
    assert.strictEqual(arePhonesEquivalent('9851144990', '9843804954'), false);
  });

  test('Cryptographic OTP hash is deterministic and tamper-resistant', () => {
    const phone = '+9779841234567';
    const otp = '492815';
    const hash1 = hashOtp(phone, otp);
    const hash2 = hashOtp(phone, otp);
    const hashWrongOtp = hashOtp(phone, '123456');

    assert.strictEqual(hash1, hash2);
    assert.notStrictEqual(hash1, hashWrongOtp);
    assert.strictEqual(hash1.length, 64); // SHA-256 hex length
  });
});
