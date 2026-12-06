import type { Locale, LocalizedText, ProductVariant } from "@/types";

const localeMap: Record<Locale, string> = {
  ar: "ar-DZ",
  fr: "fr-DZ",
  en: "en-DZ",
};

const dinarNumberFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

export function formatCurrency(value: number, language: Locale = "fr"): string {
  void language;
  return `${dinarNumberFormat.format(Math.round(value))} DA`;
}

/**
 * Deterministic small number derived from a string, used to power
 * consistent (non-random-on-every-render) social proof badges.
 */
export function hashSeed(value: string): number {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) % 97;
  }
  return hash;
}

export function formatLegacyDinarHint(value: number, language: Locale): string | null {
  void value;
  void language;
  return null;
}

export function getLocalizedText(value: LocalizedText, language: Locale): string {
  return value[language] || value.en || value.fr || value.ar;
}

export function isRTL(language: Locale): boolean {
  return language === "ar";
}

export function buildVariantLabel(variant: ProductVariant): string {
  return [variant.ram, variant.storage, variant.color].filter(Boolean).join(" / ") || variant.sku;
}

export function formatDate(value: string, language: Locale = "fr"): string {
  return new Intl.DateTimeFormat(localeMap[language], {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
