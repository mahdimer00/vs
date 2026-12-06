import { ArrowDown, Banknote, BatteryCharging, Heart, Monitor, ShieldCheck, ShoppingCart, Star } from "lucide-react";
import { Link } from "react-router-dom";
import { useApp } from "@/hooks/useApp";
import type { Locale, Product } from "@/types";
import { formatCurrency, getLocalizedText } from "@/utils/format";
import { translate } from "@/utils/i18n";

function extractLaptopSpecs(product: Product): { cpu?: string; ram?: string; storage?: string; screen?: string; gpu?: string; batteryBad?: boolean; batteryMentioned?: boolean; batteryGood?: boolean } | null {
  const nameText = `${product.name.ar || ""} ${product.name.fr || ""} ${product.name.en || ""}`;
  const specs = (product.specifications as Record<string, string> | undefined) ?? {};

  // Pull screen from specs if present (handles 'ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â§ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¾ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â´ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â§ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â´ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â©', 'Screen', 'Ecran', etc.)
  const specScreenEntry = Object.entries(specs).find(([k]) => /ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â´ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â§ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â´ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â©|screen|ecran|inch|ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â¨ÃƒÆ’Ã¢â€žÂ¢Ãƒâ€¹Ã¢â‚¬Â ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚ÂµÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â©/i.test(k));
  const specScreenText = specScreenEntry ? specScreenEntry[1] : "";

  // Pull CPU from specs if present
  const specCpuEntry = Object.entries(specs).find(([k]) => /ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â¹ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â§ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¾ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â¬|cpu|processor/i.test(k));
  const specCpuText = specCpuEntry ? specCpuEntry[1] : "";

  // Pull RAM from specs
  const specRamEntry = Object.entries(specs).find(([k]) => /ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â±ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â§ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦|ram|mÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©moire|memory/i.test(k));
  const specRamText = specRamEntry ? specRamEntry[1] : "";

  // Pull storage from specs
  const specStorageEntry = Object.entries(specs).find(([k]) => /ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚ÂªÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â®ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â²ÃƒÆ’Ã¢â€žÂ¢Ãƒâ€¦Ã‚Â ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â |ssd|hdd|storage|disque/i.test(k));
  const specStorageText = specStorageEntry ? specStorageEntry[1] : "";
  const specGpuEntry = Object.entries(specs).find(([k]) => /ÃƒÆ’Ã¢â€žÂ¢Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â±ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Âª|gpu|graphics|graphique|vga/i.test(k));
  const specGpuText = specGpuEntry ? specGpuEntry[1] : "";

  // Full search text: name + all spec values
  const specValues = Object.values(specs).join(" ");
  const fullText = `${nameText} ${product.adminNote ?? ""} ${specValues}`;

  // ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ CPU extraction ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬
  let cpu: string | undefined;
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
  if (cpuMatch) {
    cpu = cpuMatch[0].replace(/\s+/g, " ").trim();
    const genMatch = cpuSourceText.match(/(\d+)(?:e?m?e|th|ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¨me|st|nd|rd)\s*(?:gÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©n?|gen)?/i);
    if (genMatch) cpu += ` ${genMatch[1]}ÃƒÆ’Ã‚Â¡Ãƒâ€šÃ‚ÂµÃƒÂ¢Ã¢â€šÂ¬Ã‚Â°`;
  }

  // ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ RAM extraction ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬
  let ram: string | undefined;
  const ramSourceText = specRamText || fullText;
  const ramMatch = ramSourceText.match(/(\d+)\s*(?:GB|Go)\s*(?:RAM|DDR|LPDDR)/i)
    || ramSourceText.match(/RAM\s*[:\s]*(\d+)/i)
    || ramSourceText.match(/(\d+)\s*(?:GB|Go)/i)
    || nameText.match(/(\d+)\/\d+/);
  if (ramMatch) {
    const val = parseInt(ramMatch[1]);
    if (val >= 2 && val <= 128) ram = `${val} GB`;
  }

  // ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ Storage extraction ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬
  let storage: string | undefined;
  const storageSourceText = specStorageText || fullText;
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

  // ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ Screen extraction ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬
  let screen: string | undefined;
  const screenSourceText = specScreenText || nameText;
  const screenMatch = screenSourceText.match(/(\d+\.?\d*)\s*(?:["''"ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢]|inch|pouces|ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â¨ÃƒÆ’Ã¢â€žÂ¢Ãƒâ€¹Ã¢â‚¬Â ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚ÂµÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â©)/i)
    || screenSourceText.match(/(\d+\.?\d*)[""']/i);
  if (screenMatch) {
    const val = parseFloat(screenMatch[1]);
    if (val >= 10 && val <= 22) screen = `${val}"`;
  }

  let gpu: string | undefined;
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
  if (gpuMatch) {
    gpu = gpuMatch[0].replace(/\s+/g, " ").trim();
    if (/^GeForce/i.test(gpu)) gpu = `NVIDIA ${gpu}`;
    if (/^Radeon/i.test(gpu)) gpu = `AMD ${gpu}`;
  }

  // ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ Battery warning detection ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬
  const batEntry = Object.entries(specs).find(([k]) => /ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â¨ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â·ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â§ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â±ÃƒÆ’Ã¢â€žÂ¢Ãƒâ€¦Ã‚Â ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â©|battery|batery|batterie/i.test(k));
  const batteryText = `${batEntry?.[1] ?? ""} ${fullText}`;
  const batteryMentioned = /ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â¨ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â·ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â§ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â±ÃƒÆ’Ã¢â€žÂ¢Ãƒâ€¦Ã‚Â ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â©|battery|batery|batterie|battrire|batterire|baterie|batrie|\b\d{1,3}\s*%/i.test(batteryText);
  const weakBatteryPattern = /ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¾ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â§ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â´ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â©|ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¾ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â§ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â´|ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¾ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â´|ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â¶ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â¹ÃƒÆ’Ã¢â€žÂ¢Ãƒâ€¦Ã‚Â ÃƒÆ’Ã¢â€žÂ¢Ãƒâ€šÃ‚ÂÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â©|ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚ÂªÃƒÆ’Ã¢â€žÂ¢Ãƒâ€¹Ã¢â‚¬Â ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â³ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â·ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â©|ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦ÃƒÆ’Ã¢â€žÂ¢Ãƒâ€¦Ã‚Â ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚ÂªÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â©|mort|moyen|medium|faible|dead|lache|l[aÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢]che|0%|ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â¨ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â¯ÃƒÆ’Ã¢â€žÂ¢Ãƒâ€¹Ã¢â‚¬Â ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â |sans|bat(?:t)?er(?:y|ie|i|ire)?\s*(?:lache|l[aÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢]che|faible|weak|dead|moyen(?:ne)?|medium)/i;
  const batteryBad = batEntry
    ? weakBatteryPattern.test(batEntry[1])
    : /ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â¨ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â¯ÃƒÆ’Ã¢â€žÂ¢Ãƒâ€¹Ã¢â‚¬Â ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â  ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â¨ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â·ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â§ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â±ÃƒÆ’Ã¢â€žÂ¢Ãƒâ€¦Ã‚Â ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â©|battery lache|batery lache|battrire lache|batterie lache|battery morte|sans batterie|faible batterie/i.test(fullText);
  const batteryGood = !batteryBad && (!batteryMentioned || /bonne|good|excellent|ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â€žÂ¢Ãƒâ€¦Ã‚Â ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â¯|ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚ÂªÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â§ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â²|\b(?:7[5-9]|[89]\d|100)\s*%/i.test(batteryText));

  if (!cpu && !ram && !storage && !screen && !gpu && !batteryBad && !batteryGood) return null;
  return { cpu, ram, storage, screen, gpu, batteryBad, batteryMentioned, batteryGood };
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
  return "/cpu-intel.png";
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
    .replace(/\s+\d+(?:st|nd|rd|th|e|eme|ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¨me|ÃƒÆ’Ã‚Â¡Ãƒâ€šÃ‚ÂµÃƒÂ¢Ã¢â€šÂ¬Ã‚Â°|ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚ÂµÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â°).*$/i, "")
    .trim();
}

function cpuPerformanceHint(cpu?: string, language: Locale = "ar"): string | null {
  const value = fullCpuName(cpu)?.toLowerCase() ?? "";
  if (!value) return null;

  if (/i7-(11|10)|i5-11|ryzen\s*5\s*(4|5|7)/i.test(value)) {
    return language === "ar" ? "ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â£ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â¯ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â§ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â¡ ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â€žÂ¢Ãƒâ€¹Ã¢â‚¬Â ÃƒÆ’Ã¢â€žÂ¢Ãƒâ€¦Ã‚Â  ÃƒÆ’Ã¢â€žÂ¢Ãƒâ€¹Ã¢â‚¬Â ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â³ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â±ÃƒÆ’Ã¢â€žÂ¢Ãƒâ€¦Ã‚Â ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â¹" : language === "fr" ? "Performances rapides" : "Fast performance";
  }
  if (/i5-(10|8|7|6)|i7-[2345]|ryzen\s*5\s*3500/i.test(value)) {
    return language === "ar" ? "ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â£ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â¯ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â§ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â¡ ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â±ÃƒÆ’Ã¢â€žÂ¢Ãƒâ€¦Ã‚Â ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â¨ ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â  i7 ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â¯ÃƒÆ’Ã¢â€žÂ¢Ãƒâ€¦Ã‚Â ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦" : language === "fr" ? "Proche d'un ancien i7" : "Close to an older i7";
  }
  if (/i5-[2345]|i3-[345]\d{3}m|i3-[345]\d{3}u/i.test(value)) {
    return language === "ar" ? "ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â£ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â¯ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â§ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â¡ ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â±ÃƒÆ’Ã¢â€žÂ¢Ãƒâ€¦Ã‚Â ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â¨ ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â  i5 ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â¯ÃƒÆ’Ã¢â€žÂ¢Ãƒâ€¦Ã‚Â ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦" : language === "fr" ? "Proche d'un ancien i5" : "Close to an older i5";
  }
  if (/i3|a9|a10|a6|athlon/i.test(value)) {
    return language === "ar" ? "ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â£ÃƒÆ’Ã¢â€žÂ¢Ãƒâ€šÃ‚ÂÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â¶ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¾ ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â  Pentium ÃƒÆ’Ã¢â€žÂ¢Ãƒâ€¹Ã¢â‚¬Â  Celeron" : language === "fr" ? "Mieux que Pentium/Celeron" : "Better than Pentium/Celeron";
  }
  if (/pentium/i.test(value)) {
    return language === "ar" ? "ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â£ÃƒÆ’Ã¢â€žÂ¢Ãƒâ€šÃ‚ÂÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â¶ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¾ ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â  Celeron" : language === "fr" ? "Mieux que Celeron" : "Better than Celeron";
  }
  if (/celeron|e1|dual-core/i.test(value)) {
    return language === "ar" ? "ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¾ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¾ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â¯ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â±ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â§ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â³ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â© ÃƒÆ’Ã¢â€žÂ¢Ãƒâ€¹Ã¢â‚¬Â ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â§ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¾ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚ÂªÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚ÂµÃƒÆ’Ã¢â€žÂ¢Ãƒâ€šÃ‚ÂÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â­" : language === "fr" ? "Pour ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©tudes et navigation" : "For study and browsing";
  }
  return null;
}

function compactModelName(product: Product, brandName: string, specs: ReturnType<typeof extractLaptopSpecs>, language: Locale): string {
  const names = [product.name.en, product.name.fr, product.name.ar, getLocalizedText(product.name, language)].filter(Boolean);
  const rawName = names.find((name) => /[A-Za-z0-9]/.test(name)) || names[0] || brandName;
  const normalized = rawName
    .replace(/\s+/g, " ")
    .replace(/[|]+/g, " ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã…â€œ ")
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
    if (match?.[0]) return match[0].replace(/\s+[-ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã…â€œ]\s*$/g, "").trim();
  }

  const firstSegment = normalized.split(/\s+[ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã…â€œ-]\s+|\s+\|\s+/)[0]?.trim();
  if (firstSegment && firstSegment.length > 4 && firstSegment.toLowerCase() !== brandName.toLowerCase()) {
    return firstSegment.length > 34 ? `${firstSegment.slice(0, 31).trim()}...` : firstSegment;
  }

  const cpu = specs?.cpu ? ` ${specs.cpu}` : "";
  return `${brandName}${cpu}`.trim();
}

function explicitCpuHint(product: Product): string | null {
  const specs = (product.specifications as Record<string, string> | undefined) ?? {};
  const entry = Object.entries(specs).find(([key]) => /ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦ÃƒÆ’Ã¢â€žÂ¢Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â§ÃƒÆ’Ã¢â€žÂ¢Ãƒâ€šÃ‚ÂÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â¦|ÃƒÆ’Ã¢â€žÂ¢Ãƒâ€¦Ã‚Â ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â¹ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â§ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â¯ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¾|ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â£ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â¯ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â§ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â¡|equivalent|performance/i.test(key));
  return entry?.[1]?.trim() || null;
}

function hasDedicatedGpu(gpu?: string): boolean {
  if (!gpu) return false;
  return /nvidia|geforce|radeon|ati/i.test(gpu) && !/intel|ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â­ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â³ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â¨ ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â§ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¾ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â¹ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â§ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¾ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â¬/i.test(gpu);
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
    .replace(/AMD\s+Radeon\s+Graphics.*/i, "AMD Radeon")
    .replace(/\s+/g, " ")
    .trim();
}

function laptopUseCases(specs: ReturnType<typeof extractLaptopSpecs>, doubleGraphics: boolean, language: Locale): string[] {
  if (!specs) return [];
  const cpu = fullCpuName(specs.cpu)?.toLowerCase() ?? "";
  const hasSsd = /ssd|nvme/i.test(specs.storage ?? "");
  const screenValue = parseFloat(specs.screen ?? "0") || 0;
  const strongCpu = /i[57]-|ryzen\s*5|i3-8|i3-10|i3-11/i.test(cpu);
  const basicCpu = /celeron|pentium|e1|dual-core/i.test(cpu);
  const labels = {
    study: language === "ar" ? "ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â¯ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â±ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â§ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â³ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â© ÃƒÆ’Ã¢â€žÂ¢Ãƒâ€¹Ã¢â‚¬Â ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚ÂªÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚ÂµÃƒÆ’Ã¢â€žÂ¢Ãƒâ€šÃ‚ÂÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â­" : language === "fr" ? "Etudes & navigation" : "Study & browsing",
    daily: language === "ar" ? "ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â¹ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¾ ÃƒÆ’Ã¢â€žÂ¢Ãƒâ€¹Ã¢â‚¬Â ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â¨ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â±ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â§ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â¬ ÃƒÆ’Ã¢â€žÂ¢Ãƒâ€¦Ã‚Â ÃƒÆ’Ã¢â€žÂ¢Ãƒâ€¹Ã¢â‚¬Â ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦ÃƒÆ’Ã¢â€žÂ¢Ãƒâ€¦Ã‚Â ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â©" : language === "fr" ? "Travail quotidien" : "Daily work",
    graphics: language === "ar" ? "ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚ÂªÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚ÂµÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦ÃƒÆ’Ã¢â€žÂ¢Ãƒâ€¦Ã‚Â ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦ ÃƒÆ’Ã¢â€žÂ¢Ãƒâ€¹Ã¢â‚¬Â ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â¨ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â±ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â§ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â¬ ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â±ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â³ÃƒÆ’Ã¢â€žÂ¢Ãƒâ€¹Ã¢â‚¬Â ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦ÃƒÆ’Ã¢â€žÂ¢Ãƒâ€¦Ã‚Â ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â©" : language === "fr" ? "Design & graphisme" : "Design & graphics",
    fast: language === "ar" ? "ÃƒÆ’Ã¢â€žÂ¢Ãƒâ€šÃ‚ÂÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚ÂªÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â­ ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â³ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â±ÃƒÆ’Ã¢â€žÂ¢Ãƒâ€¦Ã‚Â ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â¹ ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¾ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¾ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â¨ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â±ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â§ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â¬" : language === "fr" ? "Ouverture rapide" : "Fast app opening",
    large: language === "ar" ? "ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â´ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â§ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â´ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â© ÃƒÆ’Ã¢â€žÂ¢Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â¨ÃƒÆ’Ã¢â€žÂ¢Ãƒâ€¦Ã‚Â ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â±ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â© ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â±ÃƒÆ’Ã¢â€žÂ¢Ãƒâ€¦Ã‚Â ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â­ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â©" : language === "fr" ? "Grand ecran confortable" : "Large comfortable screen",
    budget: language === "ar" ? "ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â§ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â®ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚ÂªÃƒÆ’Ã¢â€žÂ¢Ãƒâ€¦Ã‚Â ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â§ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â± ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â§ÃƒÆ’Ã¢â€žÂ¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚ÂªÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚ÂµÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â§ÃƒÆ’Ã‹Å“Ãƒâ€šÃ‚Â¯ÃƒÆ’Ã¢â€žÂ¢Ãƒâ€¦Ã‚Â " : language === "fr" ? "Choix economique" : "Budget choice",
  };

  const result: string[] = [];
  result.push(strongCpu || !basicCpu ? labels.daily : labels.study);
  if (doubleGraphics || hasDedicatedGpu(specs.gpu)) result.push(labels.graphics);
  if (hasSsd) result.push(labels.fast);
  if (screenValue >= 17) result.push(labels.large);
  if (basicCpu && !hasSsd && result.length < 2) result.push(labels.budget);
  return result.slice(0, 3);
}

export function ProductCard({ product, language }: { product: Product; language: Locale }) {
  const { isWishlisted, toggleWishlist } = useApp();
  const price = product.discountPrice ?? product.basePrice;
  const brandName = typeof product.brand === "string" ? product.brand : product.brand.name;
  const hasDiscount = typeof product.discountPrice === "number" && product.discountPrice < product.basePrice;
  const discountPercent = hasDiscount ? Math.round(((product.basePrice - price) / product.basePrice) * 100) : 0;
  const savings = hasDiscount ? Math.max(0, product.basePrice - price) : 0;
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

  return (
    <article className={`product-card group flex h-full min-w-0 flex-col overflow-hidden rounded-[1.25rem] border bg-white transition duration-200 ${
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
          <img
            src={product.images[0]}
            alt={getLocalizedText(product.name, language)}
            loading="lazy"
            className={`h-full w-full object-contain transition duration-300 group-hover:scale-[1.03] ${
              soldOut ? "opacity-40 grayscale" : ""
            }`}
          />

          {soldOut ? (
            <div className="absolute inset-0 z-10 grid place-items-center bg-slate-950/10">
              <span className="rounded-lg bg-slate-950/90 px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.16em] text-white">
                {translate(language, "productSoldOut")}
              </span>
            </div>
          ) : null}

          <div className="absolute inset-x-2 top-2 z-20 flex items-start justify-between gap-2">
            {!soldOut && (hasDiscount ? (
              <span className="inline-flex items-center rounded-lg bg-orange-500 px-2 py-1 text-[10px] font-black text-white shadow-sm">
                -{discountPercent}%
              </span>
            ) : lowStock ? (
              <span className="inline-flex items-center rounded-lg bg-rose-600 px-2 py-1 text-[10px] font-black text-white shadow-sm">
                {product.stock === 1
                  ? (language === "ar" ? "ÃƒËœÃ‚Â¢ÃƒËœÃ‚Â®ÃƒËœÃ‚Â± Ãƒâ„¢Ã¢â‚¬Å¡ÃƒËœÃ‚Â·ÃƒËœÃ‚Â¹ÃƒËœÃ‚Â©" : language === "fr" ? "DerniÃƒÆ’Ã‚Â¨re piÃƒÆ’Ã‚Â¨ce" : "Last one")
                  : language === "ar" ? `ÃƒËœÃ‚ÂªÃƒËœÃ‚Â¨Ãƒâ„¢Ã¢â‚¬Å¡Ãƒâ„¢Ã¢â‚¬Â° ${product.stock}` : language === "fr" ? `${product.stock} restantes` : `${product.stock} left`}
              </span>
            ) : isFeatured ? (
              <span className="inline-flex items-center gap-1 rounded-lg bg-amber-400 px-2 py-1 text-[10px] font-black text-slate-950">
                <Star className="h-3 w-3 fill-current" />
                {language === "ar" ? "Ãƒâ„¢Ã¢â‚¬Â¦Ãƒâ„¢Ã¢â‚¬Â¦Ãƒâ„¢Ã…Â ÃƒËœÃ‚Â²" : language === "fr" ? "SÃƒÆ’Ã‚Â©lection" : "Featured"}
              </span>
            ) : <span aria-hidden="true" />)}

            <button
              type="button"
              onClick={(event) => { event.preventDefault(); event.stopPropagation(); toggleWishlist(product._id); }}
              aria-label={translate(language, wishlisted ? "wishlistRemove" : "wishlistAdd")}
              className={`ms-auto grid h-8 w-8 place-items-center rounded-lg border shadow-sm backdrop-blur transition ${
                wishlisted
                  ? "border-rose-500 bg-rose-500 text-white"
                  : "border-white/80 bg-white/90 text-slate-500 hover:border-rose-200 hover:bg-white hover:text-rose-500"
              }`}
            >
              <Heart className={`h-4 w-4 ${wishlisted ? "fill-current" : ""}`} />
            </button>
          </div>

          {product.condition === "USED" && !soldOut ? (
            <span className="absolute bottom-2 start-2 z-10 rounded-md bg-slate-950/85 px-2 py-1 text-[9px] font-black text-white">
              {translate(language, "productConditionUsed")}
            </span>
          ) : null}
        </div>

        {/* Compact product information */}
        <div className="flex flex-1 flex-col p-2.5 sm:p-3">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="truncate text-[9px] font-black uppercase tracking-[0.16em] text-slate-400">{brandName}</span>
            {product.isEuropean ? (
              <span className="shrink-0 rounded-md bg-blue-50 px-1.5 py-0.5 text-[9px] font-black text-blue-700">EU</span>
            ) : null}
          </div>

          <h3 className="mt-1 line-clamp-2 min-h-[2.5rem] text-[13px] font-extrabold leading-5 text-slate-950 sm:text-sm">
            {modelTitle}
          </h3>

          {displayCpu ? (
            <div className="mt-2 flex min-w-0 items-center gap-1.5 rounded-lg bg-slate-50 px-2 py-1.5 ring-1 ring-slate-100">
              {cpuLogo(displayCpu) ? (
                <span className="grid h-6 w-6 shrink-0 place-items-center overflow-hidden rounded-md bg-white p-0.5">
                  <img src={cpuLogo(displayCpu) ?? ""} alt={displayCpu} loading="lazy" className="h-full w-full object-contain" />
                </span>
              ) : null}
              <div className="min-w-0">
                <div dir="ltr" className="truncate text-[11px] font-extrabold leading-4 text-slate-800">{displayCpu}</div>
                {gpuName ? <div dir="ltr" className="truncate text-[9px] font-semibold leading-3 text-slate-500">{gpuName}</div> : null}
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
              {laptopSpecs.batteryMentioned ? (
                <span className={`spec-chip inline-flex items-center gap-0.5 ${
                  laptopSpecs.batteryBad ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"
                }`}>
                  <BatteryCharging className="h-2.5 w-2.5" />
                  {laptopSpecs.batteryBad
                    ? (language === "ar" ? "ÃƒËœÃ‚Â¨ÃƒËœÃ‚Â·ÃƒËœÃ‚Â§ÃƒËœÃ‚Â±Ãƒâ„¢Ã…Â ÃƒËœÃ‚Â© ÃƒËœÃ‚Â¶ÃƒËœÃ‚Â¹Ãƒâ„¢Ã…Â Ãƒâ„¢Ã‚ÂÃƒËœÃ‚Â©" : language === "fr" ? "Batterie faible" : "Weak battery")
                    : (language === "ar" ? "ÃƒËœÃ‚Â¨ÃƒËœÃ‚Â·ÃƒËœÃ‚Â§ÃƒËœÃ‚Â±Ãƒâ„¢Ã…Â ÃƒËœÃ‚Â© ÃƒËœÃ‚Â¬Ãƒâ„¢Ã…Â ÃƒËœÃ‚Â¯ÃƒËœÃ‚Â©" : language === "fr" ? "Bonne batterie" : "Good battery")}
                </span>
              ) : null}
              {doubleGraphics ? (
                <span className="spec-chip bg-violet-50 text-violet-700">
                  {language === "ar" ? "ÃƒËœÃ‚Â¨ÃƒËœÃ‚Â·ÃƒËœÃ‚Â§Ãƒâ„¢Ã¢â‚¬Å¡ÃƒËœÃ‚ÂªÃƒËœÃ‚Â§ ÃƒËœÃ‚Â±ÃƒËœÃ‚Â³Ãƒâ„¢Ã‹â€ Ãƒâ„¢Ã¢â‚¬Â¦ÃƒËœÃ‚Â§ÃƒËœÃ‚Âª" : language === "fr" ? "Double graphique" : "Dual graphics"}
                </span>
              ) : null}
            </div>
          ) : null}

          {useCases.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-1">
              {useCases.map((useCase) => (
                <span key={useCase} className="rounded-md bg-slate-50 px-1.5 py-1 text-[9px] font-bold leading-3 text-slate-500 ring-1 ring-slate-100">
                  {useCase}
                </span>
              ))}
            </div>
          ) : null}

          <div className="mt-2 flex min-h-5 items-center justify-between gap-2 text-[10px] font-bold">
            <span className={`inline-flex min-w-0 items-center gap-1 truncate ${
              soldOut ? "text-slate-400" : product.stock <= 2 ? "text-rose-600" : lowStock ? "text-orange-600" : "text-emerald-700"
            }`}>
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              {soldOut
                ? translate(language, "productSoldOut")
                : product.stock === 1
                  ? (language === "ar" ? "ÃƒËœÃ‚Â¢ÃƒËœÃ‚Â®ÃƒËœÃ‚Â± Ãƒâ„¢Ã¢â‚¬Å¡ÃƒËœÃ‚Â·ÃƒËœÃ‚Â¹ÃƒËœÃ‚Â©" : language === "fr" ? "DerniÃƒÆ’Ã‚Â¨re piÃƒÆ’Ã‚Â¨ce" : "Last one")
                  : product.stock <= 5
                    ? language === "ar" ? `Ãƒâ„¢Ã¢â‚¬Â¦ÃƒËœÃ‚ÂªÃƒËœÃ‚Â¨Ãƒâ„¢Ã¢â‚¬Å¡Ãƒâ„¢Ã…Â  ${product.stock}` : language === "fr" ? `${product.stock} restantes` : `${product.stock} left`
                    : translate(language, "productInStock")}
            </span>
            {!soldOut ? <span className="shrink-0 text-slate-400">{product.stock} {language === "ar" ? "Ãƒâ„¢Ã¢â‚¬Â¦ÃƒËœÃ‚ÂªÃƒËœÃ‚Â§ÃƒËœÃ‚Â­" : language === "fr" ? "dispo." : "available"}</span> : null}
          </div>

          {!soldOut ? (
            <div className="mt-1 flex items-center gap-1 text-[10px] font-semibold text-emerald-700">
              <Banknote className="h-3.5 w-3.5 shrink-0" />
              <span>{language === "ar" ? "ÃƒËœÃ‚Â§Ãƒâ„¢Ã¢â‚¬Å¾ÃƒËœÃ‚Â¯Ãƒâ„¢Ã‚ÂÃƒËœÃ‚Â¹ ÃƒËœÃ‚Â¹Ãƒâ„¢Ã¢â‚¬Â ÃƒËœÃ‚Â¯ ÃƒËœÃ‚Â§Ãƒâ„¢Ã¢â‚¬Å¾ÃƒËœÃ‚Â§ÃƒËœÃ‚Â³ÃƒËœÃ‚ÂªÃƒâ„¢Ã¢â‚¬Å¾ÃƒËœÃ‚Â§Ãƒâ„¢Ã¢â‚¬Â¦" : language === "fr" ? "Paiement ÃƒÆ’Ã‚Â  la livraison" : "Cash on delivery"}</span>
            </div>
          ) : null}

          <div className="mt-auto border-t border-slate-100 pt-2.5">
            <div className="flex items-center justify-between gap-2">
              {hasDiscount ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-black text-emerald-700">
                  <ArrowDown className="h-3 w-3" strokeWidth={3} />
                  {language === "ar" ? "ÃƒËœÃ‚Â³ÃƒËœÃ‚Â¹ÃƒËœÃ‚Â± ÃƒËœÃ‚Â£Ãƒâ„¢Ã¢â‚¬Å¡Ãƒâ„¢Ã¢â‚¬Å¾" : language === "fr" ? "Prix rÃƒÆ’Ã‚Â©duit" : "Lower price"}
                </span>
              ) : (
                <span className="text-[10px] font-bold text-slate-400">
                  {language === "ar" ? "ÃƒËœÃ‚Â³ÃƒËœÃ‚Â¹ÃƒËœÃ‚Â± ÃƒËœÃ‚Â§Ãƒâ„¢Ã¢â‚¬Å¾ÃƒËœÃ‚Â¨Ãƒâ„¢Ã…Â ÃƒËœÃ‚Â¹" : language === "fr" ? "Prix" : "Price"}
                </span>
              )}
              {hasDiscount ? <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-black text-emerald-700">-{discountPercent}%</span> : null}
            </div>
            <div dir="ltr" className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className={`text-[1.35rem] font-black leading-none tracking-tight sm:text-2xl ${
                soldOut ? "text-slate-400" : "text-slate-950"
              }`}>{formatCurrency(price, language)}</span>
              {hasDiscount ? <span className="text-[10px] font-bold text-slate-400 line-through">{formatCurrency(product.basePrice, language)}</span> : null}
            </div>
            {hasDiscount ? (
              <div className="mt-1 text-[10px] font-semibold text-emerald-700">
                {language === "ar" ? `ÃƒËœÃ‚ÂªÃƒâ„¢Ã‹â€ Ãƒâ„¢Ã‚ÂÃƒËœÃ‚Â± ${formatCurrency(savings, language)}` : language === "fr" ? `Vous ÃƒÆ’Ã‚Â©conomisez ${formatCurrency(savings, language)}` : `You save ${formatCurrency(savings, language)}`}
              </div>
            ) : null}
          </div>

          <div className={`mt-2 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold transition active:scale-[0.98] ${
            soldOut
              ? "bg-slate-100 text-slate-400"
              : "bg-orange-500 text-white shadow-sm group-hover:bg-orange-600 group-hover:shadow-md"
          }`}>
            {!soldOut ? <ShoppingCart className="h-4 w-4" /> : null}
            {soldOut ? translate(language, "productSoldOut") : translate(language, "productBuyNow")}
          </div>
        </div>
      </Link>
    </article>
  );
}
