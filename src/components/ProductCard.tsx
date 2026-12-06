import { AlertTriangle, Banknote, BatteryCharging, Heart, ImageOff, Monitor, ShieldCheck, ShoppingCart, Star } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useApp } from "@/hooks/useApp";
import type { Locale, Product } from "@/types";
import { formatCurrency, getLocalizedText } from "@/utils/format";
import { translate } from "@/utils/i18n";
import { batteryCondition, defaultProductVariant, previousProductPrice, productPrice, productSpecs, productUsage, productWarnings, specKeys, weakBattery } from "@/utils/catalogPresentation";

export function extractLaptopSpecs(product: Product): { cpu?: string; ram?: string; storage?: string; screen?: string; gpu?: string } | null {
  const nameText = `${product.name.ar || ""} ${product.name.fr || ""} ${product.name.en || ""}`;
  const specs = productSpecs(product);

  // Pull screen from specs if present (handles 'الشاشة', 'Screen', 'Ecran', etc.)
  const specScreenEntry = specs.find(([key]) => specKeys.screen.test(key));
  const specScreenText = specScreenEntry ? specScreenEntry[1] : "";

  // Pull CPU from specs if present
  const specCpuEntry = specs.find(([key]) => specKeys.cpu.test(key));
  const specCpuText = specCpuEntry ? specCpuEntry[1] : "";

  // Pull RAM from specs
  const specRamEntry = specs.find(([key]) => specKeys.ram.test(key));
  const specRamText = specRamEntry ? specRamEntry[1] : "";

  // Pull storage from specs
  const specStorageEntry = specs.find(([key]) => specKeys.storage.test(key));
  const specStorageText = specStorageEntry ? specStorageEntry[1] : "";
  const specGpuEntry = specs.find(([key]) => specKeys.gpu.test(key));
  const specGpuText = specGpuEntry ? specGpuEntry[1] : "";

  // Full search text: name + all spec values
  const specValues = specs.map(([, value]) => value).join(" ");
  const variant = defaultProductVariant(product);

  // ── CPU extraction ──
  let cpu = specCpuText || undefined;
  const cpuSourceText = `${specCpuText} ${nameText} ${specValues}`;
  const cpuMatch = cpuSourceText.match(/AMD\s+Ryzen\s*[3579]\s*(?:Pro\s*)?\d{4}[A-Z]*/i)
    || cpuSourceText.match(/Ryzen\s*[3579]\s*(?:Pro\s*)?\d{4}[A-Z]*/i)
    || cpuSourceText.match(/Intel\s+Core\s+i[3579][-\s]?[A-Z]?\d{3,5}[A-Z]{0,3}/i)
    || cpuSourceText.match(/Core\s+i[3579][-\s]?[A-Z]?\d{3,5}[A-Z]{0,3}/i)
    || cpuSourceText.match(/\bi[3579][-\s]?\d{3,5}[A-Z]{0,3}\b/i)
    || cpuSourceText.match(/Intel\s+Core\s+i[3579]\b/i)
    || cpuSourceText.match(/Core\s+i[3579]\b/i)
    || cpuSourceText.match(/\bi[3579]\b/i)
    || cpuSourceText.match(/Intel\s+Pentium\s+(?:Dual-Core\s+)?[A-Z]?\d+[A-Z\d]*/i)
    || cpuSourceText.match(/Pentium\s+(?:Dual-Core\s+)?[A-Z]?\d+[A-Z\d]*/i)
    || cpuSourceText.match(/Intel\s+Celeron\s+[A-Z]?\d+[A-Z\d]*/i)
    || cpuSourceText.match(/Celeron\s+[A-Z]?\d+[A-Z\d]*/i)
    || cpuSourceText.match(/AMD\s+Athlon\s+(?:II\s+)?X?\d?\s*[A-Z]?\d+[A-Z\d]*/i)
    || cpuSourceText.match(/AMD\s+Dual.?Core\s+[A-Z]?\d+[A-Z\d]*/i)
    || cpuSourceText.match(/AMD\s+A\d+[-\s]?\d*[A-Z]*/i)
    || cpuSourceText.match(/AMD\s+E[12](?:\s+Vision)?/i)
    || cpuSourceText.match(/AMD\s+Vision\s+Pro/i)
    || cpuSourceText.match(/\bCeleron\b/i)
    || cpuSourceText.match(/\bPentium\b/i)
    || cpuSourceText.match(/\bAMD\b/i);
  if (cpuMatch && !cpu) {
    cpu = cpuMatch[0].replace(/\s+/g, " ").trim();
    const genMatch = cpuSourceText.match(/(\d+)(?:e?m?e|th|ème|st|nd|rd)\s*(?:gén?|gen)?/i);
    if (genMatch) cpu += ` ${genMatch[1]}ᵉ`;
  }

  // ── RAM extraction ──
  let ram = variant?.ram || specRamText || undefined;
  const ramSourceText = ram || nameText;
  const ramMatch = ramSourceText.match(/(\d+)\s*(?:GB|Go)\s*(?:RAM|DDR|LPDDR)/i)
    || ramSourceText.match(/RAM\s*[:\s]*(\d+)/i)
    || (ram ? ramSourceText.match(/^(\d+)\s*(?:GB|Go)?(?:\s|$)/i) : null)
    || nameText.match(/(\d+)\/\d+/);
  if (ramMatch) {
    const val = parseInt(ramMatch[1]);
    if (val >= 2 && val <= 128) ram = `${val} GB`;
  }

  // ── Storage extraction ──
  let storage = variant?.storage || specStorageText || undefined;
  const storageSourceText = storage || nameText;
  const storageMatch = storageSourceText.match(/(\d+(?:\.\d+)?)\s*(TB|To|GB|Go)?\s*(NVMe|NVM|SSD|HDD)/i)
    || storageSourceText.match(/(NVMe|NVM|SSD|HDD)\s*(\d+(?:\.\d+)?)\s*(TB|To|GB|Go)?/i)
    || nameText.match(/(\d+(?:\.\d+)?)\s*(TB|To|GB|Go)?\s*(NVMe|NVM|SSD|HDD)/i)
    || nameText.match(/(NVMe|NVM|SSD|HDD)\s*(\d+(?:\.\d+)?)\s*(TB|To|GB|Go)?/i)
    || nameText.match(/\d+\/(\d+)\s*(?:nvme|ssd|nvm|gb|go)/i);
  if (storageMatch) {
    const first = storageMatch[1];
    const second = storageMatch[2];
    const third = storageMatch[3];
    const type = /NVMe|NVM|SSD|HDD/i.test(first) ? first : third;
    const amount = /NVMe|NVM|SSD|HDD/i.test(first) ? second : first;
    const unit = /NVMe|NVM|SSD|HDD/i.test(first) ? third : second;
    const val = parseFloat(amount);
    if (val >= 1 && val <= 4096) {
      const normalizedUnit = /TB|To/i.test(unit || "") || val >= 1000 ? "TB" : "GB";
      const normalizedValue = normalizedUnit === "TB" && val >= 1000 ? val / 1000 : val;
      const normalizedType = /NVMe|NVM/i.test(type || "") ? "NVMe" : /SSD/i.test(type || "") ? "SSD" : /HDD/i.test(type || "") ? "HDD" : "";
      storage = `${Number.isInteger(normalizedValue) ? normalizedValue : normalizedValue.toFixed(1)} ${normalizedUnit}${normalizedType ? ` ${normalizedType}` : ""}`;
    }
  }

  // ── Screen extraction ──
  let screen = specScreenText || undefined;
  const screenSourceText = specScreenText || nameText;
  const screenMatch = screenSourceText.match(/(\d+(?:[.,]\d+)?)\s*-?\s*(?:["'’″]|inch|pouce|بوصة)/i)
    || (screen ? screenSourceText.match(/^(\d{2}(?:[.,]\d+)?)\s*$/) : null);
  if (screenMatch) {
    const val = parseFloat(screenMatch[1].replace(",", "."));
    if (!screen && val >= 10 && val <= 22) screen = `${val}"`;
  }

  let gpu = specGpuText || undefined;
  const gpuSourceText = `${specGpuText} ${nameText} ${specValues}`;
  const gpuMatch = gpuSourceText.match(/NVIDIA\s+GeForce\s+[A-Z]*\s?\d{3,4}M?(?:\s*\d+\s*GB)?/i)
    || gpuSourceText.match(/GeForce\s+[A-Z]*\s?\d{3,4}M?(?:\s*\d+\s*GB)?/i)
    || gpuSourceText.match(/AMD\s+Radeon\s+(?:HD\s*)?\d{3,4}[A-Z]?(?:\s*\d+\s*GB)?/i)
    || gpuSourceText.match(/Radeon\s+(?:HD\s*)?\d{3,4}[A-Z]?(?:\s*\d+\s*GB)?/i)
    || gpuSourceText.match(/Intel\s+Iris\s+Xe/i)
    || gpuSourceText.match(/Intel\s+UHD\s+\d{3,4}/i)
    || gpuSourceText.match(/Intel\s+HD\s+\d{3,4}/i)
    || gpuSourceText.match(/Intel\s+HD\s+Graphics/i)
    || gpuSourceText.match(/ATI\s+Mobility\s+Radeon/i);
  if (gpuMatch && !gpu) {
    gpu = gpuMatch[0].replace(/\s+/g, " ").trim();
    if (/^GeForce/i.test(gpu)) gpu = `NVIDIA ${gpu}`;
    if (/^Radeon/i.test(gpu)) gpu = `AMD ${gpu}`;
  }

  if (!cpu && !ram && !storage && !screen && !gpu) return null;
  return { cpu, ram, storage, screen, gpu };
}

function cpuLogo(cpu?: string): string | null {
  if (!cpu) return null;
  if (/ryzen\s*5/i.test(cpu)) return "/cpu-ryzen5.png";
  if (/ryzen\s*7/i.test(cpu)) return "/cpu-ryzen7.png";
  if (/ryzen/i.test(cpu)) return "/cpu-ryzen.png";
  if (/i3/i.test(cpu)) return "/cpu-i3.png";
  if (/i5/i.test(cpu)) return "/cpu-i5.png";
  if (/i7/i.test(cpu)) return "/cpu-i7.png";
  if (/pentium/i.test(cpu)) return "/cpu-pentium.png";
  if (/celeron/i.test(cpu)) return "/cpu-celeron.png";
  if (/amd|athlon/i.test(cpu)) return "/cpu-amd.png";
  return /intel|core|^i[3579]\b/i.test(cpu) ? "/cpu-intel.png" : null;
}

function fullCpuName(cpu?: string): string | undefined {
  if (!cpu) return undefined;
  let value = cpu.replace(/\s+/g, " ").trim();
  if (/^i[3579]/i.test(value)) value = `Intel Core ${value}`;
  if (/^Core\s+i[3579]/i.test(value)) value = `Intel ${value}`;
  if (/^Pentium/i.test(value)) value = `Intel ${value}`;
  if (/^Celeron/i.test(value)) value = `Intel ${value}`;
  if (/^Ryzen/i.test(value)) value = `AMD ${value}`;
  value = value
    .replace(/Intel\s+Intel\s+/i, "Intel ")
    .replace(/Core\s+(i[3579])\s+([A-Z]?\d{3,5}[A-Z]{0,3})/i, "Core $1-$2")
    .replace(/\b(i[3579])\s+([A-Z]?\d{3,5}[A-Z]{0,3})/i, "$1-$2")
    .replace(/\s+\d+(?:\.\d+)?\s*GHz.*$/i, "")
    .trim();
  return value;
}

function cardCpuName(cpu?: string): string | undefined {
  const value = fullCpuName(cpu);
  if (!value) return undefined;
  return value
    .replace(/^Intel\s+Core\s+/i, "")
    .replace(/^Intel\s+/i, "")
    .replace(/^AMD\s+Ryzen/i, "Ryzen")
    .replace(/^AMD\s+/i, "")
    .replace(/\s+\d+(?:st|nd|rd|th|e|eme|ème|ᵉ|áµ‰).*$/i, "")
    .replace(/[\s–—-]+$/, "")
    .trim();
}

function compactModelName(product: Product, brandName: string, specs: ReturnType<typeof extractLaptopSpecs>, language: Locale): string {
  const names = [product.name.en, product.name.fr, product.name.ar, getLocalizedText(product.name, language)].filter(Boolean);
  const rawName = names.find((name) => /[A-Za-z0-9]/.test(name)) || names[0] || brandName;
  const normalized = rawName
    .replace(/\s+/g, " ")
    .replace(/[|]+/g, " – ")
    .trim();

  const modelPatterns = [
    /\bLenovo\s+ThinkPad\s+[A-Z]?\d+[A-Z0-9-]*/i,
    /\bThinkPad\s+[A-Z]?\d+[A-Z0-9-]*/i,
    /\bLenovo\s+IdeaPad(?:\s+Slim)?(?:\s+[A-Z0-9-]+)?/i,
    /\bDell\s+Latitude\s+\d+[A-Z0-9-]*/i,
    /\bLatitude\s+\d+[A-Z0-9-]*/i,
    /\bHP\s+(?:ProBook|Pavilion|EliteBook|ProtectSmart)\s*[A-Z0-9-]*/i,
    /\b(?:ProBook|Pavilion|EliteBook|ProtectSmart)\s*[A-Z0-9-]*/i,
    /\bAcer\s+Aspire(?:\s+[A-Z0-9-]+){0,2}/i,
    /\bAspire\s+[A-Z0-9-]+/i,
    /\bASUS\s+[A-Z]\d+[A-Z0-9-]*/i,
    /\beMachines\s+[A-Z]\d+[A-Z0-9-]*/i,
    /\bMSI\s+[A-Z]+\d+[A-Z0-9-]*/i,
    /\bSony\s+VAIO(?:\s+\w+)?/i,
    /\bFujitsu\s+LIFEBOOK\s+[A-Z0-9-]+/i,
    /\bPACKARD\s+BELL(?:\s+[A-Z0-9-]+)?/i,
    /\bToshiba\s+[A-Z0-9-]+/i,
  ];

  for (const pattern of modelPatterns) {
    const match = normalized.match(pattern);
    if (match?.[0]) return match[0].replace(/\s+[-–]\s*$/g, "").trim();
  }

  const firstSegment = normalized.split(/\s+[–-]\s+|\s+\|\s+/)[0]?.trim();
  if (firstSegment && firstSegment.length > 4 && firstSegment.toLowerCase() !== brandName.toLowerCase()) {
    return firstSegment;
  }

  const cpu = specs?.cpu ? ` ${specs.cpu}` : "";
  return `${brandName}${cpu}`.trim();
}

function hasDedicatedGpu(gpu?: string): boolean {
  if (!gpu) return false;
  return /nvidia|geforce|radeon|ati/i.test(gpu) && !/intel|حسب المعالج/i.test(gpu);
}

function hasDoubleGraphics(product: Product, specs: ReturnType<typeof extractLaptopSpecs>): boolean {
  if (!specs?.gpu || !hasDedicatedGpu(specs.gpu)) return false;
  const allText = `${product.name.ar} ${product.name.fr} ${product.name.en} ${Object.values(product.specifications ?? {}).join(" ")}`;
  return /intel|core\s+i[3579]|pentium|celeron/i.test(allText) || /intel\s+(hd|uhd|iris)/i.test(allText);
}

function compactGpuName(gpu?: string): string | null {
  if (!gpu) return null;
  return gpu
    .replace(/Intel\s+HD\s+Graphics/i, "Intel HD")
    .replace(/\s+/g, " ")
    .trim();
}

function laptopUseCases(specs: ReturnType<typeof extractLaptopSpecs>, doubleGraphics: boolean, language: Locale): string[] {
  if (!specs) return [];
  const cpu = fullCpuName(specs.cpu)?.toLowerCase() ?? "";
  const hasSsd = /ssd|nvme/i.test(specs.storage ?? "");
  const screenValue = parseFloat(specs.screen ?? "0") || 0;
  const basicCpu = /celeron|pentium|e1|dual-core/i.test(cpu);
  const labels = {
    study: language === "ar" ? "دراسة وتصفح" : language === "fr" ? "Etudes & navigation" : "Study & browsing",
    daily: language === "ar" ? "عمل وبرامج يومية" : language === "fr" ? "Travail quotidien" : "Daily work",
    graphics: language === "ar" ? "تصميم وبرامج رسومية" : language === "fr" ? "Design & graphisme" : "Design & graphics",
    fast: language === "ar" ? "فتح سريع للبرامج" : language === "fr" ? "Ouverture rapide" : "Fast app opening",
    large: language === "ar" ? "شاشة كبيرة مريحة" : language === "fr" ? "Grand ecran confortable" : "Large comfortable screen",
    budget: language === "ar" ? "اختيار اقتصادي" : language === "fr" ? "Choix economique" : "Budget choice",
  };

  const result: string[] = [];
  if (cpu) result.push(basicCpu ? labels.study : labels.daily);
  if (doubleGraphics || hasDedicatedGpu(specs.gpu)) result.push(labels.graphics);
  if (hasSsd) result.push(labels.fast);
  if (screenValue >= 17) result.push(labels.large);
  if (basicCpu && !hasSsd && result.length < 2) result.push(labels.budget);
  return result;
}

export function ProductCard({ product, language, showConditionNotes = true }: {
  product: Product;
  language: Locale;
  showConditionNotes?: boolean;
}) {
  const { isWishlisted, toggleWishlist } = useApp();
  const [unavailableImages, setUnavailableImages] = useState<Set<string>>(() => new Set());
  const coverImage = product.images.find((image) => image && !unavailableImages.has(image));
  const price = productPrice(product);
  const brandName = typeof product.brand === "string" ? product.brand : product.brand.name;
  const previousPrice = previousProductPrice(product, price);
  const hasDiscount = previousPrice !== null;
  const discountPercent = hasDiscount ? Math.round(((product.basePrice - price) / product.basePrice) * 100) : 0;
  const wishlisted = isWishlisted(product._id);
  const soldOut = product.stock <= 0 || !!product.isSoldOut;
  const lowStock = !soldOut && product.stock > 0 && product.stock <= 5;
  const isFeatured = product.isFeatured && !soldOut;

  const laptopSpecs = extractLaptopSpecs(product);
  const modelTitle = compactModelName(product, brandName, laptopSpecs, language);
  const displayCpu = cardCpuName(laptopSpecs?.cpu);
  const doubleGraphics = hasDoubleGraphics(product, laptopSpecs);
  const useCases = laptopUseCases(laptopSpecs, doubleGraphics, language);
  const gpuName = compactGpuName(laptopSpecs?.gpu);
  const battery = batteryCondition(product, language);
  const warnings = showConditionNotes ? productWarnings(product, language).filter((note) => note !== battery) : [];
  const usage = productUsage(product, language);
  const batteryLabel = weakBattery(battery ?? "")
    ? (language === "ar" ? "بطارية ضعيفة" : language === "fr" ? "Batterie faible" : "Weak battery")
    : (language === "ar" ? "البطارية" : language === "fr" ? "Batterie" : "Battery");
  const recommendations = [...new Set(usage.length ? usage : useCases)];
  const lastItem = language === "ar" ? "آخر قطعة" : language === "fr" ? "Dernière pièce" : "Last one";

  return (
    <article className={`product-card group relative flex h-full min-w-0 flex-col overflow-hidden rounded-[1.25rem] border bg-white transition duration-200 ${
      soldOut
        ? "border-slate-200 opacity-90"
        : isFeatured
          ? "border-orange-300 shadow-[0_8px_24px_rgba(249,115,22,0.14)]"
          : "border-slate-200 shadow-[0_4px_16px_rgba(15,23,42,0.06)] hover:-translate-y-0.5 hover:border-orange-300 hover:shadow-[0_12px_26px_rgba(249,115,22,0.14)]"
    }`}>
      <Link
        to={`/products/${product.slug}`}
        onClick={(event) => { if (soldOut) event.preventDefault(); }}
        aria-disabled={soldOut}
        className="flex h-full flex-1 flex-col"
      >
        {/* Product image */}
        <div className={`relative aspect-[1.15/1] overflow-hidden bg-gradient-to-br p-2 sm:p-2.5 ${
          soldOut
            ? "from-slate-100 via-slate-50 to-slate-100"
            : isFeatured
              ? "from-orange-50 via-white to-amber-50"
              : "from-slate-50 via-white to-orange-50/40"
        }`}>
          {coverImage ? <img
            key={coverImage}
            src={coverImage}
            alt={getLocalizedText(product.name, language)}
            loading="lazy"
            decoding="async"
            onError={() => setUnavailableImages((current) => new Set([...current, coverImage]))}
            className={`h-full w-full object-contain transition duration-300 group-hover:scale-[1.03] ${
              soldOut ? "opacity-40 grayscale" : ""
            }`}
          /> : <div className="grid h-full place-items-center text-slate-400"><ImageOff aria-hidden="true" /></div>}

          {soldOut ? (
            <div className="absolute inset-0 z-10 grid place-items-center bg-slate-950/10">
              <span className="rounded-lg bg-slate-950/90 px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.16em] text-white">
                {translate(language, "productSoldOut")}
              </span>
            </div>
          ) : null}

          <div dir="ltr" className="pointer-events-none absolute right-2 top-2 z-20 flex justify-end">
            {!soldOut && (hasDiscount ? (
              <span className="inline-flex items-center rounded-lg bg-orange-500 px-2 py-1 text-[10px] font-black text-white shadow-sm">
                -{discountPercent}%
              </span>
            ) : isFeatured ? (
              <span className="inline-flex items-center gap-1 rounded-lg bg-amber-400 px-2 py-1 text-[10px] font-black text-slate-950">
                <Star className="h-3 w-3 fill-current" />
                {language === "ar" ? "\u0645\u0645\u064a\u0632" : language === "fr" ? "Sélection" : "Featured"}
              </span>
            ) : null)}

          </div>

        </div>

        {/* Compact product information */}
        <div className="flex flex-1 flex-col p-2 sm:p-3">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="truncate text-[9px] font-black uppercase tracking-[0.16em] text-slate-400">{brandName}</span>
            {product.condition === "USED" ? <span className="rounded bg-slate-100 px-1 text-[10px] text-slate-600">{language === "ar" ? "مستعمل" : language === "fr" ? "Occasion" : "Used"}</span> : null}
            {isFeatured && hasDiscount ? <Star className="size-3 shrink-0 fill-orange-500 text-orange-500" aria-label={language === "ar" ? "مميز" : language === "fr" ? "Sélection" : "Featured"} /> : null}
            {product.isEuropean ? (
              <span className="shrink-0 rounded-md bg-blue-50 px-1.5 py-0.5 text-[9px] font-black text-blue-700">EU</span>
            ) : null}
          </div>

          <h3 dir="auto" className="mt-0.5 line-clamp-2 text-start text-[13px] font-semibold leading-snug break-words text-slate-950 sm:text-sm" title={modelTitle}>
            {modelTitle}
          </h3>

          {displayCpu || gpuName ? (
            <div className="mt-1.5 flex min-w-0 items-center gap-1.5 rounded-lg bg-slate-50 px-1.5 py-1 ring-1 ring-slate-100">
              {cpuLogo(displayCpu) ? (
                <span className="grid h-6 w-6 shrink-0 place-items-center overflow-hidden rounded-md bg-white p-0.5">
                  <img src={cpuLogo(displayCpu) ?? ""} alt={displayCpu} loading="lazy" className="h-full w-full object-contain" />
                </span>
              ) : null}
              <div className="min-w-0">
                {displayCpu ? <div dir="auto" className="text-start [overflow-wrap:anywhere] text-[11px] font-bold leading-4 text-slate-800">{displayCpu}</div> : null}
                {gpuName ? <div dir="auto" className="text-start [overflow-wrap:anywhere] text-[10px] font-semibold leading-3 text-slate-600">{gpuName}</div> : null}
              </div>
            </div>
          ) : null}

          {laptopSpecs ? (
            <div className="mt-2 flex flex-wrap gap-1">
              {laptopSpecs.ram ? <span dir="ltr" className="spec-chip bg-sky-50 text-sky-700">{laptopSpecs.ram}</span> : null}
              {laptopSpecs.storage ? <span dir="ltr" className="spec-chip bg-orange-50 text-orange-700">{laptopSpecs.storage}</span> : null}
              {laptopSpecs.screen ? (
                <span dir="ltr" className="spec-chip inline-flex items-center gap-0.5 bg-slate-100 text-slate-700">
                  <Monitor className="h-2.5 w-2.5" />{laptopSpecs.screen}
                </span>
              ) : null}
              {doubleGraphics ? (
                <span className="spec-chip bg-violet-50 text-violet-700">
                  {language === "ar" ? "\u0628\u0637\u0627\u0642\u062a\u0627 \u0631\u0633\u0648\u0645\u0627\u062a" : language === "fr" ? "Double graphique" : "Dual graphics"}
                </span>
              ) : null}
            </div>
          ) : null}

          {battery ? (
            <div className={`mt-1.5 flex items-start gap-1 text-[11px] leading-snug ${weakBattery(battery) ? "font-semibold text-rose-700" : "text-slate-700"}`}>
              <BatteryCharging aria-hidden="true" className="mt-0.5 size-3 shrink-0" />
              <span className="[overflow-wrap:anywhere]">{batteryLabel} · <bdi>{battery}</bdi></span>
            </div>
          ) : null}
          {warnings.length ? (
            <ul className="mt-1.5 space-y-0.5 text-[11px] leading-snug font-medium text-amber-900">
              {warnings.map((note) => (
                <li key={note} className="flex items-start gap-1">
                  <AlertTriangle aria-hidden="true" className="mt-0.5 size-3 shrink-0 text-amber-700" />
                  <span dir="auto" className="[overflow-wrap:anywhere]">{note}</span>
                </li>
              ))}
            </ul>
          ) : null}
          {recommendations.length ? (
            <p className="mt-1.5 text-[11px] leading-snug text-slate-600 [overflow-wrap:anywhere]">
              {recommendations.map((use, index) => <span key={use}>{index > 0 ? " · " : ""}<bdi>{use}</bdi></span>)}
            </p>
          ) : null}

          <div className="mt-1.5 flex min-h-5 items-center justify-between gap-2 text-[10px] font-bold">
            <span className={`inline-flex min-w-0 items-center gap-1 ${
              soldOut ? "text-slate-400" : product.stock <= 2 ? "text-rose-600" : lowStock ? "text-orange-600" : "text-emerald-700"
            }`}>
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              {soldOut
                ? translate(language, "productSoldOut")
                : product.stock === 1
                  ? lastItem
                  : product.stock <= 5
                    ? language === "ar" ? `\u0645\u062a\u0628\u0642\u064a ${product.stock}` : language === "fr" ? `${product.stock} restantes` : `${product.stock} left`
                    : translate(language, "productInStock")}
            </span>
          </div>

          {!soldOut ? (
            <div className="mt-1 flex items-center gap-1 text-[10px] font-semibold text-emerald-700">
              <Banknote className="h-3.5 w-3.5 shrink-0" />
              <span>{language === "ar" ? "\u0627\u0644\u062f\u0641\u0639 \u0639\u0646\u062f \u0627\u0644\u0627\u0633\u062a\u0644\u0627\u0645" : language === "fr" ? "Paiement à la livraison" : "Cash on delivery"}</span>
            </div>
          ) : null}

          <div dir="ltr" className="mt-auto pt-1.5">
            <div className="flex items-baseline">
              <span className={`text-[1.35rem] font-black leading-none tracking-tight sm:text-2xl ${
                soldOut ? "text-slate-400" : "text-slate-950"
              }`}>{formatCurrency(price, language)}</span>
            </div>
            <div className="min-h-4 text-[11px] font-semibold leading-4 text-slate-500">
              {previousPrice !== null ? <del>{formatCurrency(previousPrice, language)}</del> : null}
            </div>
          </div>

          <div className={`mt-2 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl px-1.5 py-2 text-center text-xs font-bold transition active:scale-[0.98] ${
            soldOut
              ? "bg-slate-100 text-slate-400"
              : "purchase-button"
          }`}>
            {!soldOut ? <ShoppingCart className="h-4 w-4" /> : null}
            {soldOut ? translate(language, "productSoldOut") : translate(language, "productBuyNow")}
          </div>
        </div>
      </Link>
      <button
        type="button"
        onClick={() => toggleWishlist(product._id)}
        aria-label={translate(language, wishlisted ? "wishlistRemove" : "wishlistAdd")}
        aria-pressed={wishlisted}
        className={"absolute left-2 top-2 z-20 grid size-8 place-items-center rounded-lg border shadow-sm transition-colors " +
          (wishlisted ? "border-rose-500 bg-rose-500 text-white" : "border-slate-100 bg-white/95 text-slate-600 hover:text-rose-600")}
      >
        <Heart className={wishlisted ? "size-4 fill-current" : "size-4"} aria-hidden="true" />
      </button>
    </article>
  );
}
