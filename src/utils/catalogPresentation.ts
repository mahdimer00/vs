import type { Locale, Product, ProductVariant } from "@/types";
import { getLocalizedText } from "@/utils/format";

export const specKeys = {
  cpu: /معالج|\bcpu\b|processor|processeur/i,
  ram: /رام|\bram\b|mémoire vive|^mémoire$|memory/i,
  storage: /تخزين|storage|stockage|disque|\b(?:nvme|ssd|hdd|emmc)\b/i,
  screen: /^(?!.*(?:كرت|بطاقة|carte|graphics|graphique|gpu)).*(?:شاشة|screen|[eé]cran|inch|بوصة|display)/i,
  gpu: /كرت|رسوميات|\bgpu\b|graphics|graphique|\bvga\b/i,
  battery: /بطاري|batt?er(?:y|ie|ire)|battrire|baterie/i,
  condition: /حالة|condition|[eé]tat/i,
  usage: /استخدام|استعمال|يناسب|مناسب|usage|use cases?|recommended for|idéal pour/i,
};

export function productSpecs(product: Product): [string, string][] {
  return Object.entries(product.specifications ?? {}).filter(([key, value]) => key.trim() && value?.trim());
}

export function defaultProductVariant(product: Product) {
  return product.variants.find((variant) => variant.stock > 0) ?? product.variants[0];
}

export function productPrice(product: Product, variant: ProductVariant | undefined = defaultProductVariant(product)) {
  return variant?.price ?? product.discountPrice ?? product.basePrice;
}

export function previousProductPrice(product: Product, price: number) {
  // The catalog markdown is product-wide. Do not use it to compare different configurations.
  return price === product.discountPrice && product.basePrice > price ? product.basePrice : null;
}

export function weakBattery(value: string) {
  const percent = value.match(/(\d{1,3})\s*[%٪]/)?.[1];
  return (percent !== undefined && Number(percent) < 50)
    || /لاش[ةه]?|\bلش\b|ضعيف|متوسط|ميت|لا\s+تشحن|بدون|faible|moyen|l[aâ]che|weak|dead|mort|sans|not charging/i.test(value);
}

export function productWarnings(product: Product, language: Locale): string[] {
  const warning = /ملاحظة|تنبيه|مشكلة?|عيب|كسر|مكسور|خدش|منزوع|لا\s*(?:تشحن|يعمل)|بدون\s+بطاري|(?:بطاري[^،.\n]*)(?:ضعيف|لاش|ميت)|faible|dead|sans batterie|problem|broken|crack|scratch|d[eé]faut|cass(?:[eé]|ure)|rayure|warning|remarque|missing key/i;
  const notes = getLocalizedText(product.description, language).split(/\n|(?<=[.!؟])\s+|؛|;/)
    .map((line) => line.trim())
    .filter((line) => warning.test(line) && !/^(?:البطاري[ةه]|بطاري[ةه]|battery|batterie)\s+(?:ضعيفة|weak|faible)[.!؟]?$/i.test(line));
  const specs = productSpecs(product)
    .filter(([key, value]) => !specKeys.battery.test(key) && warning.test(`${key} ${value}`))
    .map(([key, value]) => `${key}: ${value}`);
  return [...new Set([product.adminNote?.trim() ?? "", ...notes, ...specs].filter(Boolean))];
}

export function productUsage(product: Product, language: Locale): string[] {
  const fields = productSpecs(product).filter(([key]) => specKeys.usage.test(key)).map(([, value]) => value.trim());
  const description = getLocalizedText(product.description, language);
  const recommendation = description.match(/(?:^|[\n.!؟]\s*)(?:مناسب\s*(?:لـ\s*[:：]|لـ?\s+)|id[eé]al pour\s*[:：]?\s*|(?:ideal|suitable|recommended) for\s*[:：]?\s*)([^\n.!؟]+)/i)?.[1]?.trim();
  return [...new Set([...fields, ...(recommendation ? [recommendation] : [])])];
}

export function batteryCondition(product: Product, language: Locale): string | undefined {
  const spec = productSpecs(product).find(([key]) => specKeys.battery.test(key))?.[1].trim();
  const text = [product.adminNote, getLocalizedText(product.description, language), ...Object.values(product.name)]
    .filter(Boolean).join("\n");
  const mentions = text.split(/\n|[؛;]|(?<=[.!؟])\s+/).map((line) => line.trim())
    .filter((line) => specKeys.battery.test(line));
  if (spec && weakBattery(spec)) return spec;
  return mentions.find(weakBattery) || spec || mentions.find((line) => /\d\s*[%٪]|جيد|ممتاز|bonne|good|excellent/i.test(line));
}
