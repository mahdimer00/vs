import { Banknote, BatteryCharging, CheckCircle2, ChevronDown, ChevronUp, Copy, Cpu, Gamepad2, HardDrive, Monitor, Pointer, RotateCcw, SlidersHorizontal, Tags, X } from "lucide-react";
import { useState } from "react";
import type { Locale } from "@/types";
import { formatCurrency } from "@/utils/format";
import { translate } from "@/utils/i18n";

export type SortOption = "default" | "value" | "newest" | "price_asc" | "price_desc" | "name";
export type DealFilter = "all" | "bestValue" | "powerDeal" | "budget" | "fast";

export interface ProductFilterState {
  search: string;
  category: string;
  brand: string;
  minPrice: number;
  maxPrice: number;
  condition: "all" | "NEW" | "USED";
  inStockOnly: boolean;
  onSaleOnly: boolean;
  sort: SortOption;
  cpu: string;
  ram: string;
  screen: string;
  storage: "all" | "HDD" | "SSD";
  battery: "all" | "good" | "weak";
  doubleGraphics: boolean;
  tactile: boolean;
  deal: DealFilter;
}

function activeFilterCount(state: ProductFilterState): number {
  let count = 0;
  if (state.search) count++;
  if (state.category !== "all") count++;
  if (state.brand !== "all") count++;
  if (state.maxPrice < 500000 || state.minPrice > 0) count++;
  if (state.condition !== "all") count++;
  if (state.inStockOnly) count++;
  if (state.onSaleOnly) count++;
  if (state.cpu !== "all") count++;
  if (state.ram !== "all") count++;
  if (state.screen !== "all") count++;
  if (state.storage !== "all") count++;
  if (state.battery !== "all") count++;
  if (state.doubleGraphics) count++;
  if (state.tactile) count++;
  if (state.deal !== "all") count++;
  return count;
}

export const DEFAULT_FILTERS: ProductFilterState = {
  search: "", category: "all", brand: "all",
  minPrice: 0, maxPrice: 500000,
  condition: "all", inStockOnly: false, onSaleOnly: false, sort: "default",
  cpu: "all", ram: "all", screen: "all", storage: "all", battery: "all", doubleGraphics: false, tactile: false, deal: "all",
};

type ChipOption = { value: string; label: string; count?: number };

export interface LaptopOptionCounts {
  price: Record<string, number>;
  battery: Record<string, number>;
  storage: Record<string, number>;
  screen: Record<string, number>;
  processor: Record<string, number>;
  brand: Record<string, number>;
  ram: Record<string, number>;
  graphics: Record<string, number>;
  touch: Record<string, number>;
  deal: Record<string, number>;
}

function ChipRow({ label, options, value, onChange }: {
  label: string; options: ChipOption[]; value: string; onChange: (v: string) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</div>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
              value === o.value
                ? "border-teal-500 bg-teal-600 text-white shadow-sm"
                : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50"
            }`}
          >
            <span>{o.label}</span>
            {typeof o.count === "number" && o.value !== "all" ? (
              <span className={`ms-1 rounded-full px-1.5 py-0.5 text-[10px] ${value === o.value ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"}`}>
                {o.count}
              </span>
            ) : null}
          </button>
        ))}
      </div>
    </div>
  );
}

const PRICE_PRESETS = [
  { label: "كل الأسعار", min: 0, max: 500000 },
  { label: "أقل من 3 ملاين", min: 0, max: 30000 },
  { label: "3 - 5 ملاين", min: 30000, max: 50000 },
  { label: "5 - 8 ملاين", min: 50000, max: 80000 },
  { label: "8 - 12 ملاين", min: 80000, max: 120000 },
  { label: "أكثر من 12 ملاين", min: 120000, max: 500000 },
];

