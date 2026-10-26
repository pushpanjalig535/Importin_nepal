/**
 * Phone number normalization and validation library for Import in Nepal.
 * Primary focus on Nepal telecom formats (+977) with international E.164 support.
 */

export interface CountryCode {
  name: string;
  code: string; // e.g. "+977"
  flag: string;
  sample: string;
  digits: number;
}

export const SUPPORTED_COUNTRIES: CountryCode[] = [
  { name: 'Nepal', code: '+977', flag: '🇳🇵', sample: '9841234567', digits: 10 },
  { name: 'India', code: '+91', flag: '🇮🇳', sample: '9876543210', digits: 10 },
  { name: 'United States', code: '+1', flag: '🇺🇸', sample: '2025550143', digits: 10 },
  { name: 'United Kingdom', code: '+44', flag: '🇬🇧', sample: '7911123456', digits: 10 },
  { name: 'United Arab Emirates', code: '+971', flag: '🇦🇪', sample: '501234567', digits: 9 },
  { name: 'Australia', code: '+61', flag: '🇦🇺', sample: '412345678', digits: 9 },
  { name: 'Japan', code: '+81', flag: '🇯🇵', sample: '9012345678', digits: 10 },
];

/**
 * Normalizes any phone input into standard E.164 format (+97798XXXXXXXX)
 */
export function normalizePhoneNumber(rawPhone: string | number, defaultCountryCode = '+977'): {
  e164: string;
  national: string;
  countryCode: string;
  isValid: boolean;
  error?: string;
} {
  if (!rawPhone) {
    return { e164: '', national: '', countryCode: '', isValid: false, error: 'Phone number is required' };
  }

  // Remove spaces, hyphens, parentheses, dots
  let cleaned = String(rawPhone).trim().replace(/[\s\-\(\)\.]/g, '');

  let countryCode = defaultCountryCode;
  let national = cleaned;

  // Check if string starts with '+'
  if (cleaned.startsWith('+')) {
    const matchedCountry = SUPPORTED_COUNTRIES.find((c) => cleaned.startsWith(c.code));
    if (matchedCountry) {
      countryCode = matchedCountry.code;
      national = cleaned.substring(matchedCountry.code.length);
    } else {
      // Generic plus prefix
      const match = cleaned.match(/^(\+\d{1,4})(\d+)$/);
      if (match) {
        countryCode = match[1];
        national = match[2];
      }
    }
  } else if (cleaned.startsWith('00')) {
    // 00 prefix international format
    cleaned = '+' + cleaned.substring(2);
    return normalizePhoneNumber(cleaned, defaultCountryCode);
  } else if (cleaned.startsWith('977') && cleaned.length >= 13) {
    // Has country code without plus
    countryCode = '+977';
    national = cleaned.substring(3);
  } else if (cleaned.startsWith('0') && cleaned.length === 11) {
    // Leading trunk 0
    national = cleaned.substring(1);
  }

  // Remove any remaining non-digit characters from national portion
  national = national.replace(/\D/g, '');

  // Validation for Nepal
  if (countryCode === '+977') {
    // Nepal mobile numbers are 10 digits starting with 98 or 97 (NTC, Ncell, SmartCell)
    if (national.length !== 10) {
      return {
        e164: countryCode + national,
        national,
        countryCode,
        isValid: false,
        error: 'Nepal mobile numbers must be exactly 10 digits (e.g. 9841234567)',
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
    // General international validation (7 to 15 digits according to ITU-T E.164)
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

  const e164 = `${countryCode}${national}`;
  return { e164, national, countryCode, isValid: true };
}

/**
 * Checks if two phone representations refer to the exact same phone number
 */
export function arePhonesEquivalent(phone1: string | number, phone2: string | number): boolean {
  const norm1 = normalizePhoneNumber(phone1);
  const norm2 = normalizePhoneNumber(phone2);
  if (!norm1.isValid || !norm2.isValid) {
    // Fallback: match last 9-10 digits
    const digits1 = String(phone1).replace(/\D/g, '');
    const digits2 = String(phone2).replace(/\D/g, '');
    if (digits1.length >= 9 && digits2.length >= 9) {
      return digits1.slice(-9) === digits2.slice(-9);
    }
    return false;
  }
  return norm1.e164 === norm2.e164;
}
