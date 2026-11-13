import * as cheerio from 'cheerio';
import { prisma } from './prisma';

export interface ScrapedProduct {
  success: boolean;
  platform: string;
  url: string;
  title: string;
  priceInr: number;
  imageUrl: string;
  brand?: string;
  requiresManualInput?: boolean;
  warning?: string;
  isRestricted?: boolean;
  restrictedReason?: string;
  message?: string;
}

export function identifyPlatform(url: string): { name: string; domain: string } {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();

    if (host.includes('amazon.')) return { name: 'Amazon India', domain: 'amazon.in' };
    if (host.includes('flipkart.')) return { name: 'Flipkart', domain: 'flipkart.com' };
    if (host.includes('meesho.')) return { name: 'Meesho', domain: 'meesho.com' };
    if (host.includes('myntra.')) return { name: 'Myntra', domain: 'myntra.com' };
    if (host.includes('ajio.')) return { name: 'Ajio', domain: 'ajio.com' };
    if (host.includes('nykaa.')) return { name: 'Nykaa', domain: 'nykaa.com' };

    return { name: 'Other Indian Platform', domain: host };
  } catch (e) {
    return { name: 'Unknown', domain: '' };
  }
}

export async function checkRestrictedKeywords(text: string): Promise<{ isRestricted: boolean; action: string; reason: string }> {
  try {
    const rules = await prisma.restrictedProductRule.findMany({
      where: { isActive: true },
    });

    const lower = text.toLowerCase();
    for (const rule of rules) {
      if (rule.patternType === 'KEYWORD') {
        if (lower.includes(rule.patternValue.toLowerCase())) {
          return { isRestricted: true, action: rule.action, reason: rule.reason };
        }
      }
    }
  } catch (err) {
    // fallback if DB not yet loaded
  }

  return { isRestricted: false, action: '', reason: '' };
}

/** Extract the first valid HTTP/HTTPS URL from arbitrary text */
export function extractUrlFromText(text: string): string | null {
  const match = text.match(/https?:\/\/[^\s<>"{}|\\^`[\]]+/i);
  return match ? match[0].replace(/[.,;:!?)]+$/, '') : null;
}

/** Extract all valid HTTP/HTTPS URLs from arbitrary text */
export function extractAllUrlsFromText(text: string): string[] {
  const matches = text.match(/https?:\/\/[^\s<>"{}|\\^`[\]]+/gi) || [];
  return matches.map((u) => u.replace(/[.,;:!?)]+$/, ''));
}

export async function scrapeProductDetails(rawUrl: string): Promise<ScrapedProduct> {
  // Extract first URL from text in case mixed input arrives
  const extracted = extractUrlFromText(rawUrl.trim());
  const cleanUrl = extracted ?? rawUrl.trim();
  const platform = identifyPlatform(cleanUrl);

  const fallbackResult: ScrapedProduct = {
    success: false,
    platform: platform.name,
    url: cleanUrl,
    title: '',
    priceInr: 0,
    imageUrl: '',
    requiresManualInput: true,
    message: 'We could not automatically retrieve product details from this merchant due to anti-bot protection. Please enter the details manually below.',
  };

  try {
    const response = await fetch(cleanUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
        'Accept':
          'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9,hi;q=0.8',
      },
      next: { revalidate: 3600 },
    });

    if (!response.ok) {
      return fallbackResult;
    }

    const html = await response.text();
    const $ = cheerio.load(html);

    // 1. Extract Title
    let title =
      $('meta[property="og:title"]').attr('content') ||
      $('meta[name="twitter:title"]').attr('content') ||
      $('#productTitle').text().trim() ||
      $('h1.pdp-title, h1.title, h1').first().text().trim() ||
      $('title').text().trim();

    // Clean marketplace suffixes
    title = title.replace(/\s*\|\s*(Amazon\.in|Flipkart|Meesho|Myntra|Ajio).*$/i, '').trim();

    // 2. Extract Image
    let imageUrl =
      $('meta[property="og:image"]').attr('content') ||
      $('meta[name="twitter:image"]').attr('content') ||
      $('#landingImage').attr('src') ||
      $('img.image-grid-image').attr('src') ||
      '';

    // 3. Extract Price in INR
    let priceInr = 0;

    // Check OpenGraph price
    const ogPrice = $('meta[property="product:price:amount"]').attr('content') ||
                    $('meta[property="og:price:amount"]').attr('content');
    if (ogPrice && !isNaN(parseFloat(ogPrice))) {
      priceInr = parseFloat(ogPrice);
    }

    // Check JSON-LD schema
    if (!priceInr) {
      $('script[type="application/ld+json"]').each((_, el) => {
        try {
          const json = JSON.parse($(el).html() || '{}');
          if (json['@type'] === 'Product' && json.offers) {
            const offer = Array.isArray(json.offers) ? json.offers[0] : json.offers;
            if (offer?.price) {
              priceInr = parseFloat(offer.price);
            }
          }
        } catch (e) {
          // ignore invalid json-ld
        }
      });
    }

    // Check standard Amazon / Flipkart / Myntra / Meesho price selectors
    if (!priceInr) {
      const selectors = [
        // Amazon
        '.a-price .a-offscreen',
        '#priceblock_ourprice',
        '#priceblock_dealprice',
        '#corePrice_feature_div .a-price .a-offscreen',
        '.a-price-whole',
        // Flipkart
        '._30jeq3._16Jk6d',
        '._30jeq3',
        // Myntra
        '.pdp-price strong',
        '.pdp-mrp strong',
        // Meesho / generic
        '[class*="price"]:not([class*="strike"]):not([class*="mrp"])',
      ];
      for (const sel of selectors) {
        const raw = $(sel).first().text().replace(/[^\d.]/g, '');
        if (raw && !isNaN(parseFloat(raw)) && parseFloat(raw) > 0) {
          priceInr = parseFloat(raw);
          break;
        }
      }
    }

    // Restriction check
    const restriction = await checkRestrictedKeywords(title + ' ' + cleanUrl);

    if (!title || priceInr <= 0) {
      // Partial information extracted: pass title & image to manual modal
      return {
        ...fallbackResult,
        title: title || '',
        imageUrl: imageUrl || '',
        isRestricted: restriction.isRestricted,
        restrictedReason: restriction.reason,
      };
    }

    return {
      success: true,
      platform: platform.name,
      url: cleanUrl,
      title,
      priceInr,
      imageUrl,
      requiresManualInput: false,
      isRestricted: restriction.isRestricted,
      restrictedReason: restriction.reason,
      warning: restriction.isRestricted && restriction.action === 'WARN' ? restriction.reason : undefined,
    };
  } catch (error) {
    return fallbackResult;
  }
}