export function ProductFilters({
  categories, brands, state, language, onChange, showLaptopFilters, laptopOptionCounts,
}: {
  categories: Array<{ value: string; label: string }>;
  brands: string[];
  state: ProductFilterState;
  language: Locale;
  onChange: (value: ProductFilterState) => void;
  showLaptopFilters?: boolean;
  laptopOptionCounts?: LaptopOptionCounts;
}) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [activePanel, setActivePanel] = useState<"price" | "battery" | "storage" | "screen" | "processor" | "brand" | "graphics" | "touch">("price");
  const active = activeFilterCount(state);
  const isAr = language === "ar";

  const copyCurrentLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  const SORT_OPTIONS: Array<{ value: SortOption; label: string }> = [
    { value: "default", label: showLaptopFilters ? (isAr ? "ترتيب المتجر" : language === "fr" ? "Ordre recommande" : "Recommended order") : (isAr ? "الأقدم أولاً" : language === "fr" ? "Plus ancien" : "Oldest first") },
    { value: "value", label: isAr ? "أفضل قيمة" : language === "fr" ? "Meilleur rapport" : "Best value" },
    { value: "newest", label: isAr ? "الأحدث" : language === "fr" ? "Plus récent" : "Newest" },
    { value: "price_asc", label: isAr ? "السعر: الأقل" : language === "fr" ? "Prix croissant" : "Price: Low→High" },
    { value: "price_desc", label: isAr ? "السعر: الأعلى" : language === "fr" ? "Prix décroissant" : "Price: High→Low" },
    { value: "name", label: isAr ? "الاسم" : language === "fr" ? "Nom" : "Name A→Z" },
  ];

  const CPU_OPTIONS: ChipOption[] = [
    { value: "all", label: isAr ? "كل المعالجات" : "All CPUs" },
    { value: "intel", label: "Intel" },
    { value: "amd", label: "AMD" },
    { value: "i3", label: "Core i3" },
    { value: "i5", label: "Core i5" },
    { value: "i7", label: "Core i7" },
    { value: "pentium", label: "Pentium" },
    { value: "celeron", label: "Celeron" },
    { value: "ryzen", label: "Ryzen" },
    { value: "ryzen3", label: "Ryzen 3" },
    { value: "ryzen5", label: "Ryzen 5" },
    { value: "ryzen7", label: "Ryzen 7" },
  ];

  const RAM_OPTIONS: ChipOption[] = [
    { value: "all", label: isAr ? "كل الذاكرة" : "All RAM" },
    { value: "4", label: "4 GB" },
    { value: "8", label: "8 GB" },
    { value: "16", label: "16 GB" },
    { value: "32", label: "32 GB" },
  ];

  const SCREEN_OPTIONS: ChipOption[] = [
    { value: "all", label: isAr ? "كل الأحجام" : "All sizes" },
    { value: "13", label: '13"' },
    { value: "14", label: '14"' },
    { value: "15", label: '15.6"' },
    { value: "17", label: '17"' },
  ];

  const BATTERY_OPTIONS: ChipOption[] = [
    { value: "all", label: isAr ? "كل البطاريات" : "All batteries" },
    { value: "good", label: isAr ? "بطارية جيدة" : "Good battery" },
    { value: "weak", label: isAr ? "بطارية ضعيفة بمواصفات اعلى وسعر اقل" : "Weak battery, better specs and lower price" },
  ];

  const STORAGE_OPTIONS: ChipOption[] = [
    { value: "all", label: isAr ? "كل التخزين" : "All storage" },
    { value: "HDD", label: "HDD" },
    { value: "SSD", label: "SSD" },
  ];

  const activePricePreset = PRICE_PRESETS.find(
    (p) => p.min === state.minPrice && p.max === state.maxPrice,
  ) ?? null;

  const priceKey = (preset: { min: number; max: number }) => `${preset.min}-${preset.max}`;
  const withCounts = (options: ChipOption[], group: keyof Omit<LaptopOptionCounts, "price">, selected: string) =>
    options
      .map((option) => option.value === "all" ? option : { ...option, count: laptopOptionCounts?.[group]?.[option.value] ?? 0 })
      .filter((option) => option.value === "all" || option.value === selected || (option.count ?? 0) > 0);

  const visiblePricePresets = PRICE_PRESETS
    .map((preset) => ({ ...preset, count: laptopOptionCounts?.price?.[priceKey(preset)] ?? 0 }))
    .filter((preset) => (state.minPrice === preset.min && state.maxPrice === preset.max) || preset.count > 0);
  const visibleBatteryOptions = withCounts(BATTERY_OPTIONS, "battery", state.battery);
  const visibleStorageOptions = withCounts(STORAGE_OPTIONS, "storage", state.storage);
  const visibleScreenOptions = withCounts(SCREEN_OPTIONS, "screen", state.screen);
  const visibleCpuOptions = withCounts(CPU_OPTIONS, "processor", state.cpu);
  const visibleBrandOptions = withCounts(
    [{ value: "all", label: isAr ? "كل الماركات" : "All brands" }, ...brands.map((brand) => ({ value: brand, label: brand }))],
    "brand",
    state.brand,
  );
  const doubleGraphicsCount = laptopOptionCounts?.graphics?.double ?? 0;
  const tactileCount = laptopOptionCounts?.touch?.tactile ?? 0;
  const hasPriceFilter = state.minPrice > 0 || state.maxPrice < 500000;
  const dealOptions: Array<{
    value: DealFilter;
    label: string;
    note: string;
    count: number;
    icon: typeof Banknote;
    activeClass: string;
    idleClass: string;
  }> = [
    {
      value: "powerDeal" as const,
      label: isAr ? "قوة أعلى بسعر أقل" : "More power, lower price",
      note: isAr ? "معالجات قوية، ممتازة مع الشاحن" : "Strong CPUs, good with charger",
      count: laptopOptionCounts?.deal?.powerDeal ?? 0,
      icon: Cpu,
      activeClass: "border-orange-500 bg-orange-500 text-white shadow-md",
      idleClass: "border-orange-200 bg-orange-50 text-orange-950 hover:border-orange-400",
    },
    {
      value: "bestValue" as const,
      label: isAr ? "أفضل قيمة" : "Best value",
      note: isAr ? "نوازن السعر مع قوة الجهاز" : "Balanced specs and price",
      count: laptopOptionCounts?.deal?.bestValue ?? 0,
      icon: CheckCircle2,
      activeClass: "border-slate-950 bg-slate-950 text-white shadow-md",
      idleClass: "border-slate-200 bg-white text-slate-900 hover:border-slate-400",
    },
    {
      value: "budget" as const,
      label: isAr ? "أرخص المتوفر" : "Lowest price",
      note: isAr ? "ابدأ من أقل سعر" : "Start from the cheapest",
      count: laptopOptionCounts?.deal?.budget ?? 0,
      icon: Banknote,
      activeClass: "border-emerald-600 bg-emerald-600 text-white shadow-md",
      idleClass: "border-emerald-200 bg-emerald-50 text-emerald-950 hover:border-emerald-400",
    },
    {
      value: "fast" as const,
      label: "SSD",
      note: isAr ? "فتح البرامج أسرع" : "Faster app opening",
      count: laptopOptionCounts?.deal?.fast ?? 0,
      icon: HardDrive,
      activeClass: "border-sky-600 bg-sky-600 text-white shadow-md",
      idleClass: "border-sky-200 bg-sky-50 text-sky-950 hover:border-sky-400",
    },
  ].filter((option) => option.count > 0 || state.deal === option.value);

  if (showLaptopFilters) {
    const laptopClearState = { ...DEFAULT_FILTERS, category: state.category };
    const laptopActive = active - (state.category !== "all" ? 1 : 0);
    const filterTabs = [
      { key: "price" as const, label: "السعر", icon: Banknote },
      { key: "battery" as const, label: "البطارية", icon: BatteryCharging },
      { key: "storage" as const, label: "التخزين", icon: HardDrive },
      { key: "screen" as const, label: "الشاشة", icon: Monitor },
      { key: "processor" as const, label: "المعالج", icon: Cpu },
      { key: "brand" as const, label: "الماركة", icon: Tags },
      ...(tactileCount > 0 || state.tactile ? [{ key: "touch" as const, label: "Tactile", icon: Pointer }] : []),
      ...(doubleGraphicsCount > 0 || state.doubleGraphics ? [{ key: "graphics" as const, label: "Double GPU", icon: Gamepad2 }] : []),
    ];

    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4" dir={isAr ? "rtl" : "ltr"}>
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-xl font-extrabold text-slate-950">{isAr ? "اختيار سريع" : "Quick choice"}</h2>
            <p className="mt-1 text-xs font-bold text-slate-500">
              {isAr ? "اختر شيئاً واحداً أو اجمع أكثر من فلتر" : "Pick one filter or combine several"}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {laptopActive > 0 ? (
              <button type="button" onClick={copyCurrentLink} className="inline-flex h-10 items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50 px-3 text-xs font-extrabold text-orange-700">
                {copied ? <CheckCircle2 className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? "تم النسخ" : "نسخ الرابط"}
              </button>
            ) : null}
            {laptopActive > 0 ? (
              <button type="button" onClick={() => onChange(laptopClearState)} className="inline-flex h-10 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-xs font-extrabold text-slate-700">
                <X className="h-4 w-4" />
                مسح
              </button>
            ) : null}
          </div>
        </div>

        {dealOptions.length > 0 ? (
          <div className="mt-3 rounded-2xl border border-orange-200 bg-gradient-to-l from-orange-50 via-white to-emerald-50 p-2.5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-xs font-black text-slate-950">{isAr ? "ابدأ من هنا" : "Start here"}</span>
              <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-extrabold text-orange-700 ring-1 ring-orange-200">
                {isAr ? "اختيار سريع" : "Quick pick"}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
              {dealOptions.map((option) => {
                const selected = state.deal === option.value;
                const Icon = option.icon;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => onChange({
                      ...state,
                      deal: selected ? "all" : option.value,
                      sort: "value",
                    })}
                    className={`min-h-20 rounded-2xl border px-2.5 py-2 text-start transition ${selected ? option.activeClass : option.idleClass}`}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <Icon className={`h-5 w-5 shrink-0 ${selected ? "text-white" : "text-orange-500"}`} />
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${selected ? "bg-white/20 text-white" : "bg-white text-slate-600 ring-1 ring-slate-100"}`}>
                        {option.count}
                      </span>
                    </span>
                    <span className="mt-1 block text-[12px] font-black leading-5 sm:text-sm">{option.label}</span>
                    <span className={`mt-0.5 block text-[10px] font-bold leading-4 ${selected ? "text-white/85" : "text-slate-500"}`}>{option.note}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        <div className="mt-3 grid grid-cols-3 gap-1.5 sm:grid-cols-6 sm:gap-2">
          {filterTabs.map((tab) => {
            const Icon = tab.icon;
            const selected = activePanel === tab.key || (tab.key === "touch" && state.tactile) || (tab.key === "graphics" && state.doubleGraphics) || (tab.key === "brand" && state.brand !== "all");
            const shouldPulse = hasPriceFilter && state.battery === "all" && tab.key === "battery";
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setActivePanel(tab.key);
                  if (tab.key === "touch") onChange({ ...state, tactile: !state.tactile });
                  if (tab.key === "graphics") onChange({ ...state, doubleGraphics: !state.doubleGraphics });
                }}
                className={`relative flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl border px-1.5 text-center transition sm:min-h-16 ${selected ? "border-slate-950 bg-slate-950 text-white shadow-md" : shouldPulse ? "animate-pulse border-orange-300 bg-orange-50 text-slate-800 shadow-sm shadow-orange-100" : "border-slate-200 bg-slate-50 text-slate-700 hover:border-orange-200 hover:bg-white"}`}
              >
                <Icon className={`h-4 w-4 sm:h-5 sm:w-5 ${selected ? "text-orange-300" : "text-orange-500"}`} />
                <span className="text-[10px] font-black leading-4 sm:text-xs">{tab.label}</span>
                {shouldPulse ? <span className="absolute end-1 top-1 h-2 w-2 rounded-full bg-orange-500" /> : null}
              </button>
            );
          })}
        </div>

        <div className="mt-3 rounded-2xl bg-slate-50 p-2.5 sm:p-3">
          {activePanel === "price" ? (
            <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
              {visiblePricePresets.map((preset) => {
                const selected = state.minPrice === preset.min && state.maxPrice === preset.max;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => onChange({ ...state, minPrice: preset.min, maxPrice: preset.max, sort: "value" })}
                    className={`min-h-16 rounded-2xl border px-2.5 py-2 text-start text-xs font-extrabold leading-5 transition sm:text-sm ${selected ? "border-slate-950 bg-slate-950 text-white shadow-md" : "border-slate-200 bg-white text-slate-800 hover:border-orange-200"}`}
                  >
                    <span className="block">{preset.label}</span>
                    <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] ${selected ? "bg-white/15 text-white/85" : "bg-slate-100 text-slate-500"}`}>
                      {preset.count} جهاز
                    </span>
                  </button>
                );
              })}
            </div>
          ) : null}

          {activePanel === "battery" ? (
            <div className="grid gap-2 md:grid-cols-2">
              {visibleBatteryOptions.filter((option) => option.value !== "all").map((option) => {
                const selected = state.battery === option.value;
                const weak = option.value === "weak";
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => onChange({ ...state, battery: selected ? "all" : option.value as ProductFilterState["battery"], sort: "value" })}
                    className={`flex min-h-16 items-center gap-3 rounded-2xl border px-3 text-start transition ${selected ? (weak ? "border-orange-500 bg-orange-500 text-white" : "border-emerald-600 bg-emerald-600 text-white") : "border-slate-200 bg-white text-slate-800 hover:border-orange-200"}`}
                  >
                    <BatteryCharging className={`h-5 w-5 shrink-0 ${selected ? "text-white" : weak ? "text-orange-500" : "text-emerald-600"}`} />
                    <span>
                      <span className="block text-sm font-black">{option.label}</span>
                      <span className={`block text-[11px] font-bold ${selected ? "text-white/85" : "text-slate-500"}`}>
                        {weak ? "مناسب مع الشاحن وسعره أقل" : "للخروج والتنقل"} · {option.count} جهاز
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          ) : null}

          {activePanel === "storage" ? (
            <div className="grid grid-cols-2 gap-2">
              {visibleStorageOptions.filter((option) => option.value !== "all").map((option) => {
                const selected = state.storage === option.value;
                return (
                  <button key={option.value} type="button" onClick={() => onChange({ ...state, storage: selected ? "all" : option.value as ProductFilterState["storage"] })} className={`flex min-h-16 items-center gap-2 rounded-2xl border px-3 text-start transition ${selected ? "border-orange-500 bg-orange-500 text-white shadow-md" : "border-slate-200 bg-white text-slate-800 hover:border-orange-200"}`}>
                    <HardDrive className={`h-5 w-5 shrink-0 ${selected ? "text-white" : "text-orange-500"}`} />
                    <span>
                      <span className="block text-sm font-black">{option.label}</span>
                      <span className={`text-[11px] font-bold ${selected ? "text-white/85" : "text-slate-500"}`}>{option.count} جهاز</span>
                    </span>
                  </button>
                );
              })}
            </div>
          ) : null}

          {activePanel === "screen" ? (
            <ChipRow label="" options={visibleScreenOptions} value={state.screen} onChange={(value) => onChange({ ...state, screen: value })} />
          ) : null}

          {activePanel === "processor" ? (
            <ChipRow label="" options={visibleCpuOptions} value={state.cpu} onChange={(value) => onChange({ ...state, cpu: value })} />
          ) : null}

          {activePanel === "brand" ? (
            <ChipRow label="" options={visibleBrandOptions} value={state.brand} onChange={(value) => onChange({ ...state, brand: value })} />
          ) : null}

          {activePanel === "touch" ? (
            <button
              type="button"
              onClick={() => onChange({ ...state, tactile: !state.tactile })}
              className={`flex min-h-16 w-full items-center gap-3 rounded-2xl border px-3 text-start transition ${state.tactile ? "border-sky-600 bg-sky-600 text-white shadow-md" : "border-slate-200 bg-white text-slate-800 hover:border-sky-200"}`}
            >
              <Pointer className={`h-5 w-5 shrink-0 ${state.tactile ? "text-white" : "text-sky-600"}`} />
              <span>
                <span className="block text-sm font-black">Tactile</span>
                <span className={`block text-[11px] font-bold ${state.tactile ? "text-white/85" : "text-slate-500"}`}>
                  Ecran tactile / Touch · {tactileCount} جهاز
                </span>
              </span>
            </button>
          ) : null}

          {activePanel === "graphics" ? (
            <button
              type="button"
              onClick={() => onChange({ ...state, doubleGraphics: !state.doubleGraphics })}
              className={`flex min-h-16 w-full items-center gap-3 rounded-2xl border px-3 text-start transition ${state.doubleGraphics ? "border-purple-600 bg-purple-600 text-white shadow-md" : "border-slate-200 bg-white text-slate-800 hover:border-purple-200"}`}
            >
              <Gamepad2 className={`h-5 w-5 shrink-0 ${state.doubleGraphics ? "text-white" : "text-purple-600"}`} />
              <span>
                <span className="block text-sm font-black">Double carte graphics</span>
                <span className={`block text-[11px] font-bold ${state.doubleGraphics ? "text-white/85" : "text-slate-500"}`}>
                  NVIDIA / Radeon + Intel · {doubleGraphicsCount} جهاز
                </span>
              </span>
            </button>
          ) : null}
        </div>

        {(hasPriceFilter || laptopActive > 0) ? (
          <div className={`mt-3 flex flex-wrap items-center gap-2 rounded-2xl border px-3 py-2 ${hasPriceFilter && state.battery === "all" ? "border-orange-300 bg-orange-50 shadow-sm shadow-orange-100" : "border-orange-100 bg-orange-50"}`}>
            <span className="text-[11px] font-extrabold text-orange-800">
              {isAr ? "بعد اختيار السعر يمكنك إضافة فلتر آخر:" : "After choosing price, add another filter:"}
            </span>
            {state.battery === "all" && visibleBatteryOptions.length > 1 ? (
              <button type="button" onClick={() => setActivePanel("battery")} className={`rounded-full bg-white px-3 py-1 text-[11px] font-extrabold text-slate-800 ring-1 ring-orange-200 ${hasPriceFilter ? "animate-pulse" : ""}`}>البطارية</button>
            ) : null}
            {state.storage === "all" && visibleStorageOptions.length > 1 ? (
              <button type="button" onClick={() => setActivePanel("storage")} className="rounded-full bg-white px-3 py-1 text-[11px] font-extrabold text-slate-800 ring-1 ring-orange-200">التخزين</button>
            ) : null}
            {state.cpu === "all" && visibleCpuOptions.length > 1 ? (
              <button type="button" onClick={() => setActivePanel("processor")} className="rounded-full bg-white px-3 py-1 text-[11px] font-extrabold text-slate-800 ring-1 ring-orange-200">المعالج</button>
            ) : null}
            {state.screen === "all" && visibleScreenOptions.length > 1 ? (
              <button type="button" onClick={() => setActivePanel("screen")} className="rounded-full bg-white px-3 py-1 text-[11px] font-extrabold text-slate-800 ring-1 ring-orange-200">الشاشة</button>
            ) : null}
            {state.brand === "all" && visibleBrandOptions.length > 1 ? (
              <button type="button" onClick={() => setActivePanel("brand")} className="rounded-full bg-white px-3 py-1 text-[11px] font-extrabold text-slate-800 ring-1 ring-orange-200">الماركة</button>
            ) : null}
            {!state.doubleGraphics && doubleGraphicsCount > 0 ? (
              <button type="button" onClick={() => { setActivePanel("graphics"); onChange({ ...state, doubleGraphics: true }); }} className="rounded-full bg-white px-3 py-1 text-[11px] font-extrabold text-purple-700 ring-1 ring-purple-200">Double GPU</button>
            ) : null}
            {!state.tactile && tactileCount > 0 ? (
              <button type="button" onClick={() => { setActivePanel("touch"); onChange({ ...state, tactile: true }); }} className="rounded-full bg-white px-3 py-1 text-[11px] font-extrabold text-sky-700 ring-1 ring-sky-200">Tactile</button>
            ) : null}
          </div>
        ) : null}

        {laptopActive > 0 ? (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {state.deal !== "all" ? <span className="rounded-full bg-orange-50 px-3 py-1 text-[11px] font-extrabold text-orange-700 ring-1 ring-orange-200">{dealOptions.find((item) => item.value === state.deal)?.label ?? state.deal}</span> : null}
            {state.battery !== "all" ? <span className="rounded-full bg-orange-50 px-3 py-1 text-[11px] font-extrabold text-orange-700">{BATTERY_OPTIONS.find((item) => item.value === state.battery)?.label}</span> : null}
            {state.storage !== "all" ? <span className="rounded-full bg-white px-3 py-1 text-[11px] font-extrabold text-slate-700 ring-1 ring-slate-200">{state.storage}</span> : null}
            {state.brand !== "all" ? <span className="rounded-full bg-white px-3 py-1 text-[11px] font-extrabold text-slate-700 ring-1 ring-slate-200">{state.brand}</span> : null}
            {state.cpu !== "all" ? <span className="rounded-full bg-white px-3 py-1 text-[11px] font-extrabold text-slate-700 ring-1 ring-slate-200">{CPU_OPTIONS.find((item) => item.value === state.cpu)?.label ?? state.cpu}</span> : null}
            {state.screen !== "all" ? <span className="rounded-full bg-white px-3 py-1 text-[11px] font-extrabold text-slate-700 ring-1 ring-slate-200">{SCREEN_OPTIONS.find((item) => item.value === state.screen)?.label ?? state.screen}</span> : null}
            {(state.minPrice > 0 || state.maxPrice < 500000) ? <span className="rounded-full bg-white px-3 py-1 text-[11px] font-extrabold text-slate-700 ring-1 ring-slate-200">{activePricePreset?.label}</span> : null}
            {state.tactile ? <span className="rounded-full bg-sky-50 px-3 py-1 text-[11px] font-extrabold text-sky-700 ring-1 ring-sky-200">Tactile</span> : null}
            {state.doubleGraphics ? <span className="rounded-full bg-purple-50 px-3 py-1 text-[11px] font-extrabold text-purple-700 ring-1 ring-purple-200">Double carte graphics</span> : null}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="surface-card overflow-hidden">
      {/* Active filter badges */}
      {active > 0 && (
        <div className="flex flex-wrap gap-2 px-4 pt-4 sm:px-5">
          {state.search && (
            <span className="inline-flex items-center gap-1 rounded-full bg-teal-100 px-3 py-1 text-xs font-semibold text-teal-800">
              "{state.search}"
              <button onClick={() => onChange({ ...state, search: "" })}><X className="h-3 w-3" /></button>
            </span>
          )}
          {state.category !== "all" && (
            <span className="inline-flex items-center gap-1 rounded-full bg-teal-100 px-3 py-1 text-xs font-semibold text-teal-800">
              {categories.find(c => c.value === state.category)?.label ?? state.category}
              <button onClick={() => onChange({ ...state, category: "all" })}><X className="h-3 w-3" /></button>
            </span>
          )}
          {state.brand !== "all" && (
            <span className="inline-flex items-center gap-1 rounded-full bg-teal-100 px-3 py-1 text-xs font-semibold text-teal-800">
              {state.brand}
              <button onClick={() => onChange({ ...state, brand: "all" })}><X className="h-3 w-3" /></button>
            </span>
          )}
          {state.cpu !== "all" && (
            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-3 py-1 text-xs font-semibold text-indigo-800">
              {CPU_OPTIONS.find(o => o.value === state.cpu)?.label ?? state.cpu}
              <button onClick={() => onChange({ ...state, cpu: "all" })}><X className="h-3 w-3" /></button>
            </span>
          )}
          {state.ram !== "all" && (
            <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-3 py-1 text-xs font-semibold text-sky-800">
              RAM {state.ram} GB
              <button onClick={() => onChange({ ...state, ram: "all" })}><X className="h-3 w-3" /></button>
            </span>
          )}
          {state.screen !== "all" && (
            <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-3 py-1 text-xs font-semibold text-violet-800">
              {state.screen}"
              <button onClick={() => onChange({ ...state, screen: "all" })}><X className="h-3 w-3" /></button>
            </span>
          )}
          {state.battery !== "all" && (
            <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
              state.battery === "weak" ? "bg-orange-100 text-orange-800" : "bg-emerald-100 text-emerald-800"
            }`}>
              {BATTERY_OPTIONS.find(o => o.value === state.battery)?.label ?? state.battery}
              <button onClick={() => onChange({ ...state, battery: "all" })}><X className="h-3 w-3" /></button>
            </span>
          )}
          {(state.maxPrice < 500000 || state.minPrice > 0) && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
              {activePricePreset?.label ?? `${formatCurrency(state.minPrice, language)} – ${formatCurrency(state.maxPrice, language)}`}
              <button onClick={() => onChange({ ...state, minPrice: 0, maxPrice: 500000 })}><X className="h-3 w-3" /></button>
            </span>
          )}
          {state.condition !== "all" && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
              {state.condition === "NEW" ? (isAr ? "جديد" : "New") : (isAr ? "مستعمل" : "Used")}
              <button onClick={() => onChange({ ...state, condition: "all" })}><X className="h-3 w-3" /></button>
            </span>
          )}
          {state.inStockOnly && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
              {isAr ? "متوفر فقط" : "In stock"}
              <button onClick={() => onChange({ ...state, inStockOnly: false })}><X className="h-3 w-3" /></button>
            </span>
          )}
          {state.onSaleOnly && (
            <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-3 py-1 text-xs font-semibold text-rose-800">
              {isAr ? "تخفيضات فقط" : "On sale"}
              <button onClick={() => onChange({ ...state, onSaleOnly: false })}><X className="h-3 w-3" /></button>
            </span>
          )}
          <button onClick={copyCurrentLink} className="inline-flex items-center gap-1 rounded-full bg-orange-100 px-3 py-1 text-xs font-semibold text-orange-800 hover:bg-orange-200">
            {copied ? <CheckCircle2 className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
            {copied ? (isAr ? "تم النسخ" : "Copied") : (isAr ? "نسخ الرابط" : "Copy link")}
          </button>
          <button onClick={() => onChange(DEFAULT_FILTERS)} className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-200">
            <RotateCcw className="h-3 w-3" />
            {isAr ? "مسح الكل" : "Clear all"}
          </button>
        </div>
      )}

      {/* Mobile toggle — prominent CTA */}
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        className={`flex w-full items-center justify-between gap-3 px-4 py-3 sm:px-5 md:hidden transition ${
          active > 0
            ? "bg-teal-600"
            : "bg-gradient-to-l from-teal-600 to-emerald-600"
        }`}
        aria-expanded={open}
      >
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/20 backdrop-blur-sm">
            <SlidersHorizontal className="h-4 w-4 text-white" />
          </div>
          <div className="text-start">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-white">{translate(language, "filtersTitle")}</span>
              {active > 0 && (
                <span className="grid h-5 min-w-5 place-items-center rounded-full bg-white px-1 text-[11px] font-extrabold text-teal-700">
                  {active}
                </span>
              )}
            </div>
            <div className="text-[11px] font-medium text-teal-100">
              {active > 0
                ? (isAr ? `${active} فلتر مفعّل — اضغط للتعديل` : `${active} filter${active > 1 ? "s" : ""} active — tap to edit`)
                : (isAr ? "فرّز بالسعر · المعالج · الشاشة · الماركة" : "Filter by price · CPU · screen · brand")}
            </div>
          </div>
        </div>
        <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition ${open ? "bg-white/20" : "bg-white/15 animate-bounce"}`}>
          {open ? <ChevronUp className="h-4 w-4 text-white" /> : <ChevronDown className="h-4 w-4 text-white" />}
        </div>
      </button>

      {/* Filters body */}
      <div className={`${open ? "block" : "hidden"} md:block`}>
        <div className="p-4 pt-0 sm:p-5 sm:pt-0 md:p-5 space-y-4">
          <div className="mb-1 hidden md:flex md:flex-wrap md:items-center md:justify-between md:gap-3 md:pt-1">
            <div className="text-sm font-semibold text-slate-950">{translate(language, "filtersTitle")}</div>
          </div>

          {/* Row 1: search, category, brand, sort */}
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <input value={state.search} onChange={(e) => onChange({ ...state, search: e.target.value })}
              placeholder={translate(language, "filtersSearchPlaceholder")} className="field-input" />
            <select value={state.category} onChange={(e) => onChange({ ...state, category: e.target.value })} className="field-select">
              <option value="all">{translate(language, "filtersCategoryAll")}</option>
              {categories.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
            <select value={state.brand} onChange={(e) => onChange({ ...state, brand: e.target.value })} className="field-select">
              <option value="all">{translate(language, "filtersBrandAll")}</option>
              {brands.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
            <select value={state.sort} onChange={(e) => onChange({ ...state, sort: e.target.value as SortOption })} className="field-select">
              {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>

          {/* Price range chips — shown for all, but especially useful for laptops */}
          <div className="space-y-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              {isAr ? "نطاق السعر" : "Price range"}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {PRICE_PRESETS.map((preset) => {
                const isActive = state.minPrice === preset.min && state.maxPrice === preset.max;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => onChange({ ...state, minPrice: preset.min, maxPrice: preset.max })}
                    className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                      isActive
                        ? "border-teal-500 bg-teal-600 text-white shadow-sm"
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Laptop-specific filters */}
          {showLaptopFilters && (
            <div className="rounded-2xl border border-indigo-100 bg-indigo-50/50 p-4 space-y-4">
              <div className="flex items-center gap-2 text-xs font-bold text-indigo-700">
                💻 {isAr ? "فلترة متخصصة للحواسيب المحمولة" : "Laptop specific filters"}
              </div>

              <div className="grid gap-2 md:grid-cols-[1fr_1fr]">
                <button
                  type="button"
                  onClick={() => onChange({ ...state, battery: state.battery === "weak" ? "all" : "weak", sort: "value" })}
                  className={`flex min-h-16 items-center gap-3 rounded-2xl border px-3 text-start transition ${
                    state.battery === "weak"
                      ? "border-orange-400 bg-orange-500 text-white shadow-sm"
                      : "border-orange-200 bg-white text-slate-800 hover:bg-orange-50"
                  }`}
                >
                  <BatteryCharging className={`h-5 w-5 shrink-0 ${state.battery === "weak" ? "text-white" : "text-orange-500"}`} />
                  <span>
                    <span className="block text-sm font-black">{isAr ? "بطارية ضعيفة بمواصفات اعلى وسعر اقل" : "Weak battery, better specs and lower price"}</span>
                    <span className={`block text-[11px] font-bold ${state.battery === "weak" ? "text-orange-50" : "text-slate-500"}`}>
                      {isAr ? "مناسب لمن يستعمله في البيت أو المكتب" : "Good for desk/home use"}
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onChange({ ...state, battery: state.battery === "good" ? "all" : "good" })}
                  className={`flex min-h-16 items-center gap-3 rounded-2xl border px-3 text-start transition ${
                    state.battery === "good"
                      ? "border-emerald-500 bg-emerald-600 text-white shadow-sm"
                      : "border-emerald-200 bg-white text-slate-800 hover:bg-emerald-50"
                  }`}
                >
                  <BatteryCharging className={`h-5 w-5 shrink-0 ${state.battery === "good" ? "text-white" : "text-emerald-600"}`} />
                  <span>
                    <span className="block text-sm font-black">{isAr ? "بطارية جيدة" : "Good battery"}</span>
                    <span className={`block text-[11px] font-bold ${state.battery === "good" ? "text-emerald-50" : "text-slate-500"}`}>
                      {isAr ? "للخروج والتنقل" : "For moving around"}
                    </span>
                  </span>
                </button>
              </div>

              <ChipRow
                label={isAr ? "المعالج (CPU)" : "Processor"}
                options={CPU_OPTIONS}
                value={state.cpu}
                onChange={(v) => onChange({ ...state, cpu: v })}
              />

              <ChipRow
                label={isAr ? "الذاكرة العشوائية (RAM)" : "RAM"}
                options={RAM_OPTIONS}
                value={state.ram}
                onChange={(v) => onChange({ ...state, ram: v })}
              />

              <ChipRow
                label={isAr ? "حجم الشاشة" : "Screen size"}
                options={SCREEN_OPTIONS}
                value={state.screen}
                onChange={(v) => onChange({ ...state, screen: v })}
              />
            </div>
          )}

          {/* Condition + quick toggles */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Condition chips */}
            <div className="flex flex-wrap gap-2">
              {(["all", "NEW", "USED"] as const).map((c) => (
                <button key={c} type="button" onClick={() => onChange({ ...state, condition: c })}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${state.condition === c ? "border-teal-500 bg-teal-50 text-teal-800" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"}`}>
                  {c === "all" ? (isAr ? "الكل" : "All") : c === "NEW" ? (isAr ? "جديد" : "New") : (isAr ? "مستعمل" : "Used")}
                </button>
              ))}
              <button type="button" onClick={() => onChange({ ...state, inStockOnly: !state.inStockOnly })}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${state.inStockOnly ? "border-emerald-500 bg-emerald-50 text-emerald-800" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"}`}>
                {isAr ? "متوفر فقط" : "In stock"}
              </button>
              <button type="button" onClick={() => onChange({ ...state, onSaleOnly: !state.onSaleOnly })}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${state.onSaleOnly ? "border-rose-400 bg-rose-50 text-rose-800" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"}`}>
                {isAr ? "تخفيضات" : "On sale"}
              </button>
            </div>
          </div>

          {active > 0 && (
            <button type="button" onClick={() => { onChange(DEFAULT_FILTERS); setOpen(false); }} className="ghost-button gap-2">
              <RotateCcw className="h-4 w-4" />
              {translate(language, "filtersReset")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
