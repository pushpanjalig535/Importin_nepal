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

/** Extract slug/title, ASIN, and image heuristic from URL when bot blocks page HTML */
export function extractMetadataFromUrl(url: string, platformName: string): { title: string; imageUrl: string } {
  let title = '';
  let imageUrl = '';

  try {
    const parsed = new URL(url);
    const path = parsed.pathname;

    if (platformName.includes('Amazon') || parsed.hostname.includes('amazon.')) {
      // ASIN pattern
      const asinMatch = path.match(/(?:dp|gp\/product)\/([A-Z0-9]{10})/i);
      if (asinMatch) {
        const asin = asinMatch[1];
        imageUrl = `https://images-na.ssl-images-amazon.com/images/P/${asin}.01.MAIN._SCRMZZZZZZ_.jpg`;
      }
      // Product title from URL slug: /<Product-Name-Slug>/dp/ASIN
      const slugMatch = path.match(/\/([^\/]+)\/dp\//i);
      if (slugMatch && !slugMatch[1].startsWith('B0') && !slugMatch[1].startsWith('product')) {
        title = decodeURIComponent(slugMatch[1]).replace(/[-_+]/g, ' ').trim();
      }
    } else if (platformName.includes('Flipkart') || parsed.hostname.includes('flipkart.')) {
      // Flipkart: /<product-title-slug>/p/itm...
      const slugMatch = path.match(/\/([^\/]+)\/p\//i);
      if (slugMatch) {
        title = decodeURIComponent(slugMatch[1]).replace(/[-_+]/g, ' ').trim();
      }
    } else if (platformName.includes('Myntra') || parsed.hostname.includes('myntra.')) {
      // Myntra: /.../<product-slug>/<id>/buy
      const slugMatch = path.match(/\/([^\/]+)\/\d+\/buy/i) || path.match(/\/([^\/]+)\/\d+/i);
      if (slugMatch) {
        title = decodeURIComponent(slugMatch[1]).replace(/[-_+]/g, ' ').trim();
      }
    } else if (platformName.includes('Meesho') || parsed.hostname.includes('meesho.')) {
      // Meesho: /s/p/<code...> or /<product-title>/p/<code...>
      const slugMatch = path.match(/\/([^\/]+)\/p\//i);
      if (slugMatch && slugMatch[1] !== 's') {
        title = decodeURIComponent(slugMatch[1]).replace(/[-_+]/g, ' ').trim();
      }
    }

    // Capitalize words if title extracted from slug
    if (title) {
      title = title
        .split(' ')
        .filter(Boolean)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
        .join(' ');
    }
  } catch (e) {
    // ignore URL parsing failure
  }

  return { title, imageUrl };
}

export async function scrapeProductDetails(rawUrl: string): Promise<ScrapedProduct> {
  // Extract first URL from text in case mixed input arrives
  const extracted = extractUrlFromText(rawUrl.trim());
  const cleanUrl = extracted ?? rawUrl.trim();
  const platform = identifyPlatform(cleanUrl);
  const urlMeta = extractMetadataFromUrl(cleanUrl, platform.name);

  const fallbackResult: ScrapedProduct = {
    success: false,
    platform: platform.name,
    url: cleanUrl,
    title: urlMeta.title || '',
    priceInr: 0,
    imageUrl: urlMeta.imageUrl || '',
    requiresManualInput: true,
    message: 'We could not automatically retrieve product details from this merchant due to anti-bot protection. Please enter the details manually below.',
  };

  try {
    const response = await fetch(cleanUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
        'Accept':
          'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-IN,en-US;q=0.9,en;q=0.8',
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
      $('title').text().trim() ||
      urlMeta.title;

    // Clean marketplace suffixes and generic title noise
    title = title
      .replace(/\s*(?:Price in India\s*-\s*Buy\s*|online at Flipkart\.com).*$/i, '')
      .replace(/\s*\|\s*(Amazon\.in|Flipkart|Meesho|Myntra|Ajio).*$/i, '')
      .replace(/\s*:\s*Buy .* online at best price.*$/i, '')
      .trim();

    // 2. Extract Image
    let imageUrl =
      $('meta[property="og:image"]').attr('content') ||
      $('meta[name="twitter:image"]').attr('content') ||
      $('#landingImage').attr('src') ||
      $('img.image-grid-image').attr('src') ||
      urlMeta.imageUrl ||
      '';

    // 3. Extract Price in INR
    let priceInr = 0;

    // Check OpenGraph price
    const ogPrice = $('meta[property="product:price:amount"]').attr('content') ||
                    $('meta[property="og:price:amount"]').attr('content');
    if (ogPrice && !isNaN(parseFloat(ogPrice))) {
      priceInr = parseFloat(ogPrice);
    }

    // Check JSON-LD schema (handles objects or arrays of objects)
    if (!priceInr) {
      $('script[type="application/ld+json"]').each((_, el) => {
        try {
          const raw = $(el).html() || '{}';
          const parsed = JSON.parse(raw);
          const items = Array.isArray(parsed) ? parsed : [parsed];

          for (const item of items) {
            if (item && (item['@type'] === 'Product' || item.offers)) {
              if (!title && item.name) {
                title = item.name;
              }
              if (!imageUrl && item.image) {
                imageUrl = Array.isArray(item.image) ? item.image[0] : item.image;
              }
              const offer = Array.isArray(item.offers) ? item.offers[0] : item.offers;
              if (offer && offer.price && !isNaN(parseFloat(offer.price))) {
                priceInr = parseFloat(offer.price);
                break;
              }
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
        '.Nx9bqj',
        '.CxhGGd',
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

    // 4. Meta description extraction (Flipkart SSR includes: "Buy ... for Rs.79999 online.")
    if (!priceInr) {
      const metaDesc =
        $('meta[name="Description"]').attr('content') ||
        $('meta[name="description"]').attr('content') ||
        $('meta[property="og:description"]').attr('content') ||
        '';
      const descPriceMatch = metaDesc.match(/(?:for\s+Rs\.?|Rs\.?|INR|₹)\s*([0-9,]+)/i);
      if (descPriceMatch && descPriceMatch[1]) {
        const cleanPrice = parseFloat(descPriceMatch[1].replace(/,/g, ''));
        if (!isNaN(cleanPrice) && cleanPrice > 0) {
          priceInr = cleanPrice;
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
