import {
  AlertTriangle,
  Award,
  BellRing,
  BarChart3,
  Building2,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Crown,
  Download,
  Facebook,
  Gift,
  Images,
  Instagram,
  Link2,
  Loader2,
  Mail,
  MapPin,
  Medal,
  MessageCircle,
  Package,
  PackageX,
  Phone,
  Printer,
  Shield,
  ShoppingCart,
  Sparkles,
  Star,
  Store,
  Tag,
  TicketPercent,
  TrendingUp,
  Truck,
  DollarSign,
  Scale,
  Search,
  Users,
  Video,
  Wallet,
  X,
  Youtube,
  Zap,
  ExternalLink,
} from "lucide-react";
import React, { Fragment, useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { EmptyState } from "@/components/EmptyState";
import { IconField } from "@/components/IconField";
import { ImageUploadField } from "@/components/ImageUploadField";
import { TikTokIcon } from "@/components/TikTokIcon";

// WhatsApp status widget — polls every 30s
function WaStatusWidget({ token, language }: { token: string; language: string }) {
  const [status, setStatus] = React.useState<{ connected: boolean; warmingUp?: boolean; pendingOtps?: number; error?: string } | null>(null);
  React.useEffect(() => {
    const fetch = () => adminService.getWaStatus(token).then(setStatus).catch(() => setStatus({ connected: false, error: "offline" }));
    fetch();
    const interval = setInterval(fetch, 30_000);
    return () => clearInterval(interval);
  }, [token]);
  const isAr = language === "ar";
  const color = status?.connected && !status?.warmingUp ? "border-green-100 bg-green-50" : status?.warmingUp ? "border-amber-100 bg-amber-50" : "border-rose-100 bg-rose-50";
  const dot = status?.connected && !status?.warmingUp ? "bg-green-500 animate-pulse" : status?.warmingUp ? "bg-amber-400 animate-pulse" : "bg-rose-400";
  const label = status === null ? "..." : status.connected && !status.warmingUp ? (isAr ? "متصل ✓" : "Connected ✓") : status.warmingUp ? (isAr ? "جاري التشغيل..." : "Warming up...") : (isAr ? "غير متصل ✗" : "Offline ✗");
  return (
    <div className={`rounded-xl border px-3 py-2.5 ${color}`}>
      <div className="flex items-center justify-between text-sm">
        <span className="text-slate-600">{isAr ? "واتساب" : "WhatsApp"}</span>
        <div className="flex items-center gap-1.5">
          <span className={`h-2 w-2 rounded-full ${dot}`} />
          <span className="font-semibold text-slate-700">{label}</span>
          {status?.pendingOtps ? <span className="ms-1 rounded-full bg-white px-1.5 text-[10px] font-bold text-slate-600">{status.pendingOtps} OTP</span> : null}
        </div>
      </div>
    </div>
  );
}
import { LoadingState } from "@/components/LoadingState";
import { Seo } from "@/components/Seo";
import { StatusBadge } from "@/components/StatusBadge";
import { useApp } from "@/hooks/useApp";
import { DashboardShell } from "@/layout/DashboardShell";
import { ApiError, sseUrl } from "@/services/apiClient";
import { adminService } from "@/services/admin.service";
import { orderService } from "@/services/order.service";
import { zrShippingService, type ZRTerritory } from "@/services/shipping.zr.service";
import type {
  AdminNotifications,
  AdminPermission,
  Affiliate,
  AffiliateLevel,
  Banner,
  Brand,
  Category,
  Commission,
  CouponRequest,
  AnalyticsSummary,
  DashboardStats,
  Order,
  Product,
  ProductVariant,
  PromoCode,
  SubAdmin,
  WebsiteSetting,
  Wilaya,
  WithdrawalRequest,
  Expense,
  ExpenseCategory,
  Debt,
  DebtInstallment,
  StockPurchase,
  StoreSale,
} from "@/types";
import { ADMIN_PERMISSIONS } from "@/types";
import { formatCurrency, formatDate, getLocalizedText } from "@/utils/format";
import { translate, type TranslationKey } from "@/utils/i18n";
import { formatOrderCallbackWindow } from "@/utils/orderCallback";

const ZR_STATE_AR: Record<string, string> = {
  "order received": "تم استلام الطلب",
  "order in process": "الطلب قيد المعالجة",
  "confirmation call": "مكالمة تأكيد العميل",
  "order confirmed": "تم تأكيد الطلب",
  "ready to ship": "جاهز للشحن",
  "confirmed at office": "مؤكد في المكتب",
  "dispatch in the same wilaya": "إرسال داخل نفس الولاية",
  "to region": "في الطريق إلى الولاية",
  "in transit": "في الطريق",
  "out for delivery": "في رحلة التسليم",
  "out for delivery again": "محاولة تسليم ثانية",
  "delivered": "تم التسليم",
  "collected": "تم الاستلام من المكتب",
  "recovered": "مُرجَع",
  "picked up": "تم الاستلام",
  "returned": "مُرجَع",
  "failed delivery": "فشل التسليم",
  "cancelled": "ملغى",
  "accepted": "مقبول",
  "pris en charge": "تم الاستلام من المتجر",
  "en cours de livraison": "في الطريق للتسليم",
  "livré": "تم التسليم",
  "retour": "مُرجَع",
  "annulé": "ملغى",
};
const getZRStateAr = (state: string, stateAr: string) => stateAr || ZR_STATE_AR[state.toLowerCase()] || state;

const levelIcons: Record<AffiliateLevel, typeof Medal> = {
  BRONZE: Medal,
  SILVER: Award,
  GOLD: Crown,
  PLATINUM: Sparkles,
};

const affiliateLevelOrder: AffiliateLevel[] = ["BRONZE", "SILVER", "GOLD", "PLATINUM"];
const orderStatusOptions: Order["status"][] = [
  "PENDING_AI_CONFIRMATION",
  "AWAITING_CALL_CONFIRMATION",
  "CONFIRMED",
  "PROCESSING",
  "SHIPPED",
  "DELIVERED",
  "PICKED_UP",
  "CANCELLED",
  "RETURNED",
  "FAILED",
];

const orderStatusPriority = new Map<Order["status"], number>([
  ["AWAITING_CALL_CONFIRMATION", 0],
  ["PENDING_AI_CONFIRMATION", 1],
  ["CONFIRMED", 2],
  ["PROCESSING", 3],
  ["SHIPPED", 4],
  ["DELIVERED", 5],
  ["PICKED_UP", 6],
  ["FAILED", 7],
  ["RETURNED", 8],
  ["CANCELLED", 9],
]);

type ProductFormState = {
  nameAr: string;
  nameFr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionFr: string;
  descriptionEn: string;
  slug: string;
  categoryId: string;
  brandId: string;
  images: string[];
  videoUrl: string;
  basePrice: string;
  discountPrice: string;
  purchasePrice: string;
  stock: string;
  condition: "NEW" | "USED";
  adminNote: string;
  isFeatured: boolean;
  isSoldOut: boolean;
  localPickupOnly: boolean;
  affiliateEnabled: boolean;
  excludeFromProfits: boolean;
  commissionType: "PERCENTAGE" | "FIXED";
  commissionValue: string;
  specifications: { key: string; value: string }[];
};

const defaultProductForm: ProductFormState = {
  nameAr: "",
  nameFr: "",
  nameEn: "",
  descriptionAr: "",
  descriptionFr: "",
  descriptionEn: "",
  slug: "",
  categoryId: "",
  brandId: "",
  images: [""],
  videoUrl: "",
  basePrice: "",
  discountPrice: "",
  purchasePrice: "",
  stock: "1",
  condition: "NEW",
  adminNote: "",
  isFeatured: false,
  isSoldOut: false,
  localPickupOnly: false,
  affiliateEnabled: false,
  excludeFromProfits: false,
  commissionType: "PERCENTAGE",
  commissionValue: "",
  specifications: [{ key: "", value: "" }],
};

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

type VariantDraft = {
  ram: string;
  storage: string;
  color: string;
  price: string;
  stock: string;
};

const defaultVariantDraft: VariantDraft = {
  ram: "",
  storage: "",
  color: "",
  price: "",
  stock: "",
};

const PRODUCT_BRAND_GROUPS = {
  software: /microsoft|adobe|autodesk|kaspersky|eset|sage|odoo|quickbooks|logiciel|software|caisse|visa\s*store|gestion/i,
  computer: /hp|dell|lenovo|asus|acer|toshiba|sony|msi|packard|emachines|microsoft|razer/i,
  phone: /samsung|apple|xiaomi|huawei|honor|oppo|vivo|realme|infinix|tecno|oneplus|nokia|motorola|google/i,
  accessory: /logitech|jbl|anker|bose|sony|lg|razer/i,
};

function normalizeAdminChoice(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\u0600-\u06ff]+/g, " ")
    .trim();
}

function productCategoryKind(category?: Category | null): "software" | "computer" | "phone" | "accessory" | "general" {
  if (!category) return "general";
  const text = normalizeAdminChoice(`${category.slug} ${category.name.ar} ${category.name.fr} ${category.name.en}`);
  if (/logiciel|software|programme|gestion|تسيير|تسيبر|برامج/.test(text)) return "software";
  if (/laptop|ordinateur|pc|حواسيب|حاسوب|لابتوب/.test(text)) return "computer";
  if (/phone|telephone|هاتف|هواتف/.test(text)) return "phone";
  if (/accessoire|accessory|ملحق|ملحقات/.test(text)) return "accessory";
  return "general";
}

function brandsForCategory(brands: Brand[], category?: Category | null) {
  const activeBrands = brands.filter((brand) => brand.isActive !== false);
  const kind = productCategoryKind(category);
  if (kind === "general") return activeBrands;
  const preferred = activeBrands.filter((brand) => PRODUCT_BRAND_GROUPS[kind].test(brand.name));
  return preferred.length > 0 ? preferred : [];
}

type BannerFormState = {
  titleAr: string;
  titleFr: string;
  titleEn: string;
  image: string;
  link: string;
  priority: string;
  isActive: boolean;
};

const defaultBannerForm: BannerFormState = {
  titleAr: "",
  titleFr: "",
  titleEn: "",
  image: "",
  link: "",
  priority: "1",
  isActive: true,
};

type SubAdminFormState = {
  name: string;
  email: string;
  password: string;
  permissions: AdminPermission[];
};

type OrderEditDraft = {
  customer: {
    fullName: string;
    phone: string;
    phone2: string;
    wilayaCode: string;
    commune: string;
    address: string;
  };
  deliveryType: "HOME_DELIVERY" | "DESK_PICKUP";
  shippingFee: string;
  discount: string;
  promoCode: string;
  zrTerritoryId: string;
  items: Array<{
    productId: string;
    variantId: string;
    productSlug: string;
    variantLabel: string;
    quantity: string;
    unitPrice: string;
    image?: string;
    productName: {
      ar: string;
      fr: string;
      en: string;
    };
  }>;
};

function createOrderEditDraft(order: Order): OrderEditDraft {
  return {
    customer: {
      fullName: order.customer.fullName,
      phone: order.customer.phone,
      phone2: order.customer.phone2 ?? "",
      wilayaCode: typeof order.customer.wilaya === "string" ? "" : order.customer.wilaya.code,
      commune: order.customer.commune,
      address: order.customer.address,
    },
    deliveryType: order.deliveryType,
    shippingFee: String(order.shippingFee),
    discount: String(order.discount),
    promoCode: order.promoCode ?? "",
    zrTerritoryId: order.zrTerritoryId ?? "",
    items: order.items.map((item) => ({
      productId: item.productId,
      variantId: item.variantId ?? "",
      productSlug: item.productSlug,
      variantLabel: item.variantLabel,
      quantity: String(item.quantity),
      unitPrice: String(item.unitPrice),
      image: item.image,
      productName: {
        ar: item.productName.ar ?? "",
        fr: item.productName.fr ?? "",
        en: item.productName.en ?? "",
      },
    })),
  };
}

function matchesZrTerritoryName(territory: ZRTerritory, commune: string) {
  const normalizedCommune = commune.trim().toLowerCase();
  return territory.name.toLowerCase() === normalizedCommune || territory.nameAr === commune.trim();
}

function getZrTerritoryOptionLabel(
  territory: ZRTerritory,
  deliveryType: Order["deliveryType"],
  language: string,
) {
  const price = deliveryType === "HOME_DELIVERY" ? territory.homePrice : territory.pickupPrice;
  const currencyLabel = language === "ar" ? "دج" : "DA";
  const nameLabel = language === "ar" ? (territory.nameAr || territory.name) : territory.name;
  const extraLabel = territory.nameAr && territory.nameAr !== nameLabel ? ` · ${territory.nameAr}` : "";
  return `${nameLabel}${extraLabel}${territory.hasPricing ? ` · ${price} ${currencyLabel}` : ""}`;
}

const defaultSubAdminForm: SubAdminFormState = {
  name: "",
  email: "",
  password: "",
  permissions: [],
};

const permissionLinkMap: Record<AdminPermission, { href: string; labelKey: TranslationKey }> = {
  dashboard: { href: "/gestion", labelKey: "dashboard" },
  products: { href: "/gestion/products", labelKey: "products" },
  categories: { href: "/gestion/categories", labelKey: "categories" },
  brands: { href: "/gestion/brands", labelKey: "brands" },
  orders: { href: "/gestion/orders", labelKey: "orders" },
  shipping: { href: "/gestion/shipping", labelKey: "shippingFees" },
  "promo-codes": { href: "/gestion/promo-codes", labelKey: "promoCodes" },
  affiliates: { href: "/gestion/affiliates", labelKey: "affiliates" },
  commissions: { href: "/gestion/commissions", labelKey: "commissions" },
  withdrawals: { href: "/gestion/withdrawals", labelKey: "adminWithdrawalsTitle" },
  "coupon-requests": { href: "/gestion/coupon-requests", labelKey: "adminCouponRequestsTitle" },
  settings: { href: "/gestion/settings", labelKey: "settings" },
};

function Panel({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="admin-panel">
      <div className="admin-panel-header">
        <div>
          <h2 className="text-xl font-semibold text-slate-950">{title}</h2>
          {description ? <p className="mt-2 max-w-3xl text-sm leading-7 text-slate-600">{description}</p> : null}
        </div>
      </div>
      {children}
    </section>
  );
}

export function AdminDashboardPage() {
  const location = useLocation();
  const tab = location.pathname.replace("/gestion", "").replace(/^\//, "") || "dashboard";
  const { adminSession, setAdminSession, language, pushToast, refreshSiteSettings } = useApp();
  const token = adminSession?.token ?? "";

  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersTotal, setOrdersTotal] = useState(0);
  const [ordersLoadingMore, setOrdersLoadingMore] = useState(false);
  const [wilayas, setWilayas] = useState<Wilaya[]>([]);
  const [zrTerritories, setZrTerritories] = useState<ZRTerritory[]>([]);
  const [promos, setPromos] = useState<PromoCode[]>([]);
  const [affiliates, setAffiliates] = useState<Affiliate[]>([]);
  const [commissions, setCommissions] = useState<Commission[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[]>([]);
  const [settings, setSettings] = useState<WebsiteSetting | null>(null);
  const [couponRequests, setCouponRequests] = useState<CouponRequest[]>([]);
  const [notifications, setNotifications] = useState<AdminNotifications | null>(null);
  const [subAdmins, setSubAdmins] = useState<SubAdmin[]>([]);
  const [analyticsData, setAnalyticsData] = useState<AnalyticsSummary | null>(null);
  const [analyticsPeriod, setAnalyticsPeriod] = useState<string>("7d");
  const [analyticsFrom, setAnalyticsFrom] = useState("");
  const [analyticsTo, setAnalyticsTo] = useState("");
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [zrStatus, setZrStatus] = useState<{ configured: boolean; webhookUrl: string; webhooks: Array<{ id: string; url: string }> } | null>(null);
  const [zrWebhookRegistering, setZrWebhookRegistering] = useState(false);
  const [zrHistory, setZrHistory] = useState<Record<string, Array<{ state: string; stateAr: string; date: string }>>>({});
  const [zrHistoryLoading, setZrHistoryLoading] = useState<string | null>(null);
  const [zrSyncingId, setZrSyncingId] = useState<string | null>(null);
  const [telegramLabelId, setTelegramLabelId] = useState<string | null>(null);
  const [blacklist, setBlacklist] = useState<Array<{ _id: string; phone: string; reason: string; createdAt: string }>>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [debts, setDebts] = useState<Debt[]>([]);
  const [stockPurchases, setStockPurchases] = useState<StockPurchase[]>([]);
  const [storeSales, setStoreSales] = useState<StoreSale[]>([]);
  const [storeSalesOpen, setStoreSalesOpen] = useState(false);
  const [storeSaleProductId, setStoreSaleProductId] = useState("");
  const [storeSalePrice, setStoreSalePrice] = useState("");
  const [storeSaleQty, setStoreSaleQty] = useState(1);
  const [financeSubTab, setFinanceSubTab] = useState<"expenses" | "debts" | "stock-purchases" | "store-sales">("expenses");
  const [hideZeroStock, setHideZeroStock] = useState(true);
  const [productSearch, setProductSearch] = useState("");
  const [debtPaymentOpen, setDebtPaymentOpen] = useState<string | null>(null);
  const [debtPaymentAmount, setDebtPaymentAmount] = useState("");
  const [debtPaymentDate, setDebtPaymentDate] = useState(new Date().toISOString().split("T")[0]);
  const [debtPaymentNotes, setDebtPaymentNotes] = useState("");
  const [blacklistPhone, setBlacklistPhone] = useState("");
  const [blacklistReason, setBlacklistReason] = useState("");
  const [blacklistLoading, setBlacklistLoading] = useState(false);
  const [zrStateChangingId, setZrStateChangingId] = useState<string | null>(null);
  const [zrCancellingId, setZrCancellingId] = useState<string | null>(null);
  const [orderNoteEditing, setOrderNoteEditing] = useState<string | null>(null);
  const [orderNoteDraft, setOrderNoteDraft] = useState("");
  const [orderEditingId, setOrderEditingId] = useState<string | null>(null);
  const [orderEditDraft, setOrderEditDraft] = useState<OrderEditDraft | null>(null);
  const [orderSavingId, setOrderSavingId] = useState<string | null>(null);
  const [printLabelId, setPrintLabelId] = useState<string | null>(null);
  const [selectedOrderIds, setSelectedOrderIds] = useState<Set<string>>(new Set());
  const [bulkLabelPrinting, setBulkLabelPrinting] = useState(false);
  const [bulkReadyToShipping, setBulkReadyToShipping] = useState(false);
  const [customers, setCustomers] = useState<Array<{ _id: string; phone: string; fullName: string; orderCount: number; totalSpent: number; lastOrderDate: string; statuses: string[] }>>([]);
  const [customerSearch, setCustomerSearch] = useState("");
  const [confirmModal, setConfirmModal] = useState<{
    title: string;
    message: string;
    confirmLabel?: string;
    tone?: "danger" | "warning" | "info";
    onConfirm: () => void;
  } | null>(null);
  const [showAddProductForm, setShowAddProductForm] = useState(false);
  const [pcBuilder, setPcBuilder] = useState({ open: false, cpuBrand: "Intel", cpuModel: "", cpuGen: "8th", ram: "8GB DDR4", storageSize: "256GB", storageType: "SSD", screenSize: '15.6"', screenRes: "Full HD", gpu: "", os: "Windows 11", battery: "Bonne" });
  const [showAiTemplate, setShowAiTemplate] = useState(false);
  const [aiStep, setAiStep] = useState<1 | 2>(1);
  const [aiPaste, setAiPaste] = useState("");

  const [productForm, setProductForm] = useState<ProductFormState>(defaultProductForm);
  const [variantDrafts, setVariantDrafts] = useState<VariantDraft[]>([{ ...defaultVariantDraft }]);
  const [quickProductBrandName, setQuickProductBrandName] = useState("");
  const [quickProductBrandSaving, setQuickProductBrandSaving] = useState(false);
  const [categoryForm, setCategoryForm] = useState({ ar: "", fr: "", en: "", slug: "", image: "" });
  const [brandForm, setBrandForm] = useState({ name: "", logo: "" });
  const [bannerForm, setBannerForm] = useState<BannerFormState>(defaultBannerForm);
  const [promoForm, setPromoForm] = useState({ code: "", type: "FIXED", value: "1000", minimumOrderAmount: "0", usageLimit: "", expiresAt: "", affiliate: "" });
  const [shippingDrafts, setShippingDrafts] = useState<Record<string, { homeDeliveryFee: string; deskPickupFee: string }>>({});
  const [affiliateDrafts, setAffiliateDrafts] = useState<Record<string, { status: Affiliate["status"]; commissionRate: string; level: AffiliateLevel }>>({});
  const [couponDrafts, setCouponDrafts] = useState<Record<string, { code: string; adminNote: string }>>({});
  const [levelDrafts, setLevelDrafts] = useState<Record<AffiliateLevel, { commissionRate: string; referralBonus: string }> | null>(null);
  const [tierDrafts, setTierDrafts] = useState<Array<{ maxPrice: string; amount: string }> | null>(null);
  const [bannerDrafts, setBannerDrafts] = useState<Record<string, BannerFormState>>({});
  const [categoryDrafts, setCategoryDrafts] = useState<Record<string, { ar: string; fr: string; en: string; slug: string; image: string; isActive: boolean }>>({});
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [brandDrafts, setBrandDrafts] = useState<Record<string, { name: string; logo: string; isActive: boolean }>>({});
  const [editingBrandId, setEditingBrandId] = useState<string | null>(null);
  const [promoDrafts, setPromoDrafts] = useState<Record<string, { type: string; value: string; usageLimit: string; expiresAt: string; isActive: boolean; affiliate: string }>>({});
  const [voucherDrafts, setVoucherDrafts] = useState<Record<string, { code: string; pin: string }>>({});
  const [editingPromoId, setEditingPromoId] = useState<string | null>(null);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [orderFilters, setOrderFilters] = useState({
    status: "all",
    wilaya: "all",
    date: "",
    phone: "",
    orderNumber: "",
  });
  const [orderActionId, setOrderActionId] = useState<string | null>(null);
  const [cancelReasonModal, setCancelReasonModal] = useState<{ orderId: string; status: Order["status"]; orderNumber: string } | null>(null);
  const [cancelReasonInput, setCancelReasonInput] = useState("");
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [subAdminForm, setSubAdminForm] = useState<SubAdminFormState>(defaultSubAdminForm);
  const [subAdminDrafts, setSubAdminDrafts] = useState<Record<string, { permissions: AdminPermission[]; password: string }>>({});
  const [showManualOrderForm, setShowManualOrderForm] = useState(false);
  const [manualOrderForm, setManualOrderForm] = useState({
    fullName: "",
    phone: "",
    phone2: "",
    wilayaCode: "",
    commune: "",
    address: "",
    deliveryType: "HOME_DELIVERY" as "HOME_DELIVERY" | "DESK_PICKUP",
    promoCode: "",
    items: [{ productId: "", variantId: "", quantity: "1" }],
  });
  const [manualOrderSaving, setManualOrderSaving] = useState(false);
  const [promoSearch, setPromoSearch] = useState("");
  const [promoStatusFilter, setPromoStatusFilter] = useState("all");
  const [affiliateSearch, setAffiliateSearch] = useState("");
  const [affiliateStatusFilter, setAffiliateStatusFilter] = useState("all");
  const [commissionStatusFilter, setCommissionStatusFilter] = useState("all");
  const [withdrawalStatusFilter, setWithdrawalStatusFilter] = useState("all");
  const [couponStatusFilter, setCouponStatusFilter] = useState("PENDING");
  const [subAdminSearch, setSubAdminSearch] = useState("");
  const [bulkUploading, setBulkUploading] = useState(false);
  const [addImageUrl, setAddImageUrl] = useState("");

  const role = adminSession?.user.role;
  const userPermissions = adminSession?.user.permissions;
  const isSubAdmin = role === "SUB_ADMIN";
  const selectedProductCategory = useMemo(
    () => categories.find((category) => category._id === productForm.categoryId) ?? null,
    [categories, productForm.categoryId],
  );
  const selectedProductCategoryKind = productCategoryKind(selectedProductCategory);
  const filteredProductBrands = useMemo(
    () => brandsForCategory(brands, selectedProductCategory),
    [brands, selectedProductCategory],
  );

  const badges: Partial<Record<AdminPermission, number | undefined>> = {
    affiliates: notifications?.pendingAffiliates,
    withdrawals: notifications?.pendingWithdrawals,
    "coupon-requests": notifications?.pendingCouponRequests,
  };

  const links = ADMIN_PERMISSIONS.filter((permission) => !isSubAdmin || userPermissions?.includes(permission)).map((permission) => {
    const { href, labelKey } = permissionLinkMap[permission];
    return { href, label: translate(language, labelKey), badge: badges[permission] };
  });

  if (role === "SUPER_ADMIN") {
    links.push({ href: "/gestion/admins", label: translate(language, "adminAdminsTitle"), badge: undefined });
  }
  // Analytics is available to anyone with the dashboard permission
  if (!isSubAdmin || userPermissions?.includes("dashboard")) {
    links.push({ href: "/gestion/analytics", label: translate(language, "analyticsTitle"), badge: undefined });
  }
  // Customers tab — available to anyone with orders permission
  if (!isSubAdmin || userPermissions?.includes("orders")) {
    links.push({ href: "/gestion/customers", label: "العملاء", badge: undefined });
    links.push({ href: "/gestion/blacklist", label: language === "ar" ? "🚫 الحظر" : "🚫 Blacklist", badge: undefined });
  }
  // Finance tab — SUPER_ADMIN / ADMIN only
  if (!isSubAdmin) {
    links.push({ href: "/gestion/finance", label: language === "ar" ? "💰 مالية" : "💰 Finance", badge: undefined });
  }

  const loadAnalytics = async (period: string, from?: string, to?: string) => {
    setAnalyticsLoading(true);
    try {
      const data = await adminService.getAnalytics(token, period, from, to);
      setAnalyticsData(data);
    } catch {
      // silently fail — analytics tab shows empty state
    } finally {
      setAnalyticsLoading(false);
    }
  };

  const loadAll = async () => {
    setLoading(true);
    setErrorMessage("");
    try {
      const safe = <T,>(promise: Promise<T>, fallback: T): Promise<T> =>
        promise.catch((error: unknown) => {
          if (error instanceof ApiError && error.status === 403) {
            return fallback;
          }
          throw error;
        });

      const [
        statsData,
        productData,
        categoryData,
        brandData,
        bannerData,
        orderData,
        wilayaData,
        zrTerritoryData,
        promoData,
        affiliateData,
        commissionData,
        settingsData,
        withdrawalData,
        couponRequestData,
        notificationData,
        subAdminData,
      ] = await Promise.all([
        safe(adminService.getStats(token), null),
        adminService.getProducts(token),
        adminService.getCategories(),
        adminService.getBrands(),
        safe(adminService.getBanners(token), []),
        safe(adminService.getOrders(token, 0, 100), { orders: [], total: 0 } as { orders: Order[]; total: number }),
        adminService.getWilayas(),
        zrShippingService.getTerritories(),
        safe(adminService.getPromoCodes(token), []),
        safe(adminService.getAffiliates(token), []),
        safe(adminService.getCommissions(token), []),
        safe(adminService.getSettings(token), null),
        safe(adminService.getWithdrawals(token), []),
        safe(adminService.getCouponRequests(token), []),
        safe(adminService.getNotifications(token), null),
        role === "SUPER_ADMIN" ? safe(adminService.getAdmins(token), []) : Promise.resolve([]),
      ]);

      setStats(statsData);
      setProducts(productData);
      setCategories(categoryData);
      setBrands(brandData);
      setBanners(bannerData);
      const orderResult = orderData as { orders: Order[]; total: number };
      setOrders(orderResult.orders ?? []);
      setOrdersTotal(orderResult.total ?? 0);
      setWilayas(wilayaData);
      setZrTerritories(zrTerritoryData);
      setPromos(promoData);
      setAffiliates(affiliateData);
      setCommissions(commissionData);
      setSettings(settingsData);
      setWithdrawals(withdrawalData);
      setCouponRequests(couponRequestData);
      setNotifications(notificationData);
      setSubAdmins(subAdminData);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to load admin data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      void loadAll();
    }
  }, [token]);

  const selectedOrderEditZrTerritories = useMemo(
    () => orderEditDraft?.customer.wilayaCode
      ? zrTerritories.filter((territory) => territory.wilayaCode === orderEditDraft.customer.wilayaCode)
      : [],
    [orderEditDraft?.customer.wilayaCode, zrTerritories],
  );

  const selectedOrderEditTerritory = useMemo(
    () => orderEditDraft?.zrTerritoryId
      ? selectedOrderEditZrTerritories.find((territory) => territory.id === orderEditDraft.zrTerritoryId) ?? null
      : null,
    [orderEditDraft?.zrTerritoryId, selectedOrderEditZrTerritories],
  );

  const orderReplacementProducts = useMemo(
    () => products
      .filter((product) => product.status === "ACTIVE" && product.variants.some((variant) => variant.stock > 0))
      .sort((a, b) => getLocalizedText(a.name, language).localeCompare(getLocalizedText(b.name, language))),
    [language, products],
  );

  const getOrderVariantLabel = (variant: ProductVariant) =>
    [variant.ram, variant.storage, variant.color].filter(Boolean).join(" / ") || variant.sku || "Default";

  const getOrderVariantOptionLabel = (variant: ProductVariant) =>
    `${getOrderVariantLabel(variant)} - ${formatCurrency(variant.price, language)} - stock ${variant.stock}`;

  const pickOrderVariant = (product: Product, variantId?: string) =>
    product.variants.find((variant) => variant._id === variantId) ??
    product.variants.find((variant) => variant.stock > 0) ??
    product.variants[0] ??
    null;

  const applyOrderItemProduct = (itemIndex: number, productId: string, preferredVariantId?: string) => {
    const product = products.find((entry) => entry._id === productId);
    if (!product) {
      return;
    }

    const variant = pickOrderVariant(product, preferredVariantId);
    if (!variant) {
      pushToast(language === "ar" ? "هذا المنتج لا يحتوي على خيار بيع صالح" : "This product has no sellable variant", "error");
      return;
    }

    setOrderEditDraft((current) => current ? {
      ...current,
      items: current.items.map((entry, index) => index === itemIndex ? {
        ...entry,
        productId: product._id,
        variantId: variant._id,
        productSlug: product.slug,
        variantLabel: getOrderVariantLabel(variant),
        unitPrice: String(variant.price),
        image: variant.images[0] || product.images[0] || entry.image,
        productName: {
          ar: product.name.ar ?? product.name.en ?? product.name.fr ?? "",
          fr: product.name.fr ?? product.name.en ?? product.name.ar ?? "",
          en: product.name.en ?? product.name.fr ?? product.name.ar ?? "",
        },
      } : entry),
    } : current);
  };

  const addOrderEditItem = () => {
    const product = orderReplacementProducts[0];
    if (!product) {
      pushToast(language === "ar" ? "لا يوجد منتج متاح لإضافته" : "No available product to add", "error");
      return;
    }

    const variant = pickOrderVariant(product);
    if (!variant) {
      pushToast(language === "ar" ? "هذا المنتج لا يحتوي على خيار بيع صالح" : "This product has no sellable variant", "error");
      return;
    }

    setOrderEditDraft((current) => current ? {
      ...current,
      items: [
        ...current.items,
        {
          productId: product._id,
          variantId: variant._id,
          productSlug: product.slug,
          variantLabel: getOrderVariantLabel(variant),
          quantity: "1",
          unitPrice: String(variant.price),
          image: variant.images[0] || product.images[0],
          productName: {
            ar: product.name.ar ?? product.name.en ?? product.name.fr ?? "",
            fr: product.name.fr ?? product.name.en ?? product.name.ar ?? "",
            en: product.name.en ?? product.name.fr ?? product.name.ar ?? "",
          },
        },
      ],
    } : current);
  };

  const removeOrderEditItem = (itemIndex: number) => {
    setOrderEditDraft((current) => current && current.items.length > 1 ? {
      ...current,
      items: current.items.filter((_, index) => index !== itemIndex),
    } : current);
  };

  useEffect(() => {
    if (!orderEditDraft?.customer.wilayaCode || !orderEditDraft.customer.commune.trim() || orderEditDraft.zrTerritoryId) {
      return;
    }

    const match = zrTerritories.find((territory) =>
      territory.wilayaCode === orderEditDraft.customer.wilayaCode &&
      matchesZrTerritoryName(territory, orderEditDraft.customer.commune),
    );

    if (!match) {
      return;
    }

    setOrderEditDraft((current) => current ? {
      ...current,
      zrTerritoryId: match.id,
      customer: {
        ...current.customer,
        commune: match.name,
      },
    } : current);
  }, [orderEditDraft?.customer.commune, orderEditDraft?.customer.wilayaCode, orderEditDraft?.zrTerritoryId, zrTerritories]);

  // Real-time order status updates via Server-Sent Events
  useEffect(() => {
    if (!token) return;
    const es = new EventSource(sseUrl("/api/admin/events", token));
    es.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data) as { type: string; orderId: string; status: string };
        if (payload.type === "order:status") {
          setOrders((prev) =>
            prev.map((o) => (o._id === payload.orderId ? { ...o, status: payload.status as import("@/types").OrderStatus } : o)),
          );
        }
      } catch { /* ignore malformed events */ }
    };
    return () => es.close();
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  // Load analytics data when navigating to analytics tab
  useEffect(() => {
    if (token && tab === "analytics") {
      void loadAnalytics(analyticsPeriod, analyticsFrom || undefined, analyticsTo || undefined);
    }
  }, [tab, token]); // eslint-disable-line react-hooks/exhaustive-deps

  // Load blacklist when navigating to blacklist tab
  useEffect(() => {
    if (token && tab === "blacklist") {
      adminService.getBlacklist(token).then(setBlacklist).catch(() => undefined);
    }
  }, [tab, token]); // eslint-disable-line react-hooks/exhaustive-deps

  // Load ZR status when navigating to orders tab
  useEffect(() => {
    if (token && tab === "orders") {
      adminService.getZRStatus(token)
        .then(setZrStatus)
        .catch(() => setZrStatus({ configured: false, webhookUrl: "", webhooks: [] }));
    }
  }, [tab, token]); // eslint-disable-line react-hooks/exhaustive-deps


  // Load customers when navigating to customers tab
  useEffect(() => {
    if (token && tab === "customers" && customers.length === 0) {
      adminService.getCustomers(token)
        .then(setCustomers)
        .catch(() => setCustomers([]));
    }
  }, [tab, token]); // eslint-disable-line react-hooks/exhaustive-deps

  // Load finance data when navigating to finance or orders tab
  useEffect(() => {
    if (token && tab === "finance") {
      void Promise.all([
        adminService.getExpenses(token),
        adminService.getDebts(token),
        adminService.getStockPurchases(token),
        adminService.getStoreSales(token),
      ]).then(([exp, dbt, sp, ss]) => {
        setExpenses(exp);
        setDebts(dbt);
        setStockPurchases(sp);
        setStoreSales(ss);
      }).catch(() => undefined);
    }
    if (token && tab === "orders" && storeSales.length === 0) {
      void adminService.getStoreSales(token).then(setStoreSales).catch(() => undefined);
    }
  }, [tab, token]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setShippingDrafts(
      Object.fromEntries(
        wilayas.map((wilaya) => [
          wilaya._id,
          {
            homeDeliveryFee: String(wilaya.homeDeliveryFee),
            deskPickupFee: String(wilaya.deskPickupFee),
          },
        ]),
      ),
    );
  }, [wilayas]);

  useEffect(() => {
    setAffiliateDrafts(
      Object.fromEntries(
        affiliates.map((affiliate) => [
          affiliate._id,
          {
            status: affiliate.status,
            commissionRate: String(affiliate.commissionRate),
            level: affiliate.level || "BRONZE",
          },
        ]),
      ),
    );
  }, [affiliates]);

  useEffect(() => {
    setSubAdminDrafts(
      Object.fromEntries(
        subAdmins.map((subAdmin) => [
          subAdmin._id,
          {
            permissions: subAdmin.permissions,
            password: "",
          },
        ]),
      ),
    );
  }, [subAdmins]);

  useEffect(() => {
    setCouponDrafts(
      Object.fromEntries(
        couponRequests.map((request) => [
          request._id,
          {
            code: request.desiredCode || "",
            adminNote: request.adminNote || "",
          },
        ]),
      ),
    );
  }, [couponRequests]);

  useEffect(() => {
    if (!settings) {
      return;
    }
    setLevelDrafts(
      Object.fromEntries(
        affiliateLevelOrder.map((level) => [
          level,
          {
            commissionRate: String(settings.affiliateLevels?.[level]?.commissionRate ?? 0),
            referralBonus: String(settings.affiliateLevels?.[level]?.referralBonus ?? 0),
          },
        ]),
      ) as Record<AffiliateLevel, { commissionRate: string; referralBonus: string }>,
    );
    const defaultTiers = [
      { maxPrice: "20000", amount: "500" },
      { maxPrice: "28500", amount: "750" },
      { maxPrice: "35000", amount: "1000" },
      { maxPrice: "45000", amount: "1250" },
      { maxPrice: "55000", amount: "1500" },
      { maxPrice: "", amount: "2000" },
    ];
    setTierDrafts(
      settings.commissionTiers && settings.commissionTiers.length > 0
        ? settings.commissionTiers.map((t) => ({ maxPrice: t.maxPrice != null ? String(t.maxPrice) : "", amount: String(t.amount) }))
        : defaultTiers,
    );
  }, [settings]);

  useEffect(() => {
    setBannerDrafts(
      Object.fromEntries(
        banners.map((banner) => [
          banner._id,
          {
            titleAr: banner.title.ar,
            titleFr: banner.title.fr,
            titleEn: banner.title.en,
            image: banner.image,
            link: banner.link || "",
            priority: String(banner.priority),
            isActive: banner.isActive,
          },
        ]),
      ),
    );
  }, [banners]);

  useEffect(() => {
    setCategoryDrafts(
      Object.fromEntries(
        categories.map((category) => [
          category._id,
          {
            ar: category.name.ar,
            fr: category.name.fr,
            en: category.name.en,
            slug: category.slug,
            image: category.image || "",
            isActive: category.isActive,
          },
        ]),
      ),
    );
  }, [categories]);

  useEffect(() => {
    setBrandDrafts(
      Object.fromEntries(
        brands.map((brand) => [
          brand._id,
          {
            name: brand.name,
            logo: brand.logo || "",
            isActive: brand.isActive,
          },
        ]),
      ),
    );
  }, [brands]);

  useEffect(() => {
    setPromoDrafts(
      Object.fromEntries(
        promos.map((promo) => [
          promo._id,
          {
            type: promo.type,
            value: String(promo.value),
            usageLimit: promo.usageLimit ? String(promo.usageLimit) : "",
            expiresAt: promo.expiresAt ? promo.expiresAt.slice(0, 10) : "",
            isActive: promo.isActive,
            affiliate: typeof promo.affiliate === "string" ? promo.affiliate : promo.affiliate?._id || "",
          },
        ]),
      ),
    );
  }, [promos]);

  const ordersById = useMemo(() => new Map(orders.map((order) => [order._id, order])), [orders]);
  const orderSummaryCards = useMemo(
    () => [
      {
        key: "all",
        label: translate(language, "orders"),
        count: orders.length,
        icon: BarChart3,
        tone: "bg-slate-950 text-white",
      },
      {
        key: "AWAITING_CALL_CONFIRMATION",
        label: translate(language, "status_AWAITING_CALL_CONFIRMATION"),
        count: orders.filter((order) => order.status === "AWAITING_CALL_CONFIRMATION" || order.status === "PENDING_AI_CONFIRMATION").length,
        icon: Phone,
        tone: "bg-amber-100 text-amber-700",
      },
      {
        key: "CONFIRMED",
        label: translate(language, "status_CONFIRMED"),
        count: orders.filter((order) => order.status === "CONFIRMED").length,
        icon: Check,
        tone: "bg-emerald-100 text-emerald-700",
      },
      {
        key: "PROCESSING",
        label: translate(language, "status_PROCESSING"),
        count: orders.filter((order) => order.status === "PROCESSING").length,
        icon: Store,
        tone: "bg-sky-100 text-sky-700",
      },
      {
        key: "SHIPPED",
        label: translate(language, "status_SHIPPED"),
        count: orders.filter((order) => order.status === "SHIPPED").length,
        icon: Truck,
        tone: "bg-violet-100 text-violet-700",
      },
      {
        key: "DELIVERED",
        label: translate(language, "status_DELIVERED"),
        count: orders.filter((order) => order.status === "DELIVERED" || order.status === "PICKED_UP").length,
        icon: Shield,
        tone: "bg-emerald-100 text-emerald-700",
      },
    ],
    [language, orders],
  );
  const filteredOrders = useMemo(() => {
    return orders
      .filter((order) => {
      const wilayaLabel =
        typeof order.customer.wilaya === "string"
          ? order.customer.wilaya
          : language === "ar"
            ? order.customer.wilaya.name.ar
            : language === "fr"
              ? order.customer.wilaya.name.fr
              : order.customer.wilaya.name.en;

      return (
        (orderFilters.status === "all" ||
          (orderFilters.status === "AWAITING_CALL_CONFIRMATION"
            ? order.status === "AWAITING_CALL_CONFIRMATION" || order.status === "PENDING_AI_CONFIRMATION"
            : order.status === orderFilters.status)) &&
        (orderFilters.wilaya === "all" || wilayaLabel === orderFilters.wilaya) &&
        (!orderFilters.phone || order.customer.phone.includes(orderFilters.phone)) &&
        (!orderFilters.date || order.createdAt.slice(0, 10) >= orderFilters.date) &&
        (!orderFilters.orderNumber || order.orderNumber.toLowerCase().includes(orderFilters.orderNumber.toLowerCase()))
      );
      })
      .sort((left, right) => {
        const leftPriority = orderStatusPriority.get(left.status) ?? 99;
        const rightPriority = orderStatusPriority.get(right.status) ?? 99;
        if (leftPriority !== rightPriority) {
          return leftPriority - rightPriority;
        }
        return new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime();
      });
  }, [language, orderFilters, orders]);

  if (loading) {
    return <LoadingState label={translate(language, "loading")} />;
  }

  if (errorMessage) {
    return (
      <DashboardShell
        title={translate(language, "dashboard")}
        description={translate(language, "authAdminDescription")}
        links={links}
        onLogout={() => setAdminSession(null)}
      >
        <EmptyState
          title={translate(language, "adminDataLoadErrorTitle")}
          description={errorMessage}
          action={
            <button onClick={() => void loadAll()} className="primary-button">
              {translate(language, "adminRetry")}
            </button>
          }
        />
      </DashboardShell>
    );
  }

  const startEditProduct = (product: Product) => {
    setEditingProductId(product._id);
    setTimeout(() => document.getElementById("add-product-form-top")?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
    setProductForm({
      nameAr: product.name.ar,
      nameFr: product.name.fr,
      nameEn: product.name.en,
      descriptionAr: product.description.ar,
      descriptionFr: product.description.fr,
      descriptionEn: product.description.en,
      slug: product.slug,
      categoryId: typeof product.category === "string" ? product.category : product.category._id,
      brandId: typeof product.brand === "string" ? product.brand : product.brand._id,
      images: product.images.length > 0 ? product.images : [""],
      videoUrl: product.videoUrl || "",
      basePrice: String(product.basePrice),
      discountPrice: product.discountPrice ? String(product.discountPrice) : "",
      purchasePrice: product.purchasePrice ? String(product.purchasePrice) : "",
      stock: String(product.stock),
      condition: product.condition || "NEW",
      adminNote: product.adminNote || "",
      isFeatured: product.isFeatured ?? false,
      isSoldOut: product.isSoldOut ?? false,
      localPickupOnly: product.localPickupOnly ?? false,
      affiliateEnabled: product.affiliateEnabled,
      excludeFromProfits: product.excludeFromProfits ?? false,
      commissionType: product.commissionType,
      commissionValue: product.commissionValue ? String(product.commissionValue) : "",
      specifications: Object.entries(product.specifications ?? {}).length > 0
        ? Object.entries(product.specifications ?? {}).map(([key, value]) => ({ key, value }))
        : [{ key: "", value: "" }],
    });
    setVariantDrafts(
      product.variants.length > 0
        ? product.variants.map((variant) => ({
            ram: variant.ram || "",
            storage: variant.storage || "",
            color: variant.color || "",
            price: String(variant.price),
            stock: String(variant.stock),
          }))
        : [{ ...defaultVariantDraft }],
    );
  };

  const cancelEditProduct = () => {
    setEditingProductId(null);
    setProductForm(defaultProductForm);
    setVariantDrafts([{ ...defaultVariantDraft }]);
    setShowAddProductForm(false);
  };

  const updateProductCategory = (categoryId: string) => {
    const nextCategory = categories.find((category) => category._id === categoryId) ?? null;
    const nextBrands = brandsForCategory(brands, nextCategory);
    const keepCurrentBrand = nextBrands.some((brand) => brand._id === productForm.brandId);
    const categoryKind = productCategoryKind(nextCategory);

    setProductForm((current) => ({
      ...current,
      categoryId,
      brandId: keepCurrentBrand ? current.brandId : (nextBrands.length === 1 ? nextBrands[0]._id : ""),
      condition: categoryKind === "software" ? "NEW" : current.condition,
      stock: categoryKind === "software" && current.stock === "1" ? "999" : current.stock,
      specifications: categoryKind === "software" && current.specifications.length === 1 && !current.specifications[0].key && !current.specifications[0].value
        ? [
          { key: "نوع البرنامج", value: "Logiciel de gestion" },
          { key: "النشاط المناسب", value: "Fast Food / Restaurant / Magasin" },
          { key: "طريقة التنصيب", value: "Installation locale ou Cloud" },
          { key: "الدعم", value: "شرح ومتابعة بعد التنصيب" },
          { key: "", value: "" },
        ]
        : current.specifications,
    }));
  };

  const createQuickProductBrand = async () => {
    const name = quickProductBrandName.trim();
    if (!name) {
      pushToast(language === "ar" ? "اكتب اسم الماركة أولاً" : "Add the brand name first", "error");
      return;
    }

    const existing = brands.find((brand) => normalizeAdminChoice(brand.name) === normalizeAdminChoice(name));
    if (existing) {
      setProductForm((current) => ({ ...current, brandId: existing._id }));
      setQuickProductBrandName("");
      pushToast(language === "ar" ? "الماركة موجودة وتم اختيارها" : "Brand exists and was selected", "success");
      return;
    }

    setQuickProductBrandSaving(true);
    try {
      const created = await adminService.createBrand(token, {
        name,
        logo: selectedProductCategoryKind === "software" ? "https://www.google.com/s2/favicons?domain=microsoft.com&sz=128" : "",
        isActive: true,
      });
      setBrands((current) => [...current, created]);
      setProductForm((current) => ({ ...current, brandId: created._id }));
      setQuickProductBrandName("");
      pushToast(language === "ar" ? "تم إنشاء الماركة واختيارها" : "Brand created and selected", "success");
    } catch (error) {
      pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error");
    } finally {
      setQuickProductBrandSaving(false);
    }
  };

  const submitProduct = async (event: React.FormEvent) => {
    event.preventDefault();
    const images = productForm.images.map((image) => image.trim()).filter(Boolean);
    if (images.length === 0) {
      pushToast(translate(language, "adminActionError"), "error");
      return;
    }

    const slug = productForm.slug.trim() || slugify(productForm.nameEn || productForm.nameFr || productForm.nameAr);
    const filledDrafts = variantDrafts.filter((draft) => draft.ram || draft.storage || draft.color || draft.price || draft.stock);
    const variantSource = filledDrafts.length > 0 ? filledDrafts : [defaultVariantDraft];
    const basePayload = {
      name: { ar: productForm.nameAr, fr: productForm.nameFr, en: productForm.nameEn },
      description: { ar: productForm.descriptionAr, fr: productForm.descriptionFr, en: productForm.descriptionEn },
      slug,
      category: productForm.categoryId,
      brand: productForm.brandId,
      images,
      basePrice: Number(productForm.basePrice),
      discountPrice: productForm.discountPrice ? Number(productForm.discountPrice) : undefined,
      purchasePrice: productForm.purchasePrice ? Number(productForm.purchasePrice) : undefined,
      videoUrl: productForm.videoUrl.trim() || undefined,
      specifications: Object.fromEntries(
        productForm.specifications
          .map((spec) => ({ key: spec.key.trim(), value: spec.value.trim() }))
          .filter((spec) => spec.key && spec.value)
          .map((spec) => [spec.key, spec.value]),
      ),
      stock: Number(productForm.stock),
      condition: productForm.condition,
      adminNote: productForm.adminNote.trim() || undefined,
      status: "ACTIVE",
      isFeatured: productForm.isFeatured,
      isSoldOut: productForm.isSoldOut,
      localPickupOnly: productForm.localPickupOnly,
      affiliateEnabled: productForm.affiliateEnabled,
      excludeFromProfits: productForm.excludeFromProfits,
      isEuropean: (productForm as { isEuropean?: boolean }).isEuropean ?? false,
      commissionType: productForm.commissionType,
      commissionValue: Number(productForm.commissionValue || 0),
      variants: variantSource.map((draft, index) => ({
        sku: `${slug}-${String(index + 1).padStart(3, "0")}`,
        ram: draft.ram || undefined,
        storage: draft.storage || undefined,
        color: draft.color || undefined,
        price: Number(draft.price || productForm.basePrice),
        stock: Number(draft.stock || productForm.stock),
        images,
      })),
    };

    try {
      if (editingProductId) {
        await adminService.updateProduct(token, editingProductId, basePayload);
        cancelEditProduct();
      } else {
        await adminService.createProduct(token, basePayload);
        setProductForm(defaultProductForm);
        setVariantDrafts([{ ...defaultVariantDraft }]);
        setShowAddProductForm(false);
      }
      await loadAll();
    } catch (error) {
      pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error");
    }
  };

  const updateProductImage = (index: number, url: string) => {
    setProductForm((current) => ({
      ...current,
      images: current.images.map((image, imageIndex) => (imageIndex === index ? url : image)),
    }));
  };

  const addProductImage = () => {
    setProductForm((current) => ({ ...current, images: [...current.images, ""] }));
  };

  const removeProductImage = (index: number) => {
    setProductForm((current) => ({
      ...current,
      images: current.images.length > 1 ? current.images.filter((_, imageIndex) => imageIndex !== index) : current.images,
    }));
  };

  const setCoverImage = (index: number) => {
    setProductForm((current) => {
      const next = [...current.images];
      const [picked] = next.splice(index, 1);
      return { ...current, images: [picked, ...next] };
    });
  };

  const moveProductImage = (index: number, direction: -1 | 1) => {
    setProductForm((current) => {
      const next = [...current.images];
      const target = index + direction;
      if (target < 0 || target >= next.length) return current;
      [next[index], next[target]] = [next[target], next[index]];
      return { ...current, images: next };
    });
  };

  const commitAddImageUrl = () => {
    const url = addImageUrl.trim();
    if (!url) return;
    setProductForm((c) => ({ ...c, images: [...c.images.filter(Boolean), url] }));
    setAddImageUrl("");
  };
  const handleBulkUpload = async (files: FileList) => {
    if (!files.length) return;
    setBulkUploading(true);
    try {
      const result = await adminService.uploadImages(token, Array.from(files));
      setProductForm((current) => ({
        ...current,
        images: [...current.images.filter(Boolean), ...result.urls],
      }));
      pushToast(translate(language, "adminImageUploadSuccess"), "success");
    } catch (error) {
      pushToast(error instanceof ApiError ? error.message : translate(language, "adminImageUploadError"), "error");
    } finally {
      setBulkUploading(false);
    }
  };

  const updateProductSpec = (index: number, patch: Partial<{ key: string; value: string }>) => {
    setProductForm((current) => ({
      ...current,
      specifications: current.specifications.map((spec, specIndex) => (specIndex === index ? { ...spec, ...patch } : spec)),
    }));
  };

  const addProductSpec = () => {
    setProductForm((current) => ({ ...current, specifications: [...current.specifications, { key: "", value: "" }] }));
  };

  const applyPcBuilder = () => {
    const cpu = `${pcBuilder.cpuBrand} ${pcBuilder.cpuModel}`.trim();
    const storage = `${pcBuilder.storageSize} ${pcBuilder.storageType}`;
    const screen = `${pcBuilder.screenSize} ${pcBuilder.screenRes}`;
    const specs = [
      { key: "المعالج", value: cpu },
      { key: "الجيل", value: pcBuilder.cpuGen },
      { key: "الرام", value: pcBuilder.ram },
      { key: "التخزين", value: storage },
      { key: "الشاشة", value: screen },
      { key: "كرت الشاشة", value: pcBuilder.gpu },
      { key: "نظام التشغيل", value: pcBuilder.os },
      { key: "البطارية", value: pcBuilder.battery },
    ].filter((s) => s.value.trim());

    // Auto-generate descriptions if fields are empty
    const descAr = `لابتوب بمعالج ${cpu} الجيل ${pcBuilder.cpuGen}، ذاكرة رام ${pcBuilder.ram}، تخزين ${storage}، شاشة ${screen}. نظام التشغيل: ${pcBuilder.os}. حالة البطارية: ${pcBuilder.battery}.`;
    const descFr = `Ordinateur portable avec processeur ${cpu} ${pcBuilder.cpuGen}, ${pcBuilder.ram} de RAM, stockage ${storage}, écran ${screen}. Système: ${pcBuilder.os}. Batterie: ${pcBuilder.battery}.`;
    const descEn = `Laptop with ${cpu} ${pcBuilder.cpuGen} processor, ${pcBuilder.ram} RAM, ${storage} storage, ${screen} screen. OS: ${pcBuilder.os}. Battery: ${pcBuilder.battery}.`;

    setProductForm((current) => ({
      ...current,
      specifications: specs,
      descriptionAr: current.descriptionAr.trim() || descAr,
      descriptionFr: current.descriptionFr.trim() || descFr,
      descriptionEn: current.descriptionEn.trim() || descEn,
    }));
    setPcBuilder((b) => ({ ...b, open: false }));
  };

  const removeProductSpec = (index: number) => {
    setProductForm((current) => ({
      ...current,
      specifications: current.specifications.length > 1 ? current.specifications.filter((_, specIndex) => specIndex !== index) : current.specifications,
    }));
  };

  const updateVariantDraft = (index: number, patch: Partial<VariantDraft>) => {
    setVariantDrafts((current) => current.map((draft, draftIndex) => (draftIndex === index ? { ...draft, ...patch } : draft)));
  };

  const renderAnalytics = () => {
    const periods = [
      { value: "today", label: translate(language, "analyticsToday") },
      { value: "7d", label: translate(language, "analytics7d") },
      { value: "30d", label: translate(language, "analytics30d") },
      { value: "custom", label: translate(language, "analyticsCustom") },
    ] as const;
    const handlePeriodChange = (value: string) => {
      setAnalyticsPeriod(value);
      if (value !== "custom") {
        void loadAnalytics(value);
      }
    };

    const handleCustomApply = () => {
      if (analyticsFrom && analyticsTo) {
        void loadAnalytics("custom", analyticsFrom, analyticsTo);
      }
    };

    const data = analyticsData;
    const isAr = language === "ar";

    const exportCsv = () => {
      if (!data) return;
      const rows = [
        ["Metric", "Value"],
        ["Visitors", String(data.totalVisitors)],
        ["Today Visitors", String(data.todayVisitors)],
        ["Product Views", String(data.productViews)],
        ["Total Orders", String(data.ordersCount)],
        ["Revenue (DZD)", String(data.revenueTotal)],
        ["Conversion Rate", String(data.conversionRate)],
      ];
      const csv = rows.map((r) => r.join(",")).join("\n");
      const blob = new Blob([csv], { type: "text/csv" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `analytics-${analyticsPeriod}-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    };

    const generateInsights = (): { type: "success" | "warning" | "danger" | "info"; icon: string; text: string }[] => {
      if (!data) return [];
      const ins: { type: "success" | "warning" | "danger" | "info"; icon: string; text: string }[] = [];
      if (data.conversionRate < 0.5 && data.totalVisitors > 20) {
        ins.push({ type: "danger", icon: "⚠️", text: isAr ? `معدل التحويل منخفض جداً (${data.conversionRate}%) — ارفع جودة الصور وراجع الأسعار` : `Conversion très faible (${data.conversionRate}%) — améliorez photos & prix` });
      } else if (data.conversionRate >= 3) {
        ins.push({ type: "success", icon: "🏆", text: isAr ? `معدل تحويل ممتاز ${data.conversionRate}%! منتجاتك تبيع بشكل رائع` : `Conversion excellente ${data.conversionRate}% ! Vos produits se vendent très bien` });
      }
      const deadProducts = (data.conversionByProduct ?? []).filter(p => p.views >= 15 && p.orders === 0);
      if (deadProducts.length > 0) {
        ins.push({ type: "warning", icon: "👁", text: isAr ? `${deadProducts.length} منتج يحصل على مشاهدات كثيرة بدون طلبات — راجع السعر والصور` : `${deadProducts.length} produit(s) avec vues mais 0 ventes → réviser prix/photos` });
      }
      if (data.ordersByHour && data.ordersByHour.some(v => v > 0)) {
        const peak = data.ordersByHour.indexOf(Math.max(...data.ordersByHour));
        const peakCount = Math.max(...data.ordersByHour);
        if (peakCount > 0) ins.push({ type: "info", icon: "⏰", text: isAr ? `ساعة الذروة ${peak}:00 — أطلق عروضك وإعلاناتك في هذا الوقت لتحقيق أكبر المبيعات` : `Pic d'activité: ${peak}h00 — lancez vos promotions & publicités à ce moment` });
      }
      if (data.revenueByWilaya?.[0]) ins.push({ type: "info", icon: "📍", text: isAr ? `أفضل ولاية: ${data.revenueByWilaya[0].name} — ركز حملاتك الإعلانية هناك` : `Wilaya n°1: ${data.revenueByWilaya[0].name} — concentrez vos campagnes là-bas` });
      if ((data.avgOrderValue ?? 0) > 0) ins.push({ type: "info", icon: "💡", text: isAr ? `متوسط قيمة الطلب ${formatCurrency(Math.round(data.avgOrderValue ?? 0), language)} — ارفعه بعروض الشراء المزدوج أو الإكسسوارات` : `Panier moyen: ${formatCurrency(Math.round(data.avgOrderValue ?? 0), language)} — augmentez avec des offres groupées` });
      if (data.lastHourVisitors > 5) ins.push({ type: "info", icon: "🔴", text: isAr ? `${data.lastHourVisitors} زائر في الساعة الأخيرة — المتجر نشط الآن` : `${data.lastHourVisitors} visiteurs cette heure — le store est actif maintenant` });
      return ins;
    };
    const insights = generateInsights();
    const insightStyle: Record<string, string> = {
      success: "border-emerald-200 bg-emerald-50 text-emerald-900",
      warning: "border-amber-200 bg-amber-50 text-amber-900",
      danger: "border-rose-200 bg-rose-50 text-rose-900",
      info: "border-sky-200 bg-sky-50 text-sky-900",
    };

    const statusAr: Record<string, string> = {
      PENDING_AI_CONFIRMATION: "انتظار AI", AWAITING_CALL_CONFIRMATION: "انتظار مكالمة",
      CONFIRMED: "مؤكد", PROCESSING: "جاري", SHIPPED: "شُحن",
      DELIVERED: "مُسلَّم", PICKED_UP: "استُلم", CANCELLED: "ملغى",
      RETURNED: "مُرجع", FAILED: "فشل",
    };
    const statusDot: Record<string, string> = {
      PENDING_AI_CONFIRMATION: "bg-slate-400", AWAITING_CALL_CONFIRMATION: "bg-amber-400",
      CONFIRMED: "bg-sky-500", PROCESSING: "bg-blue-500", SHIPPED: "bg-violet-500",
      DELIVERED: "bg-emerald-500", PICKED_UP: "bg-teal-500",
      CANCELLED: "bg-rose-500", RETURNED: "bg-orange-500", FAILED: "bg-red-500",
    };

    return (
      <div className="space-y-5">

        {/* ── PERIOD SELECTOR BAR ── */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-5 py-3.5 shadow-sm">
          <div className="flex items-center gap-2.5">
            <div className="grid h-8 w-8 place-items-center rounded-lg bg-indigo-100">
              <BarChart3 className="h-4 w-4 text-indigo-600" />
            </div>
            <span className="font-black text-slate-900">{isAr ? "لوحة الإحصائيات" : "Tableau Analytics"}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-0.5 rounded-xl border border-slate-200 bg-slate-50 p-1">
              {periods.map((p) => (
                <button
                  key={p.value}
                  type="button"
                  onClick={() => handlePeriodChange(p.value)}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${analyticsPeriod === p.value ? "bg-slate-950 text-white shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            {data && (
              <button type="button" onClick={exportCsv} className="ghost-button gap-1.5 px-3 py-2 text-xs">
                <Download className="h-3.5 w-3.5" />
                CSV
              </button>
            )}
          </div>
        </div>

        {/* Custom date range */}
        {analyticsPeriod === "custom" && (
          <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-sm">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-500">{translate(language, "analyticsFrom")}</label>
              <input type="date" value={analyticsFrom} onChange={(e) => setAnalyticsFrom(e.target.value)} className="field-input" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-500">{translate(language, "analyticsTo")}</label>
              <input type="date" value={analyticsTo} onChange={(e) => setAnalyticsTo(e.target.value)} className="field-input" />
            </div>
            <button type="button" onClick={handleCustomApply} disabled={!analyticsFrom || !analyticsTo} className="primary-button">
              {isAr ? "تطبيق" : "Appliquer"}
            </button>
          </div>
        )}

        {analyticsLoading ? (
          <div className="flex flex-col items-center justify-center gap-4 py-28">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
            <div className="text-sm font-medium text-slate-500">{translate(language, "analyticsLoading")}</div>
          </div>
        ) : !data ? (
          <EmptyState title={translate(language, "analyticsNoData")} description="" />
        ) : (
          <>
            {/* ── KPI HERO CARDS ── */}
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              {/* Visitors */}
              <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-sky-500 to-sky-600 p-5 text-white shadow-lg shadow-sky-100">
                <div className="absolute -end-5 -top-5 h-24 w-24 rounded-full bg-white/10" />
                <div className="relative">
                  <div className="flex items-center gap-2 opacity-90">
                    <Users className="h-4 w-4" />
                    <span className="text-[11px] font-black uppercase tracking-wider">{isAr ? "الزوار" : "Visiteurs"}</span>
                  </div>
                  <div className="mt-2 text-3xl font-black tabular-nums">{data.totalVisitors.toLocaleString()}</div>
                  <div className="mt-1 text-sm opacity-75">{data.todayVisitors} {isAr ? "اليوم" : "auj."}</div>
                  {data.lastHourVisitors > 0 && (
                    <div className="mt-2 inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-bold">
                      🔴 {data.lastHourVisitors} {isAr ? "آخر ساعة" : "/ heure"}
                    </div>
                  )}
                </div>
              </div>
              {/* Product Views */}
              <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-500 to-indigo-600 p-5 text-white shadow-lg shadow-indigo-100">
                <div className="absolute -end-5 -top-5 h-24 w-24 rounded-full bg-white/10" />
                <div className="relative">
                  <div className="flex items-center gap-2 opacity-90">
                    <BarChart3 className="h-4 w-4" />
                    <span className="text-[11px] font-black uppercase tracking-wider">{isAr ? "مشاهدات" : "Vues produits"}</span>
                  </div>
                  <div className="mt-2 text-3xl font-black tabular-nums">{data.productViews.toLocaleString()}</div>
                  <div className="mt-1 text-sm opacity-75">{isAr ? "مشاهدة منتج" : "vues de produits"}</div>
                </div>
              </div>
              {/* Orders */}
              <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 p-5 text-white shadow-lg shadow-amber-100">
                <div className="absolute -end-5 -top-5 h-24 w-24 rounded-full bg-white/10" />
                <div className="relative">
                  <div className="flex items-center gap-2 opacity-90">
                    <ShoppingCart className="h-4 w-4" />
                    <span className="text-[11px] font-black uppercase tracking-wider">{isAr ? "الطلبات" : "Commandes"}</span>
                  </div>
                  <div className="mt-2 text-3xl font-black tabular-nums">{data.ordersCount.toLocaleString()}</div>
                  <div className="mt-1 text-sm opacity-75">{data.lastHourOrders} {isAr ? "آخر ساعة" : "/ dernière heure"}</div>
                  <div className="mt-2 inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-bold">
                    📈 {data.conversionRate}% {isAr ? "تحويل" : "conv."}
                  </div>
                </div>
              </div>
              {/* Revenue */}
              <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-600 p-5 text-white shadow-lg shadow-emerald-100">
                <div className="absolute -end-5 -top-5 h-24 w-24 rounded-full bg-white/10" />
                <div className="relative">
                  <div className="flex items-center gap-2 opacity-90">
                    <Wallet className="h-4 w-4" />
                    <span className="text-[11px] font-black uppercase tracking-wider">{isAr ? "الإيرادات" : "Revenus"}</span>
                  </div>
                  <div className="mt-2 break-words text-2xl font-black">{formatCurrency(Math.round(data.revenueTotal), language)}</div>
                  <div className="mt-1 text-sm opacity-75">{formatCurrency(Math.round(data.revenueToday), language)} {isAr ? "اليوم" : "auj."}</div>
                  {(data.profitTotal ?? 0) > 0 && (
                    <div className="mt-2 inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-bold">
                      💰 +{formatCurrency(Math.round(data.profitTotal ?? 0), language)} {isAr ? "ربح" : "profit"}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* ── SMART INSIGHTS ── */}
            {insights.length > 0 && (
              <div className="rounded-2xl border border-amber-200/80 bg-gradient-to-br from-amber-50 to-orange-50/40 p-5">
                <div className="mb-4 flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-amber-600" />
                  <span className="font-black text-amber-900">{isAr ? "توصيات ذكية" : "Recommandations intelligentes"}</span>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {insights.map((ins, i) => (
                    <div key={i} className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm ${insightStyle[ins.type]}`}>
                      <span className="mt-0.5 shrink-0 text-base leading-none">{ins.icon}</span>
                      <span className="leading-snug">{ins.text}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ── P&L SUMMARY ── */}
            {(data.profitTotal ?? 0) > 0 && (() => {
              const pt = data.profitTotal ?? 0;
              const margin = data.avgMargin ?? 0;
              const cogs = Math.max(0, data.revenueTotal - pt);
              const profitable = pt >= 0;
              return (
                <div className={`overflow-hidden rounded-2xl border shadow-sm ${profitable ? "border-emerald-200" : "border-rose-200"}`}>
                  <div className={`flex items-center justify-between px-5 py-3 ${profitable ? "bg-emerald-50/60" : "bg-rose-50/60"}`}>
                    <div className="flex items-center gap-2 font-bold text-slate-800">
                      <Scale className="h-4 w-4 text-amber-500" />
                      {isAr ? "تحليل الربحية — هذه الفترة" : "Analyse rentabilité — cette période"}
                    </div>
                    <span className={`rounded-full px-3 py-1 text-sm font-black ${profitable ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"}`}>
                      {margin}% {isAr ? "هامش" : "marge"}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 divide-x divide-slate-100 bg-white rtl:divide-x-reverse">
                    <div className="px-5 py-4">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">{isAr ? "الإيرادات" : "Revenus"}</div>
                      <div className="text-xl font-black text-slate-800">{formatCurrency(Math.round(data.revenueTotal), language)}</div>
                      <div className="mt-0.5 text-[10px] text-slate-400">{isAr ? "اليوم:" : "Auj.:"} {formatCurrency(Math.round(data.revenueToday), language)}</div>
                    </div>
                    <div className="px-5 py-4">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">{isAr ? "تكلفة البضاعة" : "Coût marchandises"}</div>
                      <div className="text-xl font-black text-rose-600">−{formatCurrency(Math.round(cogs), language)}</div>
                      <div className="mt-0.5 text-[10px] text-slate-400">{isAr ? "سعر شراء المنتجات المباعة" : "Prix d'achat des produits vendus"}</div>
                    </div>
                    <div className="px-5 py-4">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">{isAr ? "الربح الإجمالي" : "Bénéfice brut"}</div>
                      <div className={`text-xl font-black ${profitable ? "text-emerald-600" : "text-rose-600"}`}>+{formatCurrency(Math.round(pt), language)}</div>
                      <div className="mt-0.5 text-[10px] text-slate-400">{isAr ? "اليوم:" : "Auj.:"} {formatCurrency(Math.round(data.profitToday ?? 0), language)}</div>
                    </div>
                  </div>
                  <div className="border-t border-slate-100 px-5 py-3">
                    <div className="flex h-2.5 overflow-hidden rounded-full bg-slate-100">
                      {cogs > 0 && <div className="bg-rose-400 transition-all" style={{ width: `${Math.min(98, Math.round((cogs / Math.max(data.revenueTotal, 1)) * 100))}%` }} />}
                      {pt > 0 && <div className="bg-emerald-500 transition-all" style={{ width: `${Math.min(98, Math.round((pt / Math.max(data.revenueTotal, 1)) * 100))}%` }} />}
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-0.5 text-[9px]">
                      <span className="flex items-center gap-1 text-rose-500"><span className="inline-block h-1.5 w-1.5 rounded-full bg-rose-400" />{isAr ? "تكلفة" : "Coût"}: {formatCurrency(Math.round(cogs), language)}</span>
                      <span className="flex items-center gap-1 font-bold text-emerald-600"><span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500" />{isAr ? "ربح" : "Profit"}: +{formatCurrency(Math.round(pt), language)}</span>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* ── CHARTS ── */}
            <div className="grid gap-4 xl:grid-cols-2">
              {/* Sales by day */}
              <div className="surface-card overflow-hidden p-0">
                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
                  <div className="flex items-center gap-2 font-bold text-slate-800">
                    <TrendingUp className="h-4 w-4 text-emerald-500" />
                    {translate(language, "analyticsSalesByDay")}
                  </div>
                  <div className="flex items-center gap-3 text-[9px] text-slate-400">
                    <span className="flex items-center gap-1"><span className="inline-block h-2 w-3 rounded bg-emerald-200" />{isAr ? "إيرادات" : "Revenus"}</span>
                    <span className="flex items-center gap-1"><span className="inline-block h-2 w-3 rounded bg-emerald-500" />{isAr ? "ربح" : "Profit"}</span>
                  </div>
                </div>
                <div className="px-5 pb-4 pt-4">
                  {data.salesByDay.every((d) => d.revenue === 0) ? (
                    <p className="py-8 text-center text-sm text-slate-400">{translate(language, "analyticsNoData")}</p>
                  ) : (() => {
                    const maxRev = Math.max(...data.salesByDay.map(d => d.revenue), 1);
                    const totalRev = data.salesByDay.reduce((s, d) => s + d.revenue, 0);
                    const best = data.salesByDay.reduce((a, b) => b.revenue > a.revenue ? b : a, data.salesByDay[0]);
                    return (
                      <>
                        <div className="flex items-end gap-1 h-36">
                          {data.salesByDay.map((d, di) => {
                            const revH = Math.max(4, Math.round((d.revenue / maxRev) * 100));
                            const profH = d.profit && d.revenue > 0 ? Math.max(2, Math.round((d.profit / maxRev) * 100)) : 0;
                            const isLast = di === data.salesByDay.length - 1;
                            const isBest = d.date === best?.date && d.revenue > 0;
                            return (
                              <div key={d.date} className="group relative flex flex-1 flex-col items-center" title={`${d.date.slice(5)}: ${formatCurrency(d.revenue, language)}`}>
                                {isBest && <div className="mb-0.5 text-[9px] font-black text-amber-500">★</div>}
                                <div className="relative w-full" style={{ height: "88%" }}>
                                  <div className={`absolute bottom-0 w-full rounded-t transition-all ${isLast ? "bg-indigo-200" : "bg-emerald-100"}`} style={{ height: `${revH}%` }} />
                                  {profH > 0 && <div className={`absolute bottom-0 rounded-t transition-all ${isLast ? "bg-indigo-500" : "bg-emerald-500"}`} style={{ height: `${profH}%`, width: "55%", left: "22.5%" }} />}
                                </div>
                                <span className="mt-0.5 truncate text-center text-[9px] text-slate-400">{d.date.slice(5)}</span>
                              </div>
                            );
                          })}
                        </div>
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-1 text-xs text-slate-500">
                          <span>{isAr ? "الإجمالي:" : "Total:"} <strong className="text-slate-900">{formatCurrency(Math.round(totalRev), language)}</strong></span>
                          {best?.revenue > 0 && <span>{isAr ? "أفضل يوم:" : "Meilleur jour:"} <strong className="text-emerald-700">{best.date.slice(5)}</strong></span>}
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>

              {/* Visitors by day */}
              <div className="surface-card overflow-hidden p-0">
                <div className="flex items-center gap-2 border-b border-slate-100 px-5 py-3.5 font-bold text-slate-800">
                  <Users className="h-4 w-4 text-sky-500" />
                  {translate(language, "analyticsVisitorsByDay")}
                </div>
                <div className="px-5 pb-4 pt-4">
                  {data.visitorsByDay.every((d) => d.count === 0) ? (
                    <p className="py-8 text-center text-sm text-slate-400">{translate(language, "analyticsNoData")}</p>
                  ) : (() => {
                    const max = Math.max(...data.visitorsByDay.map(d => d.count), 1);
                    const total = data.visitorsByDay.reduce((s, d) => s + d.count, 0);
                    return (
                      <>
                        <div className="flex items-end gap-1 h-36">
                          {data.visitorsByDay.map((d, di) => {
                            const h = Math.max(4, Math.round((d.count / max) * 100));
                            const isLast = di === data.visitorsByDay.length - 1;
                            return (
                              <div key={d.date} className="relative flex flex-1 flex-col items-center" title={`${d.date.slice(5)}: ${d.count}`}>
                                <div className="relative w-full" style={{ height: "88%" }}>
                                  <div className={`absolute bottom-0 w-full rounded-t transition-all ${isLast ? "bg-sky-400" : "bg-sky-200"}`} style={{ height: `${h}%` }} />
                                </div>
                                <span className="mt-0.5 truncate text-center text-[9px] text-slate-400">{d.date.slice(5)}</span>
                              </div>
                            );
                          })}
                        </div>
                        <div className="mt-3 text-xs text-slate-500">
                          {isAr ? "إجمالي الزوار:" : "Total visiteurs:"} <strong className="text-slate-900">{total.toLocaleString()}</strong>
                          {" · "}{isAr ? "اليوم:" : "Auj.:"} <strong className="text-sky-700">{data.todayVisitors}</strong>
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>
            </div>

            {/* ── CONVERSION FUNNEL ── */}
            {data.funnel && data.funnel.some((f) => f.count > 0) && (
              <div className="surface-card overflow-hidden p-0">
                <div className="flex items-center gap-2 border-b border-slate-100 px-5 py-3.5 font-bold text-slate-800">
                  <TrendingUp className="h-4 w-4 text-violet-500" />
                  {isAr ? "مسار التحويل — من الزيارة إلى الشراء" : "Entonnoir de conversion — de la visite à l'achat"}
                </div>
                <div className="space-y-2 px-5 py-5">
                  {data.funnel.filter((f) => f.count > 0).map((step, i, arr) => {
                    const LABELS: Record<string, { ar: string; fr: string; icon: string }> = {
                      page_view:      { ar: "زيارة الموقع",   fr: "Visites",          icon: "🌐" },
                      product_view:   { ar: "مشاهدة المنتج",  fr: "Vues produit",      icon: "👁" },
                      add_to_cart:    { ar: "إضافة للسلة",     fr: "Panier",            icon: "🛒" },
                      checkout_start: { ar: "بدء الطلب",       fr: "Début commande",    icon: "📋" },
                      order_submit:   { ar: "إرسال الطلب",     fr: "Envoi commande",    icon: "📤" },
                      purchase:       { ar: "شراء مكتمل ✅",   fr: "Achat confirmé ✅", icon: "💳" },
                    };
                    const lbl = LABELS[step.step];
                    const maxCount = arr[0]?.count ?? 1;
                    const pct = Math.round((step.count / maxCount) * 100);
                    const drop = i > 0 ? Math.round(((arr[i-1].count - step.count) / Math.max(arr[i-1].count, 1)) * 100) : 0;
                    const barColor = pct > 60 ? "bg-emerald-500" : pct > 30 ? "bg-teal-500" : pct > 15 ? "bg-amber-400" : "bg-rose-400";
                    return (
                      <div key={step.step} className="flex items-center gap-3">
                        <span className="w-6 shrink-0 text-center text-lg leading-none">{lbl?.icon ?? "•"}</span>
                        <span className="w-32 shrink-0 text-xs font-semibold text-slate-700">{isAr ? (lbl?.ar ?? step.step) : (lbl?.fr ?? step.step)}</span>
                        <div className="flex-1 overflow-hidden rounded-full bg-slate-100" style={{ height: 22 }}>
                          <div className={`h-full rounded-full flex items-center justify-end pe-2 transition-all ${barColor}`} style={{ width: `${Math.max(pct, 4)}%` }}>
                            {pct > 18 && <span className="text-[10px] font-black text-white">{pct}%</span>}
                          </div>
                        </div>
                        <span className="w-14 shrink-0 text-right text-sm font-black text-slate-800">{step.count.toLocaleString()}</span>
                        {i > 0 && drop > 0 && <span className="w-12 shrink-0 text-right text-xs font-bold text-rose-500">−{drop}%</span>}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ── PRODUCT PERFORMANCE ── */}
            {data.conversionByProduct && data.conversionByProduct.length > 0 && (
              <div className="surface-card overflow-hidden p-0">
                <div className="flex items-center gap-2 border-b border-slate-100 px-5 py-3.5 font-bold text-slate-800">
                  <Package className="h-4 w-4 text-slate-500" />
                  {isAr ? "أداء المنتجات — مشاهدات → طلبات → تحويل" : "Performance produits — vues → commandes → conversion"}
                </div>
                {/* Table header */}
                <div className="grid grid-cols-12 gap-2 border-b border-slate-50 px-5 py-2 text-[10px] font-black uppercase tracking-wider text-slate-400">
                  <div className="col-span-5">{isAr ? "المنتج" : "Produit"}</div>
                  <div className="col-span-2 text-center">{isAr ? "مشاهدات" : "Vues"}</div>
                  <div className="col-span-2 text-center">{isAr ? "طلبات" : "Cmds"}</div>
                  <div className="col-span-2 text-center">{isAr ? "تحويل" : "Conv."}</div>
                  <div className="col-span-1 text-center">{isAr ? "حالة" : "Status"}</div>
                </div>
                <div className="divide-y divide-slate-50">
                  {data.conversionByProduct.map((p, idx) => {
                    const medal = idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : null;
                    const isHot = p.conversionRate >= 3;
                    const isDead = p.conversionRate === 0 && p.views >= 15;
                    const maxViews = Math.max(data.conversionByProduct[0]?.views ?? 1, 1);
                    return (
                      <div key={p.productId} className={`grid grid-cols-12 items-center gap-2 px-5 py-3 ${isDead ? "bg-rose-50/50" : isHot ? "bg-emerald-50/40" : ""}`}>
                        <div className="col-span-5 flex items-center gap-2 min-w-0">
                          {medal && <span className="text-base leading-none shrink-0">{medal}</span>}
                          {!medal && <span className="w-5 shrink-0 text-center text-[11px] font-bold text-slate-400">{idx + 1}</span>}
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-xs font-semibold text-slate-800">{getLocalizedText(p.productName, language)}</div>
                            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                              <div className="h-full rounded-full bg-sky-400 transition-all" style={{ width: `${Math.max(3, Math.round((p.views / maxViews) * 100))}%` }} />
                            </div>
                          </div>
                        </div>
                        <div className="col-span-2 text-center text-sm font-semibold text-slate-600">{p.views}</div>
                        <div className="col-span-2 text-center text-sm font-black text-slate-900">{p.orders}</div>
                        <div className={`col-span-2 text-center text-sm font-black ${isHot ? "text-emerald-600" : p.conversionRate >= 1 ? "text-amber-600" : "text-slate-400"}`}>{p.conversionRate}%</div>
                        <div className="col-span-1 text-center text-base">{isDead ? "⚠️" : isHot ? "🔥" : "—"}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ── TOP PRODUCTS: VIEWED + SELLING ── */}
            <div className="grid gap-4 xl:grid-cols-2">
              <div className="surface-card overflow-hidden p-0">
                <div className="flex items-center gap-2 border-b border-slate-100 px-5 py-3.5 font-bold text-slate-800">
                  <BarChart3 className="h-4 w-4 text-sky-500" />
                  {translate(language, "analyticsMostViewed")}
                </div>
                {data.mostViewedProducts.length === 0 ? (
                  <p className="py-8 text-center text-sm text-slate-400">{translate(language, "analyticsNoData")}</p>
                ) : (
                  <div className="divide-y divide-slate-50">
                    {data.mostViewedProducts.map((item, idx) => {
                      const max = Math.max(data.mostViewedProducts[0]?.count ?? 1, 1);
                      const medal = idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : null;
                      return (
                        <div key={item.productId} className="flex items-center gap-3 px-5 py-3">
                          <span className="w-6 shrink-0 text-center">{medal ?? <span className="text-xs font-bold text-slate-400">{idx + 1}</span>}</span>
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-sm font-medium text-slate-800">{getLocalizedText(item.productName, language)}</div>
                            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                              <div className="h-full rounded-full bg-sky-400 transition-all" style={{ width: `${Math.max(4, Math.round((item.count / max) * 100))}%` }} />
                            </div>
                          </div>
                          <span className="shrink-0 rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-bold text-sky-700">{item.count}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="surface-card overflow-hidden p-0">
                <div className="flex items-center gap-2 border-b border-slate-100 px-5 py-3.5 font-bold text-slate-800">
                  <TrendingUp className="h-4 w-4 text-emerald-500" />
                  {translate(language, "analyticsBestSelling")}
                </div>
                {data.bestSellingProducts.length === 0 ? (
                  <p className="py-8 text-center text-sm text-slate-400">{translate(language, "analyticsNoData")}</p>
                ) : (
                  <div className="divide-y divide-slate-50">
                    {data.bestSellingProducts.map((item, idx) => {
                      const max = Math.max(data.bestSellingProducts[0]?.count ?? 1, 1);
                      const medal = idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : null;
                      return (
                        <div key={item.productId} className="flex items-center gap-3 px-5 py-3">
                          <span className="w-6 shrink-0 text-center">{medal ?? <span className="text-xs font-bold text-slate-400">{idx + 1}</span>}</span>
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-sm font-medium text-slate-800">{getLocalizedText(item.productName, language)}</div>
                            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                              <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${Math.max(4, Math.round((item.count / max) * 100))}%` }} />
                            </div>
                          </div>
                          <div className="flex shrink-0 flex-col items-end gap-0.5">
                            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-700">{item.count} {isAr ? "مبيعة" : "ventes"}</span>
                            <span className="text-[10px] text-slate-400">{formatCurrency(item.revenue ?? 0, language)}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* ── WILAYA + HOURLY HEATMAP ── */}
            <div className="grid gap-4 xl:grid-cols-2">
              {data.revenueByWilaya && data.revenueByWilaya.length > 0 && (
                <div className="surface-card overflow-hidden p-0">
                  <div className="flex items-center gap-2 border-b border-slate-100 px-5 py-3.5 font-bold text-slate-800">
                    <MapPin className="h-4 w-4 text-teal-500" />
                    {isAr ? "الإيرادات حسب الولاية" : "Revenus par wilaya"}
                  </div>
                  <div className="space-y-3 px-5 py-4">
                    {data.revenueByWilaya.slice(0, 8).map((w, i) => {
                      const max = Math.max(data.revenueByWilaya[0]?.revenue ?? 1, 1);
                      const pct = Math.max(4, Math.round((w.revenue / max) * 100));
                      const medal = i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : null;
                      return (
                        <div key={i} className="flex items-center gap-2.5">
                          <span className="w-5 shrink-0 text-center">{medal ?? <span className="text-[11px] font-bold text-slate-400">{i + 1}</span>}</span>
                          <span className="w-24 shrink-0 truncate text-xs font-semibold text-slate-700">{w.name}</span>
                          <div className="flex-1 overflow-hidden rounded-full bg-slate-100" style={{ height: 12 }}>
                            <div className="h-full rounded-full bg-gradient-to-r from-teal-400 to-teal-500 transition-all" style={{ width: `${pct}%` }} />
                          </div>
                          <span className="w-24 shrink-0 text-right text-xs font-bold text-slate-800">{formatCurrency(Math.round(w.revenue), language)}</span>
                          <span className="w-8 shrink-0 text-right text-[10px] text-slate-400">{w.orders}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {data.ordersByHour && data.ordersByHour.some((v) => v > 0) && (
                <div className="surface-card overflow-hidden p-0">
                  <div className="border-b border-slate-100 px-5 py-3.5">
                    <div className="flex items-center gap-2 font-bold text-slate-800">
                      <TrendingUp className="h-4 w-4 text-amber-500" />
                      {isAr ? "نشاط الطلبات بالساعة" : "Activité commandes par heure"}
                    </div>
                    {(() => {
                      const peak = data.ordersByHour.indexOf(Math.max(...data.ordersByHour));
                      const peakCount = Math.max(...data.ordersByHour);
                      return peakCount > 0 && (
                        <div className="mt-0.5 text-xs text-slate-500">
                          {isAr ? "ساعة الذروة:" : "Pic:"} <strong className="text-amber-700">{peak}:00</strong> — {peakCount} {isAr ? "طلبات" : "commandes"}
                        </div>
                      );
                    })()}
                  </div>
                  <div className="px-5 py-4">
                    <div className="flex items-end gap-0.5 h-24">
                      {data.ordersByHour.map((count, h) => {
                        const max = Math.max(...data.ordersByHour, 1);
                        const pct = Math.max(4, Math.round((count / max) * 100));
                        const isPeak = count === max && count > 0;
                        const isDay = h >= 8 && h <= 22;
                        return (
                          <div key={h} className="group relative flex flex-1 flex-col items-center" title={`${h}:00 — ${count}`}>
                            <div className={`w-full rounded-t transition-all ${isPeak ? "bg-amber-400" : isDay ? "bg-slate-300 group-hover:bg-teal-300" : "bg-slate-100"}`} style={{ height: `${pct}%` }} />
                            {h % 6 === 0 && <span className="mt-0.5 text-[9px] text-slate-400">{h}h</span>}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* ── ORDER STATUS BREAKDOWN ── */}
            {Object.keys(data.ordersByStatus).length > 0 && (
              <div className="surface-card overflow-hidden p-0">
                <div className="flex items-center gap-2 border-b border-slate-100 px-5 py-3.5 font-bold text-slate-800">
                  <ShoppingCart className="h-4 w-4 text-slate-500" />
                  {translate(language, "analyticsOrdersByStatus")}
                </div>
                <div className="flex flex-wrap gap-3 px-5 py-4">
                  {Object.entries(data.ordersByStatus).map(([status, count]) => (
                    <div key={status} className="flex items-center gap-2.5 rounded-2xl border border-slate-100 bg-white px-4 py-2.5 shadow-sm">
                      <span className={`h-2.5 w-2.5 rounded-full ${statusDot[status] ?? "bg-slate-400"}`} />
                      <span className="text-sm font-semibold text-slate-700">{isAr ? (statusAr[status] ?? status) : status.replace(/_/g, " ")}</span>
                      <span className="ms-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-black text-slate-800">{count}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    );
  };

  const renderDashboard = () => {
    if (!stats) {
      return null;
    }

    const actionableOrders = orders.filter((order) => order.status === "PENDING_AI_CONFIRMATION" || order.status === "AWAITING_CALL_CONFIRMATION");
    const now = Date.now();
    const soon = now + 3 * 24 * 60 * 60 * 1000;
    const expiringPromos = promos.filter((promo) => promo.expiresAt && new Date(promo.expiresAt).getTime() <= soon);

    const alerts = [
      notifications && notifications.pendingAffiliates > 0
        ? {
            key: "affiliates",
            icon: Users,
            tone: "border-amber-200 bg-amber-50 text-amber-800",
            label: translate(language, "adminAlertAffiliatesPending").replace("{count}", String(notifications.pendingAffiliates)),
            href: "/gestion/affiliates",
          }
        : null,
      notifications && notifications.pendingWithdrawals > 0
        ? {
            key: "withdrawals",
            icon: Wallet,
            tone: "border-amber-200 bg-amber-50 text-amber-800",
            label: translate(language, "adminAlertWithdrawalsPending").replace("{count}", String(notifications.pendingWithdrawals)),
            href: "/gestion/withdrawals",
          }
        : null,
      notifications && notifications.pendingCouponRequests > 0
        ? {
            key: "coupons",
            icon: Gift,
            tone: "border-amber-200 bg-amber-50 text-amber-800",
            label: translate(language, "adminAlertCouponRequestsPending").replace("{count}", String(notifications.pendingCouponRequests)),
            href: "/gestion/coupon-requests",
          }
        : null,
      actionableOrders.length > 0
        ? {
            key: "orders",
            icon: BellRing,
            tone: "border-amber-200 bg-amber-50 text-amber-800",
            label: translate(language, "adminAlertOrdersPending").replace("{count}", String(actionableOrders.length)),
            href: "/gestion/orders",
          }
        : null,
      stats.lowStockProducts.length > 0
        ? {
            key: "lowstock",
            icon: PackageX,
            tone: "border-rose-200 bg-rose-50 text-rose-800",
            label: translate(language, "adminAlertLowStock").replace("{count}", String(stats.lowStockProducts.length)),
            href: "/gestion/products",
          }
        : null,
      expiringPromos.length > 0
        ? {
            key: "promos",
            icon: TicketPercent,
            tone: "border-sky-200 bg-sky-50 text-sky-800",
            label: translate(language, "adminAlertPromosExpiring").replace("{count}", String(expiringPromos.length)),
            href: "/gestion/promo-codes",
          }
        : null,
    ].filter((alert): alert is NonNullable<typeof alert> => alert !== null);

    const isAr = language === "ar";
    const todayLabel = new Date().toLocaleDateString(isAr ? "ar-DZ" : "fr-DZ", { weekday: "long", year: "numeric", month: "long", day: "numeric" });

    const SectionLabel = ({ icon, label }: { icon: React.ReactNode; label: string }) => (
      <div className="flex items-center gap-2.5 pt-1">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500">{icon}</span>
        <span className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">{label}</span>
        <div className="h-px flex-1 bg-slate-100" />
      </div>
    );

    return (
      <div className="space-y-4">

        {/* ── PAGE HEADER (dark hero) ── */}
        <div className="relative overflow-hidden rounded-2xl bg-[linear-gradient(135deg,#0f172a_0%,#131c2e_60%,#1e293b_100%)] px-6 py-5 text-white shadow-lg">
          {/* decorative blobs */}
          <div className="pointer-events-none absolute -end-12 -top-12 h-48 w-48 rounded-full bg-teal-500/10" />
          <div className="pointer-events-none absolute -bottom-8 start-1/3 h-32 w-32 rounded-full bg-indigo-500/10" />
          <div className="relative flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-[10px] font-black uppercase tracking-[0.22em] text-slate-400">{todayLabel}</div>
              <h1 className="mt-1 text-2xl font-black leading-tight">
                {isAr ? `مرحباً، ${adminSession?.user.name ?? ""}` : `Bienvenue, ${adminSession?.user.name ?? ""}`}
              </h1>
              <div className="mt-1 text-sm text-slate-400">{isAr ? "لوحة التحكم الرئيسية" : "Tableau de bord principal"}</div>
            </div>
            {/* Hero KPI strip */}
            <div className="flex flex-wrap gap-2">
              <div className="rounded-xl bg-white/10 px-4 py-2.5 text-center backdrop-blur-sm">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{isAr ? "اليوم" : "Auj."}</div>
                <div className="text-2xl font-black text-teal-300">{stats.todayOrders}</div>
                <div className="text-[10px] text-slate-400">{isAr ? "طلب" : "cmd"}</div>
              </div>
              {stats.todayRevenue > 0 && (
                <div className="rounded-xl bg-white/10 px-4 py-2.5 text-center backdrop-blur-sm">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{isAr ? "إيرادات اليوم" : "Rev. auj."}</div>
                  <div className="text-lg font-black text-emerald-300">{formatCurrency(stats.todayRevenue, language)}</div>
                  <div className="text-[10px] text-slate-400">{isAr ? "دج" : "DZD"}</div>
                </div>
              )}
              {stats.totalOrders > 0 && (
                <div className="rounded-xl bg-white/10 px-4 py-2.5 text-center backdrop-blur-sm">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{isAr ? "إجمالي" : "Total"}</div>
                  <div className="text-2xl font-black text-white">{stats.totalOrders}</div>
                  <div className="text-[10px] text-slate-400">{isAr ? "طلب" : "cmd"}</div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ── A. QUICK ACTIONS BAR ── */}
        <SectionLabel icon={<Zap className="h-3.5 w-3.5" />} label={isAr ? "إجراءات سريعة" : "Actions rapides"} />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Link to="/gestion/products" className="group relative flex items-center gap-3 overflow-hidden rounded-2xl bg-gradient-to-br from-teal-500 to-teal-600 px-5 py-4 text-white shadow-md shadow-teal-100 transition hover:-translate-y-0.5 active:scale-[0.98]">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/20">
              <Package className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-black leading-tight">{isAr ? "إضافة منتج" : "Ajouter produit"}</div>
              <div className="text-[10px] opacity-75">{isAr ? "منتج جديد" : "Nouveau"}</div>
            </div>
          </Link>
          <Link to="/gestion/orders" className="group relative flex items-center gap-3 overflow-hidden rounded-2xl bg-gradient-to-br from-sky-500 to-sky-600 px-5 py-4 text-white shadow-md shadow-sky-100 transition hover:-translate-y-0.5 active:scale-[0.98]">
            {orders.length > 0 && (
              <span className="absolute end-2 top-2 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-white px-1.5 text-[10px] font-black text-sky-700">
                {orders.length > 99 ? "99+" : orders.length}
              </span>
            )}
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/20">
              <ShoppingCart className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-black leading-tight">{isAr ? "الطلبات" : "Commandes"}</div>
              <div className="text-[10px] opacity-75">{isAr ? "إدارة الطلبات" : "Gérer"}</div>
            </div>
          </Link>
          <Link to="/gestion/analytics" className="group relative flex items-center gap-3 overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-500 to-indigo-600 px-5 py-4 text-white shadow-md shadow-indigo-100 transition hover:-translate-y-0.5 active:scale-[0.98]">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/20">
              <BarChart3 className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-black leading-tight">{isAr ? "الإحصائيات" : "Analytics"}</div>
              <div className="text-[10px] opacity-75">{isAr ? "تحليلات" : "Données"}</div>
            </div>
          </Link>
          <Link to="/gestion/promo-codes" className="group relative flex items-center gap-3 overflow-hidden rounded-2xl bg-gradient-to-br from-amber-500 to-amber-600 px-5 py-4 text-white shadow-md shadow-amber-100 transition hover:-translate-y-0.5 active:scale-[0.98]">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/20">
              <TicketPercent className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-black leading-tight">{isAr ? "كودات الخصم" : "Promo Codes"}</div>
              <div className="text-[10px] opacity-75">{isAr ? "إدارة العروض" : "Promotions"}</div>
            </div>
          </Link>
        </div>

        {/* ── URGENT ALERTS ROW ── */}
        {(stats.abandonedOrders > 0 || stats.awaitingCallOrders > 0 || alerts.length > 0) && (
          <>
          <SectionLabel icon={<BellRing className="h-3.5 w-3.5" />} label={isAr ? "تنبيهات عاجلة" : "Alertes"} />
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {/* Abandoned orders — most urgent */}
            {stats.abandonedOrders > 0 && (
              <Link to="/gestion/orders" className="flex items-center gap-3 rounded-2xl border-2 border-rose-300 bg-rose-50 px-4 py-3.5 transition hover:-translate-y-0.5">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-rose-500 text-white">
                  <Phone className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-rose-900">{isAr ? `${stats.abandonedOrders} طلب منتهية الصلاحية` : `${stats.abandonedOrders} abandoned`}</div>
                  <div className="text-xs text-rose-600">{isAr ? "تنتظر مكالمتك أكثر من 24 ساعة ⚠️" : "waiting call >24h ⚠️"}</div>
                </div>
              </Link>
            )}
            {/* Awaiting call */}
            {stats.awaitingCallOrders > 0 && (
              <Link to="/gestion/orders" className="flex items-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50 px-4 py-3.5 transition hover:-translate-y-0.5">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-amber-500 text-white">
                  <BellRing className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-amber-900">{isAr ? `${stats.awaitingCallOrders} طلب يتانتظر` : `${stats.awaitingCallOrders} need call`}</div>
                  <div className="text-xs text-amber-600">{isAr ? "اتصل بهم الآن" : "Call them now"}</div>
                </div>
              </Link>
            )}
            {alerts.map((alert) => (
              <Link key={alert.key} to={alert.href} className={`flex items-center gap-3 rounded-2xl border px-4 py-3.5 text-sm font-medium transition hover:-translate-y-0.5 ${alert.tone}`}>
                <alert.icon className="h-5 w-5 shrink-0" />
                <span>{alert.label}</span>
              </Link>
            ))}
          </div>
          </>
        )}

        {/* ── TODAY + TOTAL STATS ── */}
        <SectionLabel icon={<BarChart3 className="h-3.5 w-3.5" />} label={isAr ? "إحصائيات" : "Statistiques"} />
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {/* Today */}
          <div className="stat-card border-2 border-teal-200 bg-gradient-to-br from-teal-50 to-white">
            <div className="text-xs font-bold uppercase tracking-wider text-teal-600">{isAr ? "اليوم" : "Today"}</div>
            <div className="mt-2 text-3xl font-black text-teal-700">{stats.todayOrders}</div>
            <div className="mt-0.5 text-sm text-slate-500">{isAr ? "طلب جديد" : "new orders"}</div>
            {stats.todayRevenue > 0 && (
              <div className="mt-1.5 space-y-0.5">
                <div className="text-xs font-semibold text-teal-600">{isAr ? "إيرادات:" : "Rev:"} {formatCurrency(stats.todayRevenue, language)}</div>
                {stats.todayProfit > 0 && <div className="text-xs font-bold text-emerald-600">📈 {isAr ? "ربح:" : "Profit:"} {formatCurrency(stats.todayProfit, language)}</div>}
              </div>
            )}
          </div>
          {/* This week */}
          <div className="stat-card">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400">{isAr ? "هذا الأسبوع" : "This week"}</div>
            <div className="mt-2 text-3xl font-black text-slate-800">{stats.weekOrders}</div>
            <div className="mt-0.5 text-sm text-slate-500">{isAr ? "طلب" : "orders"}</div>
            {stats.weekRevenue > 0 && (
              <div className="mt-1.5 space-y-0.5">
                <div className="text-xs font-semibold text-slate-500">{isAr ? "إيرادات:" : "Rev:"} {formatCurrency(stats.weekRevenue, language)}</div>
                {stats.weekProfit > 0 && <div className="text-xs font-bold text-emerald-600">📈 {isAr ? "ربح:" : "Profit:"} {formatCurrency(stats.weekProfit, language)}</div>}
              </div>
            )}
          </div>
          {/* Total delivered */}
          <div className="stat-card">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400">{isAr ? "مُسلَّم إجمالي" : "Total Delivered"}</div>
            <div className="mt-2 text-3xl font-black text-emerald-700">{stats.deliveredOrders}</div>
            <div className="mt-0.5 text-sm text-slate-500">{isAr ? "طلب مكتمل" : "completed"}</div>
            {stats.revenue > 0 && <div className="mt-1 text-xs font-semibold text-emerald-600">{formatCurrency(stats.revenue, language)}</div>}
          </div>
          {/* Profit / Revenue card */}
          {stats.monthProfit > 0 ? (
            <div className="stat-card border-2 border-emerald-200 bg-gradient-to-br from-emerald-50 to-white">
              <div className="text-xs font-bold uppercase tracking-wider text-emerald-600">
                <TrendingUp className="mb-0.5 me-1 inline h-3.5 w-3.5" />
                {isAr ? "ربح الشهر" : "Month Profit"}
              </div>
              <div className="mt-2 break-words text-xl font-black text-emerald-700">{formatCurrency(stats.monthProfit, language)}</div>
              <div className="mt-0.5 text-[11px] text-slate-400">{isAr ? "من الطلبات المكتملة" : "from delivered orders"}</div>
              {stats.totalExpenses > 0 && (
                <div className="mt-1 text-[11px] font-semibold text-rose-500">
                  {isAr ? `بعد المصاريف: ${formatCurrency(stats.monthProfit - stats.totalExpenses, language)}` : `After exp: ${formatCurrency(stats.monthProfit - stats.totalExpenses, language)}`}
                </div>
              )}
            </div>
          ) : (
            <div className="stat-card">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400">{isAr ? "الإيرادات الكلية" : "Total Revenue"}</div>
              <div className="mt-2 break-words text-2xl font-black text-slate-900">{formatCurrency(stats.revenue, language)}</div>
              <div className="mt-0.5 text-sm text-slate-500">{isAr ? "إجمالي" : "total"}</div>
              <div className="mt-1 text-[11px] text-slate-400">{isAr ? "أضف سعر التكلفة للمنتجات لحساب الربح" : "Add cost price to products to see profit"}</div>
            </div>
          )}
        </div>

        {/* ── B. BUSINESS HEALTH RIBBON ── */}
        <SectionLabel icon={<TrendingUp className="h-3.5 w-3.5" />} label={isAr ? "صحة النشاط" : "Santé du business"} />
        {(() => {
          const aov = stats.deliveredOrders > 0 ? stats.revenue / stats.deliveredOrders : 0;
          const deliveryRate = stats.deliveryRate;
          const returnRate = stats.returnRate;
          const cancelRate = stats.totalOrders > 0 ? Math.round((stats.cancelledOrders / stats.totalOrders) * 100) : 0;
          const hasFinishedOrders = stats.deliveredOrders + stats.cancelledOrders > 0;
          const chips = [
            {
              label: isAr ? "متوسط قيمة الطلب" : "Avg Order Value",
              value: aov > 0 ? formatCurrency(Math.round(aov), language) : "—",
              tone: aov > 0 ? "bg-sky-50 border-sky-200 text-sky-800" : "bg-slate-50 border-slate-200 text-slate-500",
              dot: "bg-sky-400",
              sub: isAr ? "AOV" : "AOV",
            },
            {
              label: isAr ? "معدل التسليم" : "Delivery Rate",
              value: hasFinishedOrders ? `${deliveryRate}%` : "—",
              tone: deliveryRate >= 70 ? "bg-teal-50 border-teal-200 text-teal-800" : deliveryRate >= 50 ? "bg-amber-50 border-amber-200 text-amber-800" : "bg-rose-50 border-rose-200 text-rose-800",
              dot: deliveryRate >= 70 ? "bg-teal-500" : deliveryRate >= 50 ? "bg-amber-500" : "bg-rose-500",
              sub: isAr ? "من الطلبات المنتهية" : "of finished orders",
            },
            {
              label: isAr ? "معدل الإلغاء" : "Cancel Rate",
              value: stats.totalOrders > 0 ? `${cancelRate}%` : "—",
              tone: cancelRate <= 10 ? "bg-emerald-50 border-emerald-200 text-emerald-800" : cancelRate <= 20 ? "bg-amber-50 border-amber-200 text-amber-800" : "bg-rose-50 border-rose-200 text-rose-800",
              dot: cancelRate <= 10 ? "bg-emerald-500" : cancelRate <= 20 ? "bg-amber-500" : "bg-rose-500",
              sub: isAr ? "من إجمالي الطلبات" : "of all orders",
            },
            {
              label: isAr ? "معدل الإرجاع" : "Return Rate",
              value: hasFinishedOrders ? `${returnRate}%` : "—",
              tone: returnRate <= 5 ? "bg-emerald-50 border-emerald-200 text-emerald-800" : returnRate <= 15 ? "bg-amber-50 border-amber-200 text-amber-800" : "bg-rose-50 border-rose-200 text-rose-800",
              dot: returnRate <= 5 ? "bg-emerald-500" : returnRate <= 15 ? "bg-amber-500" : "bg-rose-500",
              sub: isAr ? "من الطلبات المسلّمة" : "of delivered orders",
            },
          ];
          return (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {chips.map((chip) => (
                <div key={chip.label} className={`flex flex-col gap-1.5 rounded-2xl border px-4 py-3.5 ${chip.tone}`}>
                  <div className="flex items-center gap-1.5">
                    <span className={`h-2 w-2 rounded-full ${chip.dot} shrink-0`} />
                    <span className="text-[10px] font-semibold uppercase tracking-wider opacity-70">{chip.sub}</span>
                  </div>
                  <div className="text-xl font-black">{chip.value}</div>
                  <div className="text-[11px] font-semibold leading-tight opacity-80">{chip.label}</div>
                </div>
              ))}
            </div>
          );
        })()}

        {/* ── C. MONTH COMPARISON ── */}
        <SectionLabel icon={<Scale className="h-3.5 w-3.5" />} label={isAr ? "التقارير المالية" : "Rapports financiers"} />
        {(() => {
          const now = new Date();
          const monthNames = isAr
            ? ["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"]
            : ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
          const thisMonthName = monthNames[now.getMonth()];
          const lastMonthName = monthNames[(now.getMonth() + 11) % 12];
          const thisMonthOrdCnt = stats.monthOrders;
          const lastMonthOrdCnt = stats.lastMonthOrders;
          const thisRevenue = stats.monthRevenue;
          const lastRevenue = stats.lastMonthRevenue;
          const revenueChange = lastRevenue > 0 ? Math.round(((thisRevenue - lastRevenue) / lastRevenue) * 100) : null;
          const ordersChange = lastMonthOrdCnt > 0 ? Math.round(((thisMonthOrdCnt - lastMonthOrdCnt) / lastMonthOrdCnt) * 100) : null;
          return (
            <div className="surface-card overflow-hidden p-0">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
                <div className="flex items-center gap-2 font-bold text-slate-800">
                  <TrendingUp className="h-4 w-4 text-indigo-500" />
                  {isAr ? "مقارنة الأشهر" : "Month Comparison"}
                </div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{lastMonthName} vs {thisMonthName}</span>
              </div>
              <div className="grid grid-cols-2 divide-x divide-slate-100 rtl:divide-x-reverse">
                {/* Last month */}
                <div className="px-5 py-4 space-y-1.5">
                  <div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">{lastMonthName}</div>
                  <div className="text-2xl font-black text-slate-600">{lastMonthOrdCnt}</div>
                  <div className="text-[11px] text-slate-400">{isAr ? "طلب" : "orders"}</div>
                  <div className="text-base font-bold text-slate-600">{lastRevenue > 0 ? formatCurrency(lastRevenue, language) : "—"}</div>
                  <div className="text-[11px] text-slate-400">{isAr ? "إيرادات" : "revenue"}</div>
                  {stats.lastMonthProfit > 0 && (
                    <>
                      <div className="text-sm font-black text-emerald-600">{formatCurrency(stats.lastMonthProfit, language)}</div>
                      <div className="text-[11px] text-emerald-500">{isAr ? "ربح إجمالي" : "gross profit"}</div>
                    </>
                  )}
                </div>
                {/* This month */}
                <div className="px-5 py-4 space-y-1.5">
                  <div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-teal-500">{thisMonthName} {isAr ? "(الحالي)" : "(current)"}</div>
                  <div className="flex items-baseline gap-2">
                    <div className="text-2xl font-black text-slate-800">{thisMonthOrdCnt}</div>
                    {ordersChange !== null && (
                      <span className={`text-xs font-bold ${ordersChange >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                        {ordersChange >= 0 ? "↑" : "↓"}{Math.abs(ordersChange)}%
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-400">{isAr ? "طلب" : "orders"}</div>
                  <div className="flex items-baseline gap-2">
                    <div className="text-base font-bold text-slate-800">{thisRevenue > 0 ? formatCurrency(thisRevenue, language) : "—"}</div>
                    {revenueChange !== null && (
                      <span className={`text-xs font-bold ${revenueChange >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                        {revenueChange >= 0 ? "↑" : "↓"}{Math.abs(revenueChange)}%
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-400">{isAr ? "إيرادات" : "revenue"}</div>
                  {stats.monthProfit > 0 && (
                    <>
                      <div className="flex items-baseline gap-1.5">
                        <div className="text-sm font-black text-emerald-600">{formatCurrency(stats.monthProfit, language)}</div>
                        {stats.lastMonthProfit > 0 && (
                          <span className={`text-xs font-bold ${stats.monthProfit >= stats.lastMonthProfit ? "text-emerald-600" : "text-rose-600"}`}>
                            {stats.monthProfit >= stats.lastMonthProfit ? "↑" : "↓"}{Math.abs(Math.round(((stats.monthProfit - stats.lastMonthProfit) / stats.lastMonthProfit) * 100))}%
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-emerald-500">{isAr ? "ربح إجمالي" : "gross profit"}</div>
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })()}

        {/* ── P&L STATEMENT ── */}
        {(stats.totalGrossProfit ?? 0) > 0 && (() => {
          const revenue = stats.revenue ?? 0;
          const grossProfit = stats.totalGrossProfit ?? 0;
          const cogs = Math.max(0, revenue - grossProfit);
          const grossMargin = revenue > 0 ? Math.round((grossProfit / revenue) * 100) : 0;
          const expenses = stats.totalExpenses ?? 0;
          const netOperating = grossProfit - expenses;
          const netMargin = revenue > 0 ? Math.round((netOperating / revenue) * 100) : 0;
          const profitable = netOperating >= 0;
          return (
            <div className="surface-card overflow-hidden p-0">
              <div className={`flex items-center justify-between border-b px-5 py-3.5 ${profitable ? "border-emerald-100 bg-emerald-50/50" : "border-rose-100 bg-rose-50/50"}`}>
                <div className="flex items-center gap-2 font-bold text-slate-800">
                  <Scale className="h-4 w-4 text-amber-500" />
                  {isAr ? "بيان الأرباح والخسائر (P&L)" : "Profit & Loss Statement"}
                </div>
                <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-black ${profitable ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"}`}>
                  {isAr ? "هامش صافي" : "net margin"} {netMargin}%
                </span>
              </div>
              <div className="grid grid-cols-2 divide-x divide-y divide-slate-100 sm:grid-cols-4 rtl:divide-x-reverse">
                <div className="px-5 py-4">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">{isAr ? "إجمالي الإيرادات" : "Total Revenue"}</div>
                  <div className="text-xl font-black text-slate-800">{formatCurrency(Math.round(revenue), language)}</div>
                  <div className="mt-1 text-[10px] text-slate-400">{isAr ? "من الطلبات المسلمة" : "from delivered orders"}</div>
                </div>
                <div className="px-5 py-4">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">{isAr ? "تكلفة البضاعة المباعة" : "Cost of Goods Sold"}</div>
                  <div className="text-xl font-black text-rose-600">−{formatCurrency(Math.round(cogs), language)}</div>
                  <div className="mt-1 text-[10px] text-slate-400">{isAr ? "سعر شراء المنتجات المباعة" : "purchase cost of sold items"}</div>
                </div>
                <div className="px-5 py-4">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">{isAr ? "الربح الإجمالي" : "Gross Profit"}</div>
                  <div className="text-xl font-black text-emerald-600">+{formatCurrency(Math.round(grossProfit), language)}</div>
                  <div className="mt-1 flex items-center gap-1">
                    <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">{grossMargin}%</span>
                    <span className="text-[10px] text-slate-400">{isAr ? "هامش إجمالي" : "gross margin"}</span>
                  </div>
                </div>
                <div className="px-5 py-4">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">{isAr ? "صافي الربح التشغيلي" : "Net Operating Profit"}</div>
                  <div className={`text-xl font-black ${profitable ? "text-emerald-700" : "text-rose-700"}`}>
                    {profitable ? "+" : ""}{formatCurrency(Math.round(netOperating), language)}
                  </div>
                  <div className="mt-1 flex items-center gap-1">
                    <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${profitable ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"}`}>{netMargin}%</span>
                    <span className="text-[10px] text-slate-400">{isAr ? "بعد المصاريف" : "after expenses"}</span>
                  </div>
                </div>
              </div>
              {/* Flow bar */}
              <div className="border-t border-slate-100 px-5 py-3">
                <div className="mb-2 flex justify-between text-[10px] text-slate-400">
                  <span>{isAr ? "تدفق الإيراد" : "Revenue flow"}</span>
                  <span>{isAr ? "من" : "of"} {formatCurrency(Math.round(revenue), language)}</span>
                </div>
                <div className="flex h-3 overflow-hidden rounded-full bg-slate-100">
                  {cogs > 0 && (
                    <div className="bg-rose-400 transition-all" style={{ width: `${revenue > 0 ? Math.min(99, Math.round((cogs / revenue) * 100)) : 0}%` }} title={`COGS: ${formatCurrency(Math.round(cogs), language)}`} />
                  )}
                  {expenses > 0 && (
                    <div className="bg-orange-400 transition-all" style={{ width: `${revenue > 0 ? Math.min(99, Math.round((expenses / revenue) * 100)) : 0}%` }} title={`${isAr ? "مصاريف" : "Expenses"}: ${formatCurrency(Math.round(expenses), language)}`} />
                  )}
                  {netOperating > 0 && (
                    <div className="bg-emerald-500 transition-all" style={{ width: `${revenue > 0 ? Math.min(99, Math.round((netOperating / revenue) * 100)) : 0}%` }} title={`${isAr ? "صافي ربح" : "Net profit"}: ${formatCurrency(Math.round(netOperating), language)}`} />
                  )}
                </div>
                <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[9px] text-slate-400">
                  <span className="flex items-center gap-1">
                    <span className="inline-block h-1.5 w-1.5 rounded-full bg-rose-400" />
                    {isAr ? "تكلفة البضاعة" : "COGS"}: −{formatCurrency(Math.round(cogs), language)}
                  </span>
                  {expenses > 0 && (
                    <span className="flex items-center gap-1 text-orange-500">
                      <span className="inline-block h-1.5 w-1.5 rounded-full bg-orange-400" />
                      {isAr ? "مصاريف" : "Expenses"}: −{formatCurrency(Math.round(expenses), language)}
                    </span>
                  )}
                  <span className={`flex items-center gap-1 font-semibold ${profitable ? "text-emerald-600" : "text-rose-500"}`}>
                    <span className={`inline-block h-1.5 w-1.5 rounded-full ${profitable ? "bg-emerald-500" : "bg-rose-500"}`} />
                    {isAr ? "صافي ربح" : "Net profit"}: {profitable ? "+" : ""}{formatCurrency(Math.round(netOperating), language)}
                  </span>
                </div>
              </div>
            </div>
          );
        })()}

        {/* ── CAPITAL & GROWTH ── */}
        {stats.newCapitalInvested > 0 && (() => {
          const nc = stats.netCapital ?? 0;
          const np = stats.netProfit ?? 0;
          const gp = stats.capitalGrowthPct ?? 0;
          const inv = stats.newCapitalInvested ?? 0;
          const growing = gp >= 0;
          return (
            <div className={`surface-card overflow-hidden p-0 ring-2 ${growing ? "ring-emerald-200" : "ring-rose-200"}`}>
              <div className={`flex items-center justify-between border-b px-5 py-3.5 ${growing ? "border-emerald-100 bg-emerald-50/60" : "border-rose-100 bg-rose-50/60"}`}>
                <div className="flex items-center gap-2 font-bold text-slate-800">
                  <TrendingUp className={`h-4 w-4 ${growing ? "text-emerald-600" : "text-rose-600"}`} />
                  {isAr ? "رأس المال والنمو" : "Capital & Growth"}
                </div>
                <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-black ${growing ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"}`}>
                  {growing ? "▲" : "▼"} {Math.abs(gp)}% {isAr ? (growing ? "نمو" : "انخفاض") : (growing ? "growth" : "decline")}
                </span>
              </div>
              <div className="grid grid-cols-2 divide-x divide-y divide-slate-100 sm:grid-cols-4 rtl:divide-x-reverse">
                <div className="px-5 py-4">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">{isAr ? "رأس المال الحالي" : "Current Capital"}</div>
                  <div className="text-xl font-black text-slate-800">{formatCurrency(Math.round(nc), language)}</div>
                  <div className="mt-1 text-[10px] text-slate-400">{isAr ? "مخزون + إيرادات + طريق − مصاريف" : "inventory + revenue + transit − expenses"}</div>
                </div>
                <div className="px-5 py-4">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">{isAr ? "رأس المال المستثمر" : "Capital Invested"}</div>
                  <div className="text-xl font-black text-slate-600">{formatCurrency(Math.round(inv), language)}</div>
                  <div className="mt-1 text-[10px] text-slate-400">{isAr ? "إجمالي ما أضفته من مال جديد" : "total new money you put in"}</div>
                </div>
                <div className="px-5 py-4">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">{isAr ? "صافي الربح" : "Net Profit"}</div>
                  <div className={`text-xl font-black ${np >= 0 ? "text-emerald-700" : "text-rose-700"}`}>{np >= 0 ? "+" : ""}{formatCurrency(Math.round(np), language)}</div>
                  <div className="mt-1 text-[10px] text-slate-400">{isAr ? "رأس المال الحالي − المستثمر" : "current capital − invested"}</div>
                </div>
                <div className="px-5 py-4">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">{isAr ? "الأموال في الطريق" : "In-Transit Funds"}</div>
                  <div className="text-xl font-black text-sky-700">{stats.inTransitAmount > 0 ? formatCurrency(stats.inTransitAmount, language) : "—"}</div>
                  <div className="mt-1 text-[10px] text-slate-400">{stats.inTransitOrders} {isAr ? "طلب مشحون لم يُسلَّم" : "shipped, not delivered"}</div>
                </div>
              </div>
              {/* Capital breakdown bar */}
              {nc > 0 && (
                <div className="border-t border-slate-100 px-5 py-3">
                  <div className="mb-1.5 flex justify-between text-[10px] text-slate-400">
                    <span>{isAr ? "تكوين رأس المال" : "Capital breakdown"}</span>
                    <span>{formatCurrency(Math.round(nc), language)}</span>
                  </div>
                  <div className="flex h-2.5 overflow-hidden rounded-full bg-slate-100">
                    {[
                      { val: stats.inventoryCost, color: "bg-violet-500", label: isAr ? "مخزون" : "Inventory" },
                      { val: stats.revenue, color: "bg-emerald-500", label: isAr ? "إيرادات محصلة" : "Revenue" },
                      { val: stats.inTransitAmount, color: "bg-sky-400", label: isAr ? "في الطريق" : "In-transit" },
                      { val: stats.totalStoreSalesRevenue, color: "bg-teal-400", label: isAr ? "مبيعات محل" : "Store sales" },
                    ].filter(s => s.val > 0).map(s => (
                      <div key={s.label} className={`${s.color}`} style={{ width: `${Math.min(100, Math.round((s.val / Math.max(nc, 1)) * 100))}%` }} title={`${s.label}: ${formatCurrency(s.val, language)}`} />
                    ))}
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[9px] text-slate-400">
                    {[
                      { val: stats.inventoryCost, color: "bg-violet-500", label: isAr ? "مخزون بالتكلفة" : "Inventory at cost" },
                      { val: stats.revenue, color: "bg-emerald-500", label: isAr ? "إيرادات محصلة" : "Collected revenue" },
                      { val: stats.inTransitAmount, color: "bg-sky-400", label: isAr ? "أموال في الطريق" : "In-transit" },
                      { val: stats.totalStoreSalesRevenue, color: "bg-teal-400", label: isAr ? "مبيعات المحل" : "Store sales" },
                    ].filter(s => s.val > 0).map(s => (
                      <span key={s.label} className="flex items-center gap-1">
                        <span className={`inline-block h-1.5 w-1.5 rounded-full ${s.color}`} />
                        {s.label}: {formatCurrency(s.val, language)}
                      </span>
                    ))}
                    {stats.totalExpenses > 0 && (
                      <span className="flex items-center gap-1 text-rose-400">
                        <span className="inline-block h-1.5 w-1.5 rounded-full bg-rose-400" />
                        {isAr ? "مصاريف: −" : "Expenses: −"}{formatCurrency(stats.totalExpenses, language)}
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })()}

        {/* ── PROFESSIONAL KPIs ── */}
        {(() => {
          const revenue = stats.revenue ?? 0;
          const gross = stats.totalGrossProfit ?? 0;
          const expenses = stats.totalExpenses ?? 0;
          const aov = stats.deliveredOrders > 0 ? Math.round(revenue / stats.deliveredOrders) : 0;
          const grossMargin = revenue > 0 ? Math.round((gross / revenue) * 100) : 0;
          const netOp = gross - expenses;
          const netMargin = revenue > 0 ? Math.round((netOp / revenue) * 100) : 0;
          const monthGrossMargin = stats.monthRevenue > 0 && stats.monthProfit > 0 ? Math.round((stats.monthProfit / stats.monthRevenue) * 100) : 0;
          const monthNet = stats.monthProfit - expenses; // rough: all expenses vs month profit
          const monthVsLast = stats.lastMonthRevenue > 0 ? Math.round(((stats.monthRevenue - stats.lastMonthRevenue) / stats.lastMonthRevenue) * 100) : null;
          const profitVsLast = stats.lastMonthProfit > 0 ? Math.round(((stats.monthProfit - stats.lastMonthProfit) / stats.lastMonthProfit) * 100) : null;
          const kpis = [
            {
              label: isAr ? "هامش ربح الشهر" : "Month Gross Margin",
              value: monthGrossMargin > 0 ? `${monthGrossMargin}%` : "—",
              sub: isAr ? "ربح ÷ إيرادات الشهر" : "profit ÷ month revenue",
              color: monthGrossMargin >= 20 ? "text-emerald-700" : monthGrossMargin > 0 ? "text-amber-700" : "text-slate-400",
              bg: monthGrossMargin >= 20 ? "bg-emerald-50 border-emerald-200" : monthGrossMargin > 0 ? "bg-amber-50 border-amber-200" : "bg-slate-50 border-slate-200",
              badge: profitVsLast != null ? { val: profitVsLast, label: isAr ? "vs الشهر الماضي" : "vs last month" } : null,
            },
            {
              label: isAr ? "متوسط قيمة الطلب" : "Avg Order Value",
              value: aov > 0 ? formatCurrency(aov, language) : "—",
              sub: isAr ? `من ${stats.deliveredOrders} طلب مكتمل` : `from ${stats.deliveredOrders} delivered`,
              color: "text-sky-700",
              bg: "bg-sky-50 border-sky-200",
              badge: null,
            },
            {
              label: isAr ? "صافي الربح التشغيلي" : "Net Operating Profit",
              value: gross > 0 ? (netOp >= 0 ? "+" : "") + formatCurrency(Math.round(netOp), language) : "—",
              sub: isAr ? "ربح إجمالي − مصاريف" : "gross profit − all expenses",
              color: netOp >= 0 ? "text-emerald-700" : "text-rose-700",
              bg: netOp >= 0 ? "bg-emerald-50 border-emerald-200" : "bg-rose-50 border-rose-200",
              badge: gross > 0 ? { val: netMargin, label: isAr ? "هامش صافي" : "net margin" } : null,
            },
            {
              label: isAr ? "نمو الإيرادات" : "Revenue Growth",
              value: monthVsLast != null ? `${monthVsLast >= 0 ? "+" : ""}${monthVsLast}%` : "—",
              sub: isAr ? "هذا الشهر vs الماضي" : "this month vs last",
              color: monthVsLast == null ? "text-slate-400" : monthVsLast >= 0 ? "text-emerald-700" : "text-rose-700",
              bg: monthVsLast == null ? "bg-slate-50 border-slate-200" : monthVsLast >= 0 ? "bg-emerald-50 border-emerald-200" : "bg-rose-50 border-rose-200",
              badge: null,
            },
          ];
          return (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {kpis.map((k) => (
                <div key={k.label} className={`rounded-2xl border px-4 py-3.5 ${k.bg}`}>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">{k.label}</div>
                  <div className={`text-xl font-black ${k.color}`}>{k.value}</div>
                  <div className="mt-0.5 text-[10px] text-slate-400">{k.sub}</div>
                  {k.badge && (
                    <div className={`mt-1.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${k.badge.val >= 0 ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"}`}>
                      {k.badge.val >= 0 ? "▲" : "▼"} {Math.abs(k.badge.val)}% {k.badge.label}
                    </div>
                  )}
                </div>
              ))}
            </div>
          );
        })()}

        {/* ── 6-MONTH PROFIT & REVENUE CHART ── */}
        {stats.monthlyRevenueSeries && stats.monthlyRevenueSeries.length > 0 && (() => {
          const series = stats.monthlyRevenueSeries;
          const maxRev = Math.max(...series.map(m => m.revenue), 1);
          const totalSixMonthsRevenue = series.reduce((s, m) => s + m.revenue, 0);
          const totalSixMonthsProfit = series.reduce((s, m) => s + m.profit, 0);
          const avgMargin = totalSixMonthsRevenue > 0 ? Math.round((totalSixMonthsProfit / totalSixMonthsRevenue) * 100) : 0;
          // Cumulative profit per month
          let cumProfit = 0;
          const cumProfitSeries = series.map(m => { cumProfit += m.profit; return cumProfit; });
          const maxCumProfit = Math.max(...cumProfitSeries, 1);
          return (
            <div className="surface-card overflow-hidden p-0">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
                <div className="flex items-center gap-2 font-bold text-slate-800">
                  <TrendingUp className="h-4 w-4 text-emerald-500" />
                  {isAr ? "نمو الأرباح — آخر 6 أشهر" : "Profit Growth — last 6 months"}
                </div>
                <div className="flex items-center gap-2">
                  {avgMargin > 0 && (
                    <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-black text-emerald-800">
                      {isAr ? "متوسط هامش" : "avg margin"} {avgMargin}%
                    </span>
                  )}
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{isAr ? "ربح 6 أشهر:" : "6-mo profit:"} {formatCurrency(Math.round(totalSixMonthsProfit), language)}</span>
                </div>
              </div>
              <div className="px-5 pt-4 pb-2">
                {/* Bars */}
                <div className="flex items-end gap-2 h-32">
                  {series.map((m, i) => {
                    const revPct = maxRev > 0 ? (m.revenue / maxRev) * 100 : 0;
                    const profPct = maxRev > 0 ? (m.profit / maxRev) * 100 : 0;
                    const isCurrentMonth = i === series.length - 1;
                    const margin = m.revenue > 0 ? Math.round((m.profit / m.revenue) * 100) : 0;
                    return (
                      <div key={m.label} className="flex flex-1 flex-col items-center gap-0.5">
                        <div className="text-[8px] font-bold text-slate-500">
                          {m.revenue > 0 ? `${Math.round(m.revenue / 1000)}k` : ""}
                        </div>
                        <div className="relative w-full" style={{ height: "80px" }}>
                          {/* Revenue bar (full width, muted) */}
                          <div
                            className={`absolute bottom-0 w-full rounded-t-md transition-all ${isCurrentMonth ? "bg-indigo-200" : "bg-slate-200"}`}
                            style={{ height: `${Math.max(revPct, m.revenue > 0 ? 4 : 0)}%` }}
                            title={`${m.label}: ${isAr ? "إيرادات" : "Revenue"} ${formatCurrency(m.revenue, language)}`}
                          />
                          {/* Profit bar (half width, centered, vivid) */}
                          {m.profit > 0 && (
                            <div
                              className={`absolute bottom-0 rounded-t-md transition-all ${isCurrentMonth ? "bg-emerald-500" : "bg-emerald-400"}`}
                              style={{ height: `${Math.max(profPct, 2)}%`, width: "55%", left: "22.5%" }}
                              title={`${m.label}: ${isAr ? "ربح" : "Profit"} ${formatCurrency(m.profit, language)}`}
                            />
                          )}
                          {/* Cumulative profit dot */}
                          {cumProfitSeries[i] > 0 && (
                            <div
                              className="absolute left-1/2 -translate-x-1/2 h-2 w-2 rounded-full bg-amber-400 ring-2 ring-white"
                              style={{ bottom: `${Math.max((cumProfitSeries[i] / maxCumProfit) * 80, 4)}%` }}
                              title={`${isAr ? "ربح تراكمي" : "Cumulative profit"}: ${formatCurrency(Math.round(cumProfitSeries[i]), language)}`}
                            />
                          )}
                        </div>
                        <div className={`text-[9px] font-semibold ${isCurrentMonth ? "text-indigo-600" : "text-slate-400"}`}>{m.label}</div>
                        {margin > 0 && <div className="text-[8px] font-black text-emerald-600">{margin}%</div>}
                      </div>
                    );
                  })}
                </div>
                {/* Cumulative profit tracker */}
                {totalSixMonthsProfit > 0 && (
                  <div className="mt-3 rounded-xl bg-emerald-50 border border-emerald-100 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <DollarSign className="h-3.5 w-3.5 text-emerald-600" />
                      <span className="text-[11px] font-bold text-emerald-800">{isAr ? "إجمالي الأرباح المتراكمة (6 أشهر)" : "Cumulative profit — 6 months"}</span>
                    </div>
                    <span className="text-base font-black text-emerald-700">{formatCurrency(Math.round(totalSixMonthsProfit), language)}</span>
                  </div>
                )}
                {/* Legend */}
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[9px] text-slate-400">
                  <span className="flex items-center gap-1"><span className="inline-block h-2 w-3 rounded bg-slate-200" />{isAr ? "إيرادات" : "Revenue"}</span>
                  <span className="flex items-center gap-1"><span className="inline-block h-2 w-3 rounded bg-emerald-400" />{isAr ? "ربح إجمالي" : "Gross profit"}</span>
                  <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-full bg-amber-400" />{isAr ? "ربح تراكمي" : "Cumulative profit"}</span>
                </div>
                {/* Month-over-month comparison */}
                {stats.lastMonthRevenue > 0 && (
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 border-t border-slate-100 pt-2">
                    <span className="flex items-center gap-1">
                      {isAr ? "هذا الشهر مقارنة بالماضي —" : "This month vs last —"}
                      {isAr ? " إيرادات:" : " revenue:"}
                      <span className={`font-bold ${stats.monthRevenue >= stats.lastMonthRevenue ? "text-emerald-600" : "text-rose-600"}`}>
                        {stats.monthRevenue >= stats.lastMonthRevenue ? "▲" : "▼"}{Math.abs(Math.round(((stats.monthRevenue - stats.lastMonthRevenue) / Math.max(stats.lastMonthRevenue, 1)) * 100))}%
                      </span>
                    </span>
                    {stats.lastMonthProfit > 0 && (
                      <span className="flex items-center gap-1">
                        {isAr ? "ربح:" : "profit:"}
                        <span className={`font-bold ${stats.monthProfit >= stats.lastMonthProfit ? "text-emerald-600" : "text-rose-600"}`}>
                          {stats.monthProfit >= stats.lastMonthProfit ? "▲" : "▼"}{Math.abs(Math.round(((stats.monthProfit - stats.lastMonthProfit) / Math.max(stats.lastMonthProfit, 1)) * 100))}%
                        </span>
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {/* ── ORDERS PIPELINE ── */}
        <SectionLabel icon={<ShoppingCart className="h-3.5 w-3.5" />} label={isAr ? "الطلبات" : "Commandes"} />
        {(() => {
          const isAr = language === "ar";
          const pipeline = [
            { label: isAr ? "انتظار" : "Pending", count: orders.filter(o => o.status === "PENDING_AI_CONFIRMATION" || o.status === "AWAITING_CALL_CONFIRMATION").length, color: "bg-amber-500", text: "text-amber-700", bg: "bg-amber-50", border: "border-amber-200", urgent: true },
            { label: isAr ? "مؤكد" : "Confirmed", count: orders.filter(o => o.status === "CONFIRMED" || o.status === "PROCESSING").length, color: "bg-sky-500", text: "text-sky-700", bg: "bg-sky-50", border: "border-sky-200", urgent: false },
            { label: isAr ? "شُحن" : "Shipped", count: orders.filter(o => o.status === "SHIPPED").length, color: "bg-indigo-500", text: "text-indigo-700", bg: "bg-indigo-50", border: "border-indigo-200", urgent: false },
            { label: isAr ? "مُسلَّم" : "Delivered", count: orders.filter(o => o.status === "DELIVERED" || o.status === "PICKED_UP").length, color: "bg-emerald-500", text: "text-emerald-700", bg: "bg-emerald-50", border: "border-emerald-200", urgent: false },
            { label: isAr ? "ملغى" : "Cancelled", count: orders.filter(o => o.status === "CANCELLED" || o.status === "RETURNED" || o.status === "FAILED").length, color: "bg-rose-400", text: "text-rose-700", bg: "bg-rose-50", border: "border-rose-200", urgent: false },
          ];
          const total = orders.length || 1;
          return (
          <div className="surface-card overflow-hidden p-0">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
              <div className="flex items-center gap-2 font-bold text-slate-800">
                <TrendingUp className="h-4 w-4 text-teal-600" />
                {isAr ? "مسار الطلبات" : "Orders Pipeline"}
              </div>
              <span className="text-xs font-semibold text-slate-400">{isAr ? `${orders.length} طلب إجمالي` : `${orders.length} total`}</span>
            </div>
            {/* Progress bar */}
            <div className="px-5 pt-4">
              <div className="flex h-3 overflow-hidden rounded-full bg-slate-100">
                {pipeline.map(s => s.count > 0 && (
                  <div key={s.label} className={`${s.color} transition-all`} style={{ width: `${(s.count / total) * 100}%` }} title={`${s.label}: ${s.count}`} />
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-px bg-slate-100 sm:grid-cols-5 mt-4 border-t border-slate-100">
              {pipeline.map(s => (
                <div key={s.label} className={`flex flex-col items-center gap-1 ${s.bg} px-3 py-3 text-center`}>
                  <div className={`text-2xl font-black ${s.text} ${s.urgent && s.count > 0 ? "animate-pulse" : ""}`}>{s.count}</div>
                  <div className={`text-[10px] font-bold uppercase tracking-wider ${s.text} opacity-70`}>{s.label}</div>
                  <div className="text-[9px] text-slate-400">{Math.round((s.count / total) * 100)}%</div>
                </div>
              ))}
            </div>
          </div>
          );
        })()}

        {/* ── 7-DAY REVENUE SPARKLINE + RECENT ORDERS ── */}
        {(() => {
          const isAr = language === "ar";
          const today = new Date();
          const sevenDays = Array.from({ length: 7 }, (_, i) => {
            const d = new Date(today);
            d.setDate(d.getDate() - (6 - i));
            return d.toLocaleDateString("en-CA");
          });
          const revenueByDay = sevenDays.map(day => ({
            day,
            label: new Date(day).toLocaleDateString(isAr ? "ar-DZ" : "fr-DZ", { weekday: "short" }),
            revenue: orders
              .filter(o => (o.status === "DELIVERED" || o.status === "PICKED_UP") && new Date(o.createdAt).toLocaleDateString("en-CA") === day)
              .reduce((sum, o) => sum + o.total, 0),
          }));
          const maxRev = Math.max(...revenueByDay.map(d => d.revenue), 1);
          const recentOrders = [...orders].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 6);
          const statusColors: Record<string, string> = {
            PENDING_AI_CONFIRMATION: "bg-slate-100 text-slate-600",
            AWAITING_CALL_CONFIRMATION: "bg-amber-100 text-amber-700",
            CONFIRMED: "bg-sky-100 text-sky-700",
            PROCESSING: "bg-blue-100 text-blue-700",
            SHIPPED: "bg-indigo-100 text-indigo-700",
            DELIVERED: "bg-emerald-100 text-emerald-700",
            PICKED_UP: "bg-emerald-100 text-emerald-700",
            CANCELLED: "bg-rose-100 text-rose-700",
            RETURNED: "bg-rose-100 text-rose-700",
            FAILED: "bg-rose-100 text-rose-700",
          };
          const statusAr: Record<string, string> = {
            PENDING_AI_CONFIRMATION: "انتظار", AWAITING_CALL_CONFIRMATION: "انتظار مكالمة",
            CONFIRMED: "مؤكد", PROCESSING: "جاري", SHIPPED: "شُحن",
            DELIVERED: "مُسلَّم", PICKED_UP: "استُلم", CANCELLED: "ملغى",
            RETURNED: "مُرجع", FAILED: "فشل",
          };
          return (
          <div className="grid gap-4 lg:grid-cols-2">
            {/* Sparkline */}
            <div className="surface-card overflow-hidden">
              <div className="mb-4 flex items-center gap-2 font-bold text-slate-800">
                <BarChart3 className="h-4 w-4 text-indigo-500" />
                {isAr ? "إيرادات آخر 7 أيام" : "Revenue last 7 days"}
              </div>
              <div className="flex items-end gap-1.5 h-24">
                {revenueByDay.map((day, i) => (
                  <div key={i} className="flex flex-1 flex-col items-center gap-1">
                    <div className="relative flex w-full justify-center" style={{ height: "72px" }}>
                      <div
                        className={`w-full rounded-t-md ${i === 6 ? "bg-teal-500" : "bg-slate-200"} transition-all`}
                        style={{ height: `${Math.max(4, (day.revenue / maxRev) * 72)}px`, alignSelf: "flex-end" }}
                        title={formatCurrency(day.revenue, language)}
                      />
                    </div>
                    <div className="text-[9px] font-medium text-slate-400 truncate w-full text-center">{day.label}</div>
                  </div>
                ))}
              </div>
              <div className="mt-2 flex justify-between text-xs text-slate-400">
                <span>{isAr ? "أبعد يوم" : "7 days ago"}</span>
                <span className="font-semibold text-teal-600">{formatCurrency(revenueByDay[6]?.revenue ?? 0, language)} {isAr ? "اليوم" : "today"}</span>
              </div>
            </div>

            {/* Recent orders */}
            <div className="surface-card overflow-hidden p-0">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
                <div className="flex items-center gap-2 font-bold text-slate-800">
                  <Package className="h-4 w-4 text-slate-500" />
                  {isAr ? "آخر الطلبات" : "Recent orders"}
                </div>
                <Link to="/gestion/orders" className="text-xs font-semibold text-teal-700 hover:underline">{isAr ? "عرض الكل" : "View all"}</Link>
              </div>
              <div className="divide-y divide-slate-50">
                {recentOrders.map(o => (
                  <div key={o._id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-slate-900 truncate">{o.customer.fullName}</div>
                      <div className="text-[11px] text-slate-400" dir="ltr">{o.orderNumber}</div>
                      {o.items[0]?.productSlug && (
                        <a
                          href={`/products/${o.items[0].productSlug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-teal-600 hover:underline"
                        >
                          <ExternalLink className="h-2.5 w-2.5" />
                          {getLocalizedText(o.items[0].productName, language)}
                          {o.items.length > 1 && <span className="text-slate-400">+{o.items.length - 1}</span>}
                        </a>
                      )}
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <div className="text-sm font-bold text-slate-900">{formatCurrency(o.total, language)}</div>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${statusColors[o.status] ?? "bg-slate-100 text-slate-600"}`}>
                        {isAr ? (statusAr[o.status] ?? o.status) : o.status.replace(/_/g, " ")}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
          );
        })()}

        {/* ── D+E. DELIVERY TYPE BREAKDOWN + TOP WILAYAS ── */}
        {(() => {
          const homeDelivery = orders.filter((o) => o.deliveryType === "HOME_DELIVERY");
          const deskPickup = orders.filter((o) => o.deliveryType === "DESK_PICKUP");
          const homeRevenue = homeDelivery.filter((o) => o.status === "DELIVERED").reduce((s, o) => s + o.total, 0);
          const deskRevenue = deskPickup.filter((o) => o.status === "PICKED_UP").reduce((s, o) => s + o.total, 0);
          const totalOrders = orders.length || 1;

          const wilayaMap = new Map<string, number>();
          orders.forEach((o) => {
            const w = o.customer?.wilaya;
            if (!w) return;
            const name = typeof w === "string"
              ? w
              : ((w as { name?: { ar?: string; fr?: string; en?: string } })?.name?.[language as "ar" | "fr" | "en"] ?? String(w));
            if (name && name !== "undefined" && name !== "null") {
              wilayaMap.set(name, (wilayaMap.get(name) ?? 0) + 1);
            }
          });
          const topWilayas = [...wilayaMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
          const maxWilaya = topWilayas[0]?.[1] ?? 1;

          return (
            <div className="grid gap-4 lg:grid-cols-2">
              {/* D. Delivery type breakdown */}
              <div className="surface-card overflow-hidden p-0">
                <div className="flex items-center gap-2 border-b border-slate-100 px-5 py-3.5 font-bold text-slate-800">
                  <Truck className="h-4 w-4 text-sky-500" />
                  {isAr ? "نوع التوصيل" : "Delivery Type"}
                </div>
                <div className="grid grid-cols-2 divide-x divide-slate-100 rtl:divide-x-reverse">
                  {/* Home delivery */}
                  <div className="flex flex-col gap-2 px-5 py-4">
                    <div className="flex items-center gap-2">
                      <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-sky-50">
                        <Truck className="h-5 w-5 text-sky-500" />
                      </div>
                      <div className="text-[11px] font-semibold text-slate-500">{isAr ? "التوصيل للمنزل" : "Home Delivery"}</div>
                    </div>
                    <div className="text-2xl font-black text-sky-700">{homeDelivery.length}</div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      {Math.round((homeDelivery.length / totalOrders) * 100)}% {isAr ? "من الطلبات" : "of orders"}
                    </div>
                    {homeRevenue > 0 && (
                      <div className="mt-1 rounded-xl bg-sky-50 px-3 py-1.5 text-xs font-bold text-sky-700">
                        {formatCurrency(homeRevenue, language)}
                      </div>
                    )}
                  </div>
                  {/* Desk pickup */}
                  <div className="flex flex-col gap-2 px-5 py-4">
                    <div className="flex items-center gap-2">
                      <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-indigo-50">
                        <Store className="h-5 w-5 text-indigo-500" />
                      </div>
                      <div className="text-[11px] font-semibold text-slate-500">{isAr ? "الاستلام من المكتب" : "Desk Pickup"}</div>
                    </div>
                    <div className="text-2xl font-black text-indigo-700">{deskPickup.length}</div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      {Math.round((deskPickup.length / totalOrders) * 100)}% {isAr ? "من الطلبات" : "of orders"}
                    </div>
                    {deskRevenue > 0 && (
                      <div className="mt-1 rounded-xl bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700">
                        {formatCurrency(deskRevenue, language)}
                      </div>
                    )}
                  </div>
                </div>
                {/* Progress bar */}
                <div className="border-t border-slate-100 px-5 py-3">
                  <div className="flex h-2.5 overflow-hidden rounded-full bg-slate-100">
                    <div className="bg-sky-400 transition-all" style={{ width: `${Math.round((homeDelivery.length / totalOrders) * 100)}%` }} />
                    <div className="bg-indigo-400 transition-all" style={{ width: `${Math.round((deskPickup.length / totalOrders) * 100)}%` }} />
                  </div>
                </div>
              </div>

              {/* E. Top wilayas */}
              <div className="surface-card overflow-hidden p-0">
                <div className="flex items-center gap-2 border-b border-slate-100 px-5 py-3.5 font-bold text-slate-800">
                  <MapPin className="h-4 w-4 text-rose-500" />
                  {isAr ? "أكثر الولايات طلباً" : "Top Wilayas"}
                </div>
                {topWilayas.length === 0 ? (
                  <div className="px-5 py-6 text-center text-sm text-slate-400">{isAr ? "لا توجد بيانات" : "No data yet"}</div>
                ) : (
                  <div className="divide-y divide-slate-50">
                    {topWilayas.map(([name, count], i) => (
                      <div key={name} className="flex items-center gap-3 px-5 py-2.5">
                        <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-black ${i === 0 ? "bg-amber-400 text-white" : i === 1 ? "bg-slate-300 text-slate-700" : i === 2 ? "bg-orange-300 text-white" : "bg-slate-100 text-slate-500"}`}>
                          {i + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="mb-1 flex items-center justify-between">
                            <span className="truncate text-sm font-semibold text-slate-800">{name}</span>
                            <span className="ms-2 shrink-0 text-xs font-bold text-slate-500">{count} {isAr ? "طلب" : "orders"}</span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-teal-400 to-teal-500 transition-all"
                              style={{ width: `${Math.round((count / maxWilaya) * 100)}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {/* ── INVENTORY STATS ── */}
        {(() => {
          const isAr = language === "ar";
          const totalUnits = stats.totalAvailableUnits ?? 0;
          const soldUnits = stats.totalSoldUnits ?? 0;
          const invCost = stats.inventoryCost ?? 0;
          const potRev = stats.potentialRevenue ?? 0;
          const potProfit = stats.potentialProfit ?? 0;
          const marginPct = potRev > 0 ? Math.round((potProfit / potRev) * 100) : 0;
          const costPct = potRev > 0 ? Math.round((invCost / potRev) * 100) : 0;
          return (
          <div className="surface-card overflow-hidden p-0">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
              <div className="flex items-center gap-2 font-bold text-slate-800">
                <Package className="h-4 w-4 text-indigo-500" />
                {isAr ? "إحصائيات المخزون" : "Inventory Stats"}
              </div>
              <span className="text-[11px] font-medium text-slate-400">
                {isAr ? "بناءً على المخزون المتاح حالياً" : "Based on current available stock"}
              </span>
            </div>

            {/* Units row */}
            <div className="grid grid-cols-2 divide-x divide-slate-100 border-b border-slate-100 rtl:divide-x-reverse">
              <div className="flex items-center gap-3 px-5 py-4">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-teal-50">
                  <Package className="h-5 w-5 text-teal-600" />
                </div>
                <div>
                  <div className="text-2xl font-black text-teal-700">{totalUnits.toLocaleString()}</div>
                  <div className="text-[11px] font-semibold text-slate-400">{isAr ? "وحدة متاحة في المخزون" : "units in stock"}</div>
                </div>
              </div>
              <div className="flex items-center gap-3 px-5 py-4">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-slate-100">
                  <ShoppingCart className="h-5 w-5 text-slate-500" />
                </div>
                <div>
                  <div className="text-2xl font-black text-slate-700">{soldUnits.toLocaleString()}</div>
                  <div className="text-[11px] font-semibold text-slate-400">{isAr ? "مُباع (مُسلَّم فعلياً)" : "sold & delivered"}</div>
                </div>
              </div>
            </div>

            {/* Revenue equation */}
            <div className="px-5 py-4">
              <div className="mb-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {isAr ? "معادلة الربحية المتوقعة (من المخزون الحالي)" : "Expected profit equation (from current stock)"}
              </div>

              {/* Stacked bar */}
              {potRev > 0 ? (
                <div className="mb-3 overflow-hidden rounded-full" style={{ height: "10px", background: "#f1f5f9" }}>
                  <div className="flex h-full">
                    <div className="bg-rose-400 transition-all" style={{ width: `${costPct}%` }} title={isAr ? "التكلفة" : "Cost"} />
                    <div className="bg-emerald-400 transition-all" style={{ width: `${Math.max(0, marginPct)}%` }} title={isAr ? "الربح" : "Profit"} />
                  </div>
                </div>
              ) : null}

              <div className="grid grid-cols-3 gap-3">
                {/* Revenue */}
                <div className="rounded-2xl border border-sky-100 bg-sky-50 px-3 py-3 text-center">
                  <div className="text-[9px] font-bold uppercase tracking-wider text-sky-400 mb-1">
                    {isAr ? "إيرادات متوقعة" : "Revenue"}
                  </div>
                  <div className="text-sm font-black text-sky-700 leading-tight break-all">
                    {potRev > 0 ? formatCurrency(potRev, language) : "—"}
                  </div>
                  <div className="mt-1 text-[9px] text-sky-400">
                    {isAr ? "سعر البيع × الكمية" : "Sell price × qty"}
                  </div>
                </div>
                {/* Cost */}
                <div className="rounded-2xl border border-rose-100 bg-rose-50 px-3 py-3 text-center">
                  <div className="text-[9px] font-bold uppercase tracking-wider text-rose-400 mb-1">
                    {isAr ? "تكلفة الشراء" : "Cost"}
                  </div>
                  <div className="text-sm font-black text-rose-700 leading-tight break-all">
                    {invCost > 0 ? formatCurrency(invCost, language) : "—"}
                  </div>
                  <div className="mt-1 text-[9px] text-rose-400">
                    {isAr ? "سعر الشراء × الكمية" : "Buy price × qty"}
                  </div>
                </div>
                {/* Profit */}
                <div className={`rounded-2xl px-3 py-3 text-center border ${potProfit >= 0 ? "bg-emerald-50 border-emerald-100" : "bg-rose-50 border-rose-200"}`}>
                  <div className={`text-[9px] font-bold uppercase tracking-wider mb-1 ${potProfit >= 0 ? "text-emerald-500" : "text-rose-500"}`}>
                    {isAr ? "ربح صافٍ" : "Net profit"}
                  </div>
                  <div className={`text-sm font-black leading-tight break-all ${potProfit >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
                    {potRev > 0 ? formatCurrency(potProfit, language) : "—"}
                  </div>
                  {potRev > 0 && invCost > 0 ? (
                    <div className={`mt-1 text-[10px] font-bold ${potProfit >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                      {marginPct}% {isAr ? "هامش" : "margin"}
                    </div>
                  ) : (
                    <div className="mt-1 text-[9px] text-slate-400">
                      {isAr ? "أدخل سعر الشراء" : "Add buy prices"}
                    </div>
                  )}
                </div>
              </div>

              {/* Equation line */}
              {potRev > 0 && (
                <div className="mt-3 flex items-center justify-center gap-2 text-xs text-slate-400" dir="ltr">
                  <span className="font-semibold text-sky-600">{formatCurrency(potRev, language)}</span>
                  <span>−</span>
                  <span className="font-semibold text-rose-600">{formatCurrency(invCost, language)}</span>
                  <span>=</span>
                  <span className={`font-black ${potProfit >= 0 ? "text-emerald-600" : "text-rose-600"}`}>{formatCurrency(potProfit, language)}</span>
                </div>
              )}
            </div>
          </div>
          );
        })()}

        {/* ── INVENTORY DETAIL TABLE ── */}
        {(() => {
          const invProducts = products
            .filter((p) => p.status === "ACTIVE" && !p.isSoldOut && p.stock > 0 && !p.excludeFromProfits)
            .sort((a, b) => ((b.purchasePrice ?? 0) * b.stock) - ((a.purchasePrice ?? 0) * a.stock));
          if (invProducts.length === 0) return null;
          const totalInvValue = invProducts.reduce((s, p) => s + (p.purchasePrice ?? 0) * p.stock, 0);
          const totalInvSellValue = invProducts.reduce((s, p) => s + ((p.discountPrice ?? p.basePrice) * p.stock), 0);
          const totalInvProfit = totalInvSellValue - totalInvValue;
          return (
            <div className="surface-card overflow-hidden p-0">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
                <div className="flex items-center gap-2 font-bold text-slate-800">
                  <Package className="h-4 w-4 text-violet-500" />
                  {isAr ? "تفاصيل المخزون الحالي" : "Current Inventory Detail"}
                </div>
                <div className="flex items-center gap-3 text-[10px] text-slate-400">
                  <span>{isAr ? "تكلفة إجمالية:" : "Total cost:"} <span className="font-bold text-rose-600">{formatCurrency(totalInvValue, language)}</span></span>
                  {totalInvProfit > 0 && <span>{isAr ? "ربح متوقع:" : "Expected profit:"} <span className="font-bold text-emerald-600">{formatCurrency(totalInvProfit, language)}</span></span>}
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <tr>
                      <th className="px-4 py-2.5 text-start">{isAr ? "المنتج" : "Product"}</th>
                      <th className="px-4 py-2.5 text-center">{isAr ? "الكمية" : "Qty"}</th>
                      <th className="px-4 py-2.5 text-end">{isAr ? "سعر الشراء" : "Buy price"}</th>
                      <th className="px-4 py-2.5 text-end">{isAr ? "التكلفة الكلية" : "Total cost"}</th>
                      <th className="px-4 py-2.5 text-end">{isAr ? "سعر البيع" : "Sell price"}</th>
                      <th className="px-4 py-2.5 text-end">{isAr ? "ربح متوقع" : "Expected profit"}</th>
                      <th className="px-4 py-2.5 text-end">{isAr ? "هامش" : "Margin"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {invProducts.map((p) => {
                      const sellPrice = p.discountPrice ?? p.basePrice;
                      const buyCost = p.purchasePrice ?? 0;
                      const totalCost = buyCost * p.stock;
                      const totalSell = sellPrice * p.stock;
                      const profit = totalSell - totalCost;
                      const margin = sellPrice > 0 ? Math.round(((sellPrice - buyCost) / sellPrice) * 100) : 0;
                      return (
                        <tr key={p._id} className="hover:bg-slate-50">
                          <td className="px-4 py-2.5 font-medium text-slate-800">{getLocalizedText(p.name, language)}</td>
                          <td className="px-4 py-2.5 text-center font-bold text-teal-700">{p.stock}</td>
                          <td className="px-4 py-2.5 text-end text-rose-600">{buyCost > 0 ? formatCurrency(buyCost, language) : <span className="text-slate-300">—</span>}</td>
                          <td className="px-4 py-2.5 text-end font-bold text-rose-700">{buyCost > 0 ? formatCurrency(totalCost, language) : <span className="text-slate-300">—</span>}</td>
                          <td className="px-4 py-2.5 text-end text-sky-700">{formatCurrency(sellPrice, language)}</td>
                          <td className="px-4 py-2.5 text-end font-bold text-emerald-700">{buyCost > 0 ? formatCurrency(profit, language) : <span className="text-slate-300">—</span>}</td>
                          <td className="px-4 py-2.5 text-end">
                            {buyCost > 0 ? (
                              <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${margin >= 20 ? "bg-emerald-50 text-emerald-700" : margin >= 10 ? "bg-amber-50 text-amber-700" : "bg-rose-50 text-rose-700"}`}>
                                {margin}%
                              </span>
                            ) : <span className="text-slate-300">—</span>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot className="border-t-2 border-slate-200 bg-slate-50 text-[11px] font-bold">
                    <tr>
                      <td className="px-4 py-2.5 text-slate-600">{isAr ? "الإجمالي" : "Total"}</td>
                      <td className="px-4 py-2.5 text-center text-teal-700">{invProducts.reduce((s, p) => s + p.stock, 0)}</td>
                      <td className="px-4 py-2.5" />
                      <td className="px-4 py-2.5 text-end text-rose-700">{formatCurrency(totalInvValue, language)}</td>
                      <td className="px-4 py-2.5" />
                      <td className="px-4 py-2.5 text-end text-emerald-700">{formatCurrency(totalInvProfit, language)}</td>
                      <td className="px-4 py-2.5" />
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          );
        })()}

        {/* ── TOP PROFIT PRODUCTS (SOLD) ── */}
        {stats.topProfitProducts && stats.topProfitProducts.length > 0 && (
          <div className="surface-card overflow-hidden p-0">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
              <div className="flex items-center gap-2 font-bold text-slate-800">
                <TrendingUp className="h-4 w-4 text-emerald-500" />
                {isAr ? "أفضل المنتجات ربحاً (مُباع)" : "Most Profitable Products (Sold)"}
              </div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{isAr ? "من الطلبات المسلّمة" : "from delivered orders"}</span>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-4 py-2.5 text-start">#</th>
                    <th className="px-4 py-2.5 text-start">{isAr ? "المنتج" : "Product"}</th>
                    <th className="px-4 py-2.5 text-center">{isAr ? "وحدات مباعة" : "Units sold"}</th>
                    <th className="px-4 py-2.5 text-end">{isAr ? "إيرادات" : "Revenue"}</th>
                    <th className="px-4 py-2.5 text-end">{isAr ? "ربح إجمالي" : "Gross profit"}</th>
                    <th className="px-4 py-2.5 text-end">{isAr ? "هامش" : "Margin"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {stats.topProfitProducts.map((p, i) => {
                    const margin = p.revenue > 0 ? Math.round((p.profit / p.revenue) * 100) : 0;
                    return (
                      <tr key={p.productId} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5">
                          <span className={`grid h-6 w-6 place-items-center rounded-full text-[11px] font-black ${i === 0 ? "bg-amber-400 text-white" : i === 1 ? "bg-slate-300 text-slate-700" : i === 2 ? "bg-orange-300 text-white" : "bg-slate-100 text-slate-500"}`}>{i + 1}</span>
                        </td>
                        <td className="px-4 py-2.5 font-medium text-slate-800">{getLocalizedText(p.name, language)}</td>
                        <td className="px-4 py-2.5 text-center font-bold text-teal-700">{p.count}</td>
                        <td className="px-4 py-2.5 text-end text-sky-700">{formatCurrency(p.revenue, language)}</td>
                        <td className="px-4 py-2.5 text-end font-black text-emerald-700">{formatCurrency(p.profit, language)}</td>
                        <td className="px-4 py-2.5 text-end">
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${margin >= 20 ? "bg-emerald-50 text-emerald-700" : margin >= 10 ? "bg-amber-50 text-amber-700" : "bg-rose-50 text-rose-700"}`}>
                            {margin}%
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="border-t-2 border-slate-200 bg-slate-50 text-[11px] font-bold">
                  <tr>
                    <td colSpan={3} className="px-4 py-2.5 text-slate-600">{isAr ? "الإجمالي" : "Total"}</td>
                    <td className="px-4 py-2.5 text-end text-sky-700">{formatCurrency(stats.topProfitProducts.reduce((s, p) => s + p.revenue, 0), language)}</td>
                    <td className="px-4 py-2.5 text-end text-emerald-700">{formatCurrency(stats.topProfitProducts.reduce((s, p) => s + p.profit, 0), language)}</td>
                    <td className="px-4 py-2.5" />
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}

        {/* ── FINANCE SUMMARY CARD ── */}
        {(() => {
          const isAr = language === "ar";
          const totalExp = stats.totalExpenses ?? 0;
          const debtOwed = stats.totalDebtOwed ?? 0;
          const debtRec = stats.totalDebtReceivable ?? 0;
          const stockCost = stats.totalStockPurchaseCost ?? 0;
          const storeSalesRev = stats.totalStoreSalesRevenue ?? 0;
          const inTransitCnt = stats.inTransitOrders ?? 0;
          const inTransitAmt = stats.inTransitAmount ?? 0;
          return (
            <div className="surface-card overflow-hidden p-0">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
                <div className="flex items-center gap-2 font-bold text-slate-800">
                  <Wallet className="h-4 w-4 text-violet-500" />
                  {isAr ? "الملخص المالي" : "Finance Summary"}
                </div>
                <Link to="/gestion/finance" className="text-[11px] font-semibold text-violet-500 hover:underline">
                  {isAr ? "التفاصيل ←" : "Details →"}
                </Link>
              </div>
              <div className="grid grid-cols-2 divide-x divide-y divide-slate-100 rtl:divide-x-reverse">
                <div className="px-4 py-3 flex items-center gap-3">
                  <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-rose-50"><TrendingUp className="h-4 w-4 text-rose-500" /></div>
                  <div>
                    <div className="text-xs text-slate-400">{isAr ? "إجمالي المصاريف" : "Total Expenses"}</div>
                    <div className="text-sm font-bold text-rose-600">{totalExp > 0 ? formatCurrency(totalExp, language) : "—"}</div>
                  </div>
                </div>
                <div className="px-4 py-3 flex items-center gap-3">
                  <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-amber-50"><Package className="h-4 w-4 text-amber-500" /></div>
                  <div>
                    <div className="text-xs text-slate-400">{isAr ? "تكلفة المشتريات" : "Stock Purchases"}</div>
                    <div className="text-sm font-bold text-amber-700">{stockCost > 0 ? formatCurrency(stockCost, language) : "—"}</div>
                  </div>
                </div>
                <div className="px-4 py-3 flex items-center gap-3">
                  <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-orange-50"><Store className="h-4 w-4 text-orange-500" /></div>
                  <div>
                    <div className="text-xs text-slate-400">{isAr ? "مبيعات المحل" : "Store Sales"}</div>
                    <div className="text-sm font-bold text-orange-700">{storeSalesRev > 0 ? formatCurrency(storeSalesRev, language) : "—"}</div>
                  </div>
                </div>
                <div className="px-4 py-3 flex items-center gap-3">
                  <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-slate-100"><Wallet className="h-4 w-4 text-slate-500" /></div>
                  <div>
                    <div className="text-xs text-slate-400">{isAr ? "ديون عليّ / لي" : "Debts owed/receivable"}</div>
                    <div className="text-xs font-bold">
                      {debtOwed > 0 && <span className="text-rose-600">{isAr ? `عليّ: ` : "Owed: "}{formatCurrency(debtOwed, language)}</span>}
                      {debtOwed > 0 && debtRec > 0 && " · "}
                      {debtRec > 0 && <span className="text-emerald-600">{isAr ? `لي: ` : "Recv: "}{formatCurrency(debtRec, language)}</span>}
                      {debtOwed === 0 && debtRec === 0 && <span className="text-slate-400">—</span>}
                    </div>
                  </div>
                </div>
                {inTransitCnt > 0 && (
                  <div className="col-span-2 px-4 py-3 flex items-start gap-3 bg-sky-50/60 border-t border-sky-100">
                    <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-sky-100"><Truck className="h-4 w-4 text-sky-600" /></div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs text-slate-400">{isAr ? "أموال في الطريق (مشحونة لم تُسلَّم)" : "In-transit (shipped, not yet delivered)"}</div>
                      <div className="text-sm font-bold text-sky-700">{formatCurrency(inTransitAmt, language)} <span className="text-xs font-normal text-slate-400">({inTransitCnt} {isAr ? "طلب" : "orders"})</span></div>
                      {(stats.inTransitCost > 0 || stats.inTransitProfit > 0) && (
                        <div className="mt-1 flex flex-wrap gap-3 text-xs">
                          {stats.inTransitCost > 0 && (
                            <span className="text-rose-600">{isAr ? "التكلفة:" : "Cost:"} <span className="font-bold">{formatCurrency(stats.inTransitCost, language)}</span></span>
                          )}
                          {stats.inTransitProfit > 0 && (
                            <span className="text-emerald-600">{isAr ? "الربح المتوقع:" : "Expected profit:"} <span className="font-bold">{formatCurrency(stats.inTransitProfit, language)}</span></span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {/* ── F. PRODUCTS HEALTH CARD ── */}
        {(() => {
          const activeProducts = products.filter((p) => p.status === "ACTIVE").length;
          const draftProducts = products.filter((p) => p.status === "DRAFT").length;
          const outOfStockActive = products.filter((p) => p.status === "ACTIVE" && (p.stock === 0 || p.isSoldOut === true)).length;
          const noCostActive = products.filter((p) => p.status === "ACTIVE" && !p.purchasePrice).length;
          const cells = [
            { label: isAr ? "منتجات نشطة" : "Active", value: activeProducts, tone: "bg-emerald-50 border-emerald-200", textColor: "text-emerald-700", dotColor: "bg-emerald-500" },
            { label: isAr ? "مسودة" : "Draft", value: draftProducts, tone: "bg-amber-50 border-amber-200", textColor: "text-amber-700", dotColor: "bg-amber-400" },
            { label: isAr ? "نفد المخزون" : "Out of Stock", value: outOfStockActive, tone: outOfStockActive > 0 ? "bg-rose-50 border-rose-200" : "bg-slate-50 border-slate-200", textColor: outOfStockActive > 0 ? "text-rose-700" : "text-slate-400", dotColor: outOfStockActive > 0 ? "bg-rose-500" : "bg-slate-300" },
            { label: isAr ? "بدون سعر تكلفة" : "No Cost Price", value: noCostActive, tone: "bg-slate-50 border-slate-200", textColor: noCostActive > 0 ? "text-slate-700" : "text-slate-400", dotColor: noCostActive > 0 ? "bg-slate-400" : "bg-slate-200" },
          ];
          return (
            <div className="surface-card overflow-hidden p-0">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
                <div className="flex items-center gap-2 font-bold text-slate-800">
                  <Package className="h-4 w-4 text-teal-600" />
                  {isAr ? "صحة المنتجات" : "Products Health"}
                </div>
                <Link to="/gestion/products" className="text-xs font-semibold text-teal-700 hover:underline">{isAr ? "إدارة" : "Manage"}</Link>
              </div>
              <div className="grid grid-cols-2 gap-px bg-slate-100 sm:grid-cols-4">
                {cells.map((cell) => (
                  <div key={cell.label} className={`flex flex-col gap-1.5 px-4 py-4 ${cell.tone} border`}>
                    <div className="flex items-center gap-1.5">
                      <span className={`h-2 w-2 rounded-full ${cell.dotColor} shrink-0`} />
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{cell.label}</span>
                    </div>
                    <div className={`text-2xl font-black ${cell.textColor}`}>{cell.value}</div>
                  </div>
                ))}
              </div>
            </div>
          );
        })()}

        {/* ── G. TOP CUSTOMERS ── */}
        {customers.length > 0 && (() => {
          const topCustomers = [...customers].sort((a, b) => b.totalSpent - a.totalSpent).slice(0, 5);
          return (
            <div className="surface-card overflow-hidden p-0">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
                <div className="flex items-center gap-2 font-bold text-slate-800">
                  <Crown className="h-4 w-4 text-amber-500" />
                  {isAr ? "أفضل العملاء" : "Top Customers"}
                </div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{isAr ? "حسب الإنفاق" : "By spend"}</span>
              </div>
              <div className="divide-y divide-slate-50">
                {topCustomers.map((c, i) => (
                  <div key={c._id} className="flex items-center gap-3 px-5 py-3">
                    <div className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-black ${i === 0 ? "bg-amber-400 text-white" : i === 1 ? "bg-slate-300 text-slate-700" : i === 2 ? "bg-orange-300 text-white" : "bg-slate-100 text-slate-500"}`}>
                      {i < 3 ? ["1", "2", "3"][i] : i + 1}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-slate-900">{c.fullName || c.phone}</div>
                      <div className="text-[11px] text-slate-400" dir="ltr">{c.phone}</div>
                    </div>
                    <div className="shrink-0 text-end">
                      <div className="text-sm font-black text-emerald-700">{formatCurrency(c.totalSpent, language)}</div>
                      <div className="mt-0.5 text-[10px] text-slate-400">{c.orderCount} {isAr ? "طلب" : "orders"}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })()}

        {/* ── AFFILIATE PROGRAM SUMMARY ── */}
        {affiliates.length > 0 && (() => {
          const activeAff = affiliates.filter((a) => a.status === "ACTIVE").length;
          const pendingAff = affiliates.filter((a) => a.status === "PENDING").length;
          const totalPendingComm = commissions.filter((c) => c.status === "PENDING").reduce((sum, c) => sum + c.amount, 0);
          const totalPaidComm = commissions.filter((c) => c.status === "PAID").reduce((sum, c) => sum + c.amount, 0);
          const totalAffVisitors = affiliates.reduce((sum, a) => sum + (a.visitorsCount ?? 0), 0);
          const affOrdersCount = new Set(commissions.map((c) => (c.order && typeof c.order !== "string" ? c.order._id : null)).filter(Boolean)).size;
          return (
            <div className="surface-card overflow-hidden p-0">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
                <div className="flex items-center gap-2 font-bold text-slate-800">
                  <Users className="h-4 w-4 text-teal-600" />
                  {isAr ? "برنامج المسوّقين" : "Affiliate Program"}
                </div>
                <Link to="/gestion/affiliates" className="text-xs font-semibold text-teal-700 hover:underline">{isAr ? "إدارة" : "Manage"}</Link>
              </div>
              <div className="grid grid-cols-2 divide-x divide-slate-100 sm:grid-cols-3 md:grid-cols-6 rtl:divide-x-reverse">
                {[
                  { label: isAr ? "نشط" : "Active", value: activeAff, color: "text-teal-700" },
                  { label: isAr ? "انتظار" : "Pending", value: pendingAff, color: pendingAff > 0 ? "text-amber-600" : "text-slate-700" },
                  { label: isAr ? "إجمالي" : "Total", value: affiliates.length, color: "text-slate-700" },
                  { label: isAr ? "زوار" : "Visitors", value: totalAffVisitors.toLocaleString(), color: "text-sky-700" },
                  { label: isAr ? "طلبات المسوّقين" : "Aff. orders", value: affOrdersCount, color: "text-slate-700" },
                  { label: isAr ? "عمولات معلّقة" : "Pending comm.", value: formatCurrency(totalPendingComm, language), color: "text-amber-700" },
                ].map(({ label, value, color }) => (
                  <div key={label} className="px-4 py-3 text-center">
                    <div className={`text-xl font-black ${color}`}>{value}</div>
                    <div className="mt-0.5 text-[10px] text-slate-400 uppercase tracking-wider">{label}</div>
                  </div>
                ))}
              </div>
            </div>
          );
        })()}

        {/* ── I. PROMO CODE PERFORMANCE ── */}
        {promos.some((p) => p.usedCount > 0) && (() => {
          const topPromos = [...promos]
            .filter((p) => p.usedCount > 0)
            .sort((a, b) => b.usedCount - a.usedCount)
            .slice(0, 5);
          return (
            <div className="surface-card overflow-hidden p-0">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
                <div className="flex items-center gap-2 font-bold text-slate-800">
                  <TicketPercent className="h-4 w-4 text-amber-500" />
                  {isAr ? "أداء كودات الخصم" : "Promo Code Performance"}
                </div>
                <Link to="/gestion/promo-codes" className="text-xs font-semibold text-teal-700 hover:underline">{isAr ? "إدارة" : "Manage"}</Link>
              </div>
              <div className="divide-y divide-slate-50">
                {topPromos.map((promo, i) => (
                  <div key={promo._id ?? promo.code} className="flex items-center gap-3 px-5 py-2.5">
                    <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-black ${i === 0 ? "bg-amber-400 text-white" : "bg-slate-100 text-slate-500"}`}>
                      {i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-sm font-bold text-slate-800" dir="ltr">{promo.code}</span>
                    </div>
                    <div className="shrink-0 text-end">
                      <div className="text-sm font-black text-amber-700">{promo.usedCount} {isAr ? "استخدام" : "uses"}</div>
                      <div className="mt-0.5 text-[10px] text-slate-400">
                        {promo.type === "PERCENTAGE" ? `${promo.value}%` : promo.type === "FIXED" ? formatCurrency(promo.value, language) : promo.type}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })()}

        {/* ── WILAYA PERFORMANCE TABLE ── */}
        {stats.wilayaPerformance && stats.wilayaPerformance.length > 0 && (() => {
          const wilayas = stats.wilayaPerformance!;
          return (
            <div className="surface-card overflow-hidden p-0">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
                <div className="flex items-center gap-2 font-bold text-slate-800">
                  <MapPin className="h-4 w-4 text-indigo-500" />
                  {isAr ? "أداء الولايات" : "Wilaya Performance"}
                </div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{isAr ? "معدل التسليم" : "delivery rate"}</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[480px] text-sm">
                  <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-400">
                    <tr>
                      <th className="px-4 py-2.5 text-start">{isAr ? "الولاية" : "Wilaya"}</th>
                      <th className="px-3 py-2.5 text-center">{isAr ? "الطلبات" : "Orders"}</th>
                      <th className="px-3 py-2.5 text-center">{isAr ? "تسليم" : "Delivered"}</th>
                      <th className="px-3 py-2.5 text-center">{isAr ? "إلغاء" : "Cancelled"}</th>
                      <th className="px-3 py-2.5 text-center">{isAr ? "معدل التسليم" : "Del. Rate"}</th>
                      <th className="px-3 py-2.5 text-end">{isAr ? "الإيرادات" : "Revenue"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {wilayas.map((w) => (
                      <tr key={w.name} className="hover:bg-slate-50/50">
                        <td className="px-4 py-2.5 font-semibold text-slate-800">{w.name}</td>
                        <td className="px-3 py-2.5 text-center text-slate-600">{w.total}</td>
                        <td className="px-3 py-2.5 text-center text-emerald-700 font-semibold">{w.delivered}</td>
                        <td className="px-3 py-2.5 text-center text-rose-600">{w.cancelled}</td>
                        <td className="px-3 py-2.5 text-center">
                          <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${w.deliveryRate >= 70 ? "bg-emerald-100 text-emerald-700" : w.deliveryRate >= 50 ? "bg-amber-100 text-amber-700" : "bg-rose-100 text-rose-700"}`}>
                            {w.deliveryRate}%
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-end text-sky-700 font-semibold">{w.revenue > 0 ? formatCurrency(w.revenue, language) : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })()}

        {/* ── DEAD STOCK ALERT ── */}
        {stats.deadStockProducts && stats.deadStockProducts.length > 0 && (
          <div className="surface-card overflow-hidden p-0">
            <div className="flex items-center justify-between border-b border-amber-100 bg-amber-50/60 px-5 py-3.5">
              <div className="flex items-center gap-2 font-bold text-amber-800">
                <PackageX className="h-4 w-4" />
                {isAr ? `تنبيه: منتجات بلا مبيعات — ${stats.deadStockProducts.length} منتج` : `Dead Stock Alert — ${stats.deadStockProducts.length} products`}
              </div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-600">{isAr ? "لا طلبات خلال 30 يوم" : "no orders in 30 days"}</span>
            </div>
            <div className="divide-y divide-slate-50">
              {stats.deadStockProducts.slice(0, 8).map((p) => (
                <div key={String(p._id)} className="flex items-center justify-between gap-3 px-5 py-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    {p.images?.[0] && <img src={p.images[0]} alt="" className="h-8 w-8 rounded-lg object-cover shrink-0" />}
                    <Link to={`/gestion/products?highlight=${String(p._id)}`} className="min-w-0 text-sm font-semibold text-slate-800 truncate hover:underline">
                      {getLocalizedText(p.name, language)}
                    </Link>
                  </div>
                  <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">
                    {p.stock} {isAr ? "قطعة" : "in stock"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── CANCELLATION REASON BREAKDOWN ── */}
        {stats.cancellationReasonBreakdown && Object.keys(stats.cancellationReasonBreakdown).length > 0 && (() => {
          const reasons = Object.entries(stats.cancellationReasonBreakdown!).sort((a, b) => b[1] - a[1]);
          const total = reasons.reduce((s, [, c]) => s + c, 0);
          return (
            <div className="surface-card overflow-hidden p-0">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
                <div className="flex items-center gap-2 font-bold text-slate-800">
                  <AlertTriangle className="h-4 w-4 text-rose-500" />
                  {isAr ? `أسباب الإلغاء (${total} طلب ملغى)` : `Cancellation Reasons (${total} cancelled)`}
                </div>
              </div>
              <div className="divide-y divide-slate-50">
                {reasons.map(([reason, count]) => (
                  <div key={reason} className="flex items-center gap-3 px-5 py-2.5">
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-slate-800">{reason}</div>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-rose-400" style={{ width: `${Math.round((count / total) * 100)}%` }} />
                      </div>
                    </div>
                    <div className="shrink-0 text-end">
                      <span className="text-sm font-bold text-rose-700">{count}</span>
                      <span className="ms-1 text-xs text-slate-400">{Math.round((count / total) * 100)}%</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })()}

        {/* ── ABANDONED ORDERS DETAIL + WHATSAPP ── */}
        {stats.abandonedOrderDetails.length > 0 && (() => {
          const normalizePhone = (phone: string): string => {
            if (!phone) return "";
            const cleaned = phone.replace(/\s+/g, "");
            if (cleaned.startsWith("+213")) return cleaned.slice(1);
            if (cleaned.startsWith("213")) return cleaned;
            if (cleaned.startsWith("0")) return "213" + cleaned.slice(1);
            return cleaned;
          };
          return (
            <div className="surface-card overflow-hidden p-0">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
                <div className="flex items-center gap-2 font-bold text-rose-800">
                  <Phone className="h-4 w-4" />
                  {isAr ? `طلبات تنتظر مكالمتك (${stats.abandonedOrders})` : `Orders waiting your call (${stats.abandonedOrders})`}
                </div>
                <Link to="/gestion/orders" className="text-xs font-semibold text-teal-700 hover:underline">{isAr ? "عرض الكل" : "View all"}</Link>
              </div>
              <div className="divide-y divide-slate-50">
                {stats.abandonedOrderDetails.map((o) => (
                  <div key={o._id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-950 truncate">{o.customerName}</div>
                      <div className="mt-0.5 text-xs text-slate-400" dir="ltr">{o.phone}</div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <div className="text-end">
                        <div className="text-sm font-bold text-slate-900">{formatCurrency(o.total, language)}</div>
                        <div className="mt-0.5 text-[11px] font-semibold text-rose-500">{isAr ? `منذ ${o.hoursAgo} ساعة` : `${o.hoursAgo}h ago`}</div>
                      </div>
                      {o.phone && (
                        <a
                          href={`https://wa.me/${normalizePhone(o.phone)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white shadow-sm transition hover:bg-emerald-600 active:scale-95"
                          title={isAr ? "واتساب" : "WhatsApp"}
                        >
                          <MessageCircle className="h-4 w-4" />
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })()}

        {/* ── BOTTOM GRID ── */}
        <div className="grid gap-5 xl:grid-cols-3">
          {/* Low stock */}
          <Panel title={`${translate(language, "dashboardLowStock")}${stats.outOfStockProducts > 0 ? ` — ${stats.outOfStockProducts} ${isAr ? "نفد" : "out of stock"}` : ""}`}>
            {stats.lowStockProducts.length === 0 ? (
              <div className="py-4 text-center text-sm text-emerald-600">✓ {isAr ? "كل المخزون جيد" : "All stock is healthy"}</div>
            ) : (
              <div className="space-y-2">
                {stats.lowStockProducts.map((product) => (
                  <div key={product._id} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5 text-sm">
                    <span className="min-w-0 truncate text-slate-700">{getLocalizedText(product.name, language)}</span>
                    <span className={`ms-2 shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${product.stock <= 2 ? "bg-rose-100 text-rose-700" : "bg-amber-100 text-amber-700"}`}>
                      {product.stock}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Panel>

          {/* Top products by actual orders */}
          <Panel title={translate(language, "dashboardTopProducts")}>
            {stats.topProducts.length === 0 ? (
              <div className="py-4 text-center text-sm text-slate-400">{isAr ? "لا توجد بيانات بعد" : "No data yet"}</div>
            ) : (
              <div className="space-y-2">
                {stats.topProducts.map((product, i) => (
                  <div key={product._id} className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5 text-sm">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-slate-200 text-[11px] font-bold text-slate-600">{i + 1}</span>
                    <span className="min-w-0 flex-1 truncate text-slate-700">{getLocalizedText(product.name, language)}</span>
                    <span className="shrink-0 rounded-full bg-teal-100 px-2 py-0.5 text-[11px] font-bold text-teal-700">
                      {product.orderCount} {isAr ? "طلب" : "sold"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Panel>

          {/* WhatsApp status */}
          <div className="surface-card p-5 space-y-3">
            <div className="text-sm font-bold text-slate-700">{isAr ? "حالة النظام" : "System Status"}</div>
            <WaStatusWidget token={token} language={language} />
            <div className="rounded-xl border border-emerald-100 bg-emerald-50 px-3 py-2.5">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-600">{isAr ? "ZR Express" : "ZR Express"}</span>
                <span className="font-semibold text-emerald-700">{zrStatus?.configured ? "✓ متصل" : "غير مفعّل"}</span>
              </div>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-600">{isAr ? "منتجات نفد مخزونها" : "Out of stock"}</span>
                <span className={`font-bold ${stats.outOfStockProducts > 0 ? "text-rose-600" : "text-emerald-600"}`}>{stats.outOfStockProducts}</span>
              </div>
            </div>
            <button
              type="button"
              className="w-full rounded-xl border border-blue-100 bg-blue-50 px-3 py-2.5 text-sm font-semibold text-blue-700 hover:bg-blue-100 transition-colors"
              onClick={async () => {
                try {
                  await adminService.sendDailyReport(token);
                  pushToast(isAr ? "تم إرسال التقرير إلى تيليغرام ✓" : "Daily report sent to Telegram ✓", "success");
                } catch {
                  pushToast(isAr ? "فشل إرسال التقرير — تحقق من إعدادات تيليغرام" : "Failed to send report", "error");
                }
              }}
            >
              📊 {isAr ? "إرسال تقرير اليوم الآن" : "Send Daily Report Now"}
            </button>
          </div>
        </div>
      </div>
    );
  };

  const renderProducts = () => (
    <div className="space-y-6">
      {(showAddProductForm || editingProductId) && (
      <div id="add-product-form-top">
      <Panel title={editingProductId ? translate(language, "adminEditingProduct") : translate(language, "adminProductCreate")} description={translate(language, "adminProductsTitle")}>
        {editingProductId ? (
          <div className="mb-4 flex items-center justify-between rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
            <span>{translate(language, "adminEditingProductHint")}</span>
            <button type="button" onClick={cancelEditProduct} className="font-semibold underline">
              {translate(language, "adminCancel")}
            </button>
          </div>
        ) : null}
        <form onSubmit={submitProduct} className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <input
            value={productForm.nameAr}
            onChange={(event) => {
              const v = event.target.value;
              setProductForm((f) => ({
                ...f,
                nameAr: v,
                nameFr: f.nameFr || v,
                nameEn: f.nameEn || v,
              }));
            }}
            className="field-input"
            placeholder={language === "ar" ? "الاسم بالعربية (مطلوب)" : "Nom en arabe (requis)"}
          />
          <input value={productForm.nameFr} onChange={(event) => setProductForm({ ...productForm, nameFr: event.target.value })} className="field-input" placeholder={translate(language, "adminProductNameFr")} />
          <input value={productForm.nameEn} onChange={(event) => setProductForm({ ...productForm, nameEn: event.target.value })} className="field-input" placeholder={translate(language, "adminProductNameEn")} />
          <div className="md:col-span-2 xl:col-span-1">
            <input value={productForm.slug} onChange={(event) => setProductForm({ ...productForm, slug: event.target.value })} className="field-input w-full" placeholder={translate(language, "adminSlug")} />
            <p className="mt-1 text-xs leading-5 text-slate-500">{translate(language, "adminSlugHint")}</p>
          </div>
          <select value={productForm.categoryId} onChange={(event) => updateProductCategory(event.target.value)} className="field-select">
            <option value="">{translate(language, "adminCategory")}</option>
            {categories.map((category) => (
              <option key={category._id} value={category._id}>
                {getLocalizedText(category.name, language)}
              </option>
            ))}
          </select>
          <select value={productForm.brandId} onChange={(event) => setProductForm({ ...productForm, brandId: event.target.value })} className="field-select">
            <option value="">{selectedProductCategoryKind === "software" ? (language === "ar" ? "الناشر / المزوّد" : "Editeur / fournisseur") : translate(language, "adminBrand")}</option>
            {filteredProductBrands.map((brand) => (
              <option key={brand._id} value={brand._id}>
                {brand.name}
              </option>
            ))}
            {productForm.brandId && !filteredProductBrands.some((brand) => brand._id === productForm.brandId) ? (
              brands.filter((brand) => brand._id === productForm.brandId).map((brand) => (
                <option key={brand._id} value={brand._id}>
                  {brand.name} {language === "ar" ? "(المختارة حالياً)" : "(current)"}
                </option>
              ))
            ) : null}
          </select>

          {productForm.categoryId ? (
            <div className="md:col-span-2 xl:col-span-4 rounded-2xl border border-slate-200 bg-slate-50 p-3">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <div className="text-sm font-black text-slate-900">
                    {selectedProductCategoryKind === "software"
                      ? (language === "ar" ? "وضع برامج التسيير" : "Mode logiciels")
                      : (language === "ar" ? "فلترة الماركات حسب التصنيف" : "Category-aware brands")}
                  </div>
                  <p className="mt-1 text-xs font-semibold leading-6 text-slate-500">
                    {selectedProductCategoryKind === "software"
                      ? (language === "ar"
                        ? "في هذا التصنيف لا نعرض Samsung و HP. اختر Editeur مثل Microsoft أو أنشئ اسم البرنامج/المزوّد."
                        : "For software, hardware brands are hidden. Choose an editor/provider like Microsoft or create one.")
                      : (language === "ar"
                        ? "القائمة تعرض الماركات المناسبة لهذا التصنيف فقط لتقليل الأخطاء."
                        : "The list only shows brands that fit the selected category.")}
                  </p>
                </div>
                <div className="flex min-w-0 flex-col gap-2 sm:flex-row">
                  <input
                    value={quickProductBrandName}
                    onChange={(event) => setQuickProductBrandName(event.target.value)}
                    className="field-input h-11 min-w-0 sm:w-64"
                    placeholder={selectedProductCategoryKind === "software" ? "Visa Store Logiciels / Odoo / Caisse" : (language === "ar" ? "ماركة غير موجودة" : "Missing brand")}
                  />
                  <button
                    type="button"
                    onClick={() => void createQuickProductBrand()}
                    disabled={quickProductBrandSaving}
                    className="ghost-button h-11 shrink-0 px-4 text-xs"
                  >
                    {quickProductBrandSaving ? (language === "ar" ? "جار الإضافة..." : "Adding...") : (language === "ar" ? "+ إنشاء واختيار" : "+ Create & select")}
                  </button>
                </div>
              </div>
            </div>
          ) : null}

          <div className="md:col-span-2 xl:col-span-4 space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              {language === "ar" ? "الأوصاف (عربي / فرنسي / إنجليزي)" : "Descriptions (AR / FR / EN)"}
            </div>
            <textarea value={productForm.descriptionAr} onChange={(event) => setProductForm({ ...productForm, descriptionAr: event.target.value })} className="field-input w-full" rows={2} placeholder={translate(language, "adminDescriptionAr")} />
            <textarea value={productForm.descriptionFr} onChange={(event) => setProductForm({ ...productForm, descriptionFr: event.target.value })} className="field-input w-full" rows={2} placeholder={translate(language, "adminDescriptionFr")} />
            <textarea value={productForm.descriptionEn} onChange={(event) => setProductForm({ ...productForm, descriptionEn: event.target.value })} className="field-input w-full" rows={2} placeholder={translate(language, "adminDescriptionEn")} />
          </div>

          <div className="admin-soft-card md:col-span-2 xl:col-span-4 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                <Images className="h-4 w-4 text-slate-500" />
                {translate(language, "adminProductImages")}
                <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-bold text-slate-600">{productForm.images.filter(Boolean).length}</span>
              </div>
              <label className={`ghost-button cursor-pointer ${bulkUploading ? "opacity-60 pointer-events-none" : ""}`}>
                {bulkUploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Images className="h-4 w-4" />}
                <span className="ms-2 text-xs">{language === "ar" ? "رفع متعدد" : "Upload multiple"}</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => { if (e.target.files) { void handleBulkUpload(e.target.files); e.target.value = ""; } }}
                />
              </label>
            </div>

            {/* Image thumbnails grid with cover + reorder controls */}
            {productForm.images.filter(Boolean).length > 0 && (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {productForm.images.map((image, index) => image ? (
                  <div key={index} className={`relative overflow-hidden rounded-2xl border-2 ${index === 0 ? "border-teal-400" : "border-slate-200"} bg-slate-50`}>
                    {/* Cover badge */}
                    {index === 0 && (
                      <div className="absolute start-2 top-2 z-10 flex items-center gap-1 rounded-full bg-teal-500 px-2 py-0.5 text-[10px] font-bold text-white">
                        <Star className="h-2.5 w-2.5" />
                        {language === "ar" ? "غلاف" : "Cover"}
                      </div>
                    )}
                    {/* Image preview */}
                    <img src={image} alt="" className="h-32 w-full object-cover" />
                    {/* Controls */}
                    <div className="flex items-center gap-1 border-t border-slate-100 bg-white px-2 py-1.5">
                      <button type="button" onClick={() => moveProductImage(index, -1)} disabled={index === 0} className="grid h-7 w-7 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-20" title={language === "ar" ? "تقديم" : "Move left"}>
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                      <button type="button" onClick={() => moveProductImage(index, 1)} disabled={index === productForm.images.filter(Boolean).length - 1} className="grid h-7 w-7 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-20" title={language === "ar" ? "تأخير" : "Move right"}>
                        <ChevronRight className="h-4 w-4" />
                      </button>
                      {index !== 0 && (
                        <button type="button" onClick={() => setCoverImage(index)} className="grid h-7 w-7 place-items-center rounded-lg text-amber-500 hover:bg-amber-50" title={language === "ar" ? "تعيين غلاف" : "Set as cover"}>
                          <Star className="h-4 w-4" />
                        </button>
                      )}
                      <button type="button" onClick={() => removeProductImage(index)} disabled={productForm.images.filter(Boolean).length <= 1} className="ms-auto grid h-7 w-7 place-items-center rounded-lg text-rose-500 hover:bg-rose-50 disabled:opacity-20">
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ) : null)}
              </div>
            )}

            {/* Add individual image by URL or upload */}
            <div className="border-t border-slate-100 pt-3 space-y-2">
              <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{language === "ar" ? "إضافة صورة" : "Add image"}</div>
              <div className="flex gap-2">
                <input
                  value={addImageUrl}
                  onChange={(e) => setAddImageUrl(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); commitAddImageUrl(); } }}
                  className="field-input flex-1 text-sm"
                  placeholder={language === "ar" ? "رابط الصورة..." : "Image URL..."}
                />
                <button type="button" onClick={commitAddImageUrl} className="ghost-button shrink-0" disabled={!addImageUrl.trim()}>
                  {language === "ar" ? "إضافة" : "Add"}
                </button>
                <label className="ghost-button cursor-pointer shrink-0">
                  <Loader2 className={`h-4 w-4 ${bulkUploading ? "animate-spin" : "hidden"}`} />
                  <span>{language === "ar" ? "رفع" : "Upload"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      try {
                        const result = await adminService.uploadImage(token, file);
                        setProductForm((c) => ({ ...c, images: [...c.images.filter(Boolean), result.url] }));
                        pushToast(translate(language, "adminImageUploadSuccess"), "success");
                      } catch (error) {
                        pushToast(error instanceof ApiError ? error.message : translate(language, "adminImageUploadError"), "error");
                      }
                      e.target.value = "";
                    }}
                  />
                </label>
              </div>
            </div>
          </div>

          <div className="admin-soft-card md:col-span-2 xl:col-span-4 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="text-sm font-semibold text-slate-700">{translate(language, "adminProductSpecifications")}</div>
              <div className="flex gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setPcBuilder((b) => ({ ...b, open: !b.open }))}
                  className="flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition"
                >
                  💻 {language === "ar" ? "منشئ PC سريع" : "PC Builder rapide"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowAiTemplate(true)}
                  className="flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 transition"
                >
                  🤖 {language === "ar" ? "قالب الذكاء الاصطناعي" : "Template AI"}
                </button>
              </div>
            </div>

            {pcBuilder.open && (
              <div className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4 space-y-3">
                <p className="text-xs font-bold text-indigo-700 uppercase tracking-wide">💻 {language === "ar" ? "منشئ مواصفات PC / لابتوب" : "PC / Laptop Spec Builder"}</p>
                <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-600">{language === "ar" ? "نوع المعالج" : "CPU Brand"}</label>
                    <select value={pcBuilder.cpuBrand} onChange={(e) => setPcBuilder((b) => ({ ...b, cpuBrand: e.target.value }))} className="field-select text-sm">
                      <option>Intel</option>
                      <option>AMD</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-600">{language === "ar" ? "موديل المعالج" : "CPU Model"}</label>
                    <input value={pcBuilder.cpuModel} onChange={(e) => setPcBuilder((b) => ({ ...b, cpuModel: e.target.value }))} className="field-input text-sm" placeholder="Core i5-1235U / Ryzen 5 5500U" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-600">{language === "ar" ? "الجيل" : "Génération"}</label>
                    <select value={pcBuilder.cpuGen} onChange={(e) => setPcBuilder((b) => ({ ...b, cpuGen: e.target.value }))} className="field-select text-sm">
                      {["4th Gen","5th Gen","6th Gen","7th Gen","8th Gen","9th Gen","10th Gen","11th Gen","12th Gen","13th Gen","14th Gen","5000 Series","6000 Series","7000 Series"].map((g) => <option key={g}>{g}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-600">{language === "ar" ? "الرام" : "RAM"}</label>
                    <select value={pcBuilder.ram} onChange={(e) => setPcBuilder((b) => ({ ...b, ram: e.target.value }))} className="field-select text-sm">
                      {["4GB DDR3","4GB DDR4","8GB DDR3","8GB DDR4","8GB DDR5","12GB DDR4","16GB DDR4","16GB DDR5","32GB DDR4","32GB DDR5","64GB DDR5"].map((r) => <option key={r}>{r}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-600">{language === "ar" ? "حجم التخزين" : "Stockage"}</label>
                    <select value={pcBuilder.storageSize} onChange={(e) => setPcBuilder((b) => ({ ...b, storageSize: e.target.value }))} className="field-select text-sm">
                      {["128GB","256GB","512GB","1TB","2TB"].map((s) => <option key={s}>{s}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-600">{language === "ar" ? "نوع التخزين" : "Type stockage"}</label>
                    <select value={pcBuilder.storageType} onChange={(e) => setPcBuilder((b) => ({ ...b, storageType: e.target.value }))} className="field-select text-sm">
                      {["HDD","SSD","NVMe SSD","eMMC"].map((t) => <option key={t}>{t}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-600">{language === "ar" ? "الشاشة" : "Écran"}</label>
                    <select value={pcBuilder.screenSize} onChange={(e) => setPcBuilder((b) => ({ ...b, screenSize: e.target.value }))} className="field-select text-sm">
                      {['11.6"','13.3"','14"','15.6"','17.3"'].map((s) => <option key={s}>{s}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-600">{language === "ar" ? "دقة الشاشة" : "Résolution"}</label>
                    <select value={pcBuilder.screenRes} onChange={(e) => setPcBuilder((b) => ({ ...b, screenRes: e.target.value }))} className="field-select text-sm">
                      {["HD (1366x768)","Full HD (1920x1080)","QHD (2560x1440)","4K (3840x2160)"].map((r) => <option key={r}>{r}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-600">{language === "ar" ? "كرت الشاشة" : "GPU"}</label>
                    <input value={pcBuilder.gpu} onChange={(e) => setPcBuilder((b) => ({ ...b, gpu: e.target.value }))} className="field-input text-sm" placeholder="Intel UHD / NVIDIA GTX 1650" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-600">{language === "ar" ? "نظام التشغيل" : "OS"}</label>
                    <select value={pcBuilder.os} onChange={(e) => setPcBuilder((b) => ({ ...b, os: e.target.value }))} className="field-select text-sm">
                      {["Windows 11","Windows 10","Windows 11 Pro","Sans OS / بدون نظام","Linux","macOS"].map((o) => <option key={o}>{o}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-600">{language === "ar" ? "البطارية" : "Batterie"}</label>
                    <select value={pcBuilder.battery} onChange={(e) => setPcBuilder((b) => ({ ...b, battery: e.target.value }))} className="field-select text-sm">
                      <option>Bonne</option>
                      <option>Très bonne</option>
                      <option>لاشة</option>
                      <option>ضعيفة</option>
                      <option>Faible</option>
                    </select>
                  </div>
                </div>
                <button type="button" onClick={applyPcBuilder} className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-bold text-white hover:bg-indigo-700 transition">
                  ✅ {language === "ar" ? "تطبيق المواصفات" : "Appliquer les specs"}
                </button>
              </div>
            )}

            <p className="text-xs text-slate-400">{language === "ar" ? "البطارية: اكتب «لاشة» أو «ضعيفة» لتظهر تحذير لون أحمر للزبون" : "Battery: type «lache» or «faible» to show a red warning to customers"}</p>
            <div className="grid gap-3">
              {productForm.specifications.map((spec, index) => (
                <div key={index} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-center">
                  <input
                    value={spec.key}
                    onChange={(event) => updateProductSpec(index, { key: event.target.value })}
                    className="field-input"
                    placeholder={translate(language, "adminSpecificationName")}
                  />
                  <input
                    value={spec.value}
                    onChange={(event) => updateProductSpec(index, { value: event.target.value })}
                    className="field-input"
                    placeholder={translate(language, "adminSpecificationValue")}
                  />
                  <button
                    type="button"
                    onClick={() => removeProductSpec(index)}
                    disabled={productForm.specifications.length <= 1}
                    className="text-sm font-semibold text-rose-600 disabled:opacity-30"
                  >
                    {translate(language, "adminRemove")}
                  </button>
                </div>
              ))}
            </div>
            <button type="button" onClick={addProductSpec} className="ghost-button">
              {translate(language, "adminAddSpecification")}
            </button>
          </div>

          <div className="relative">
            <input value={productForm.basePrice} onChange={(event) => setProductForm({ ...productForm, basePrice: event.target.value })} className="field-input" placeholder={translate(language, "adminBasePrice")} type="number" min="0" />
            {productForm.purchasePrice && productForm.basePrice && (
              <div className="absolute -bottom-5 start-0 text-[11px] font-semibold text-emerald-600">
                ربح: {(Number(productForm.discountPrice || productForm.basePrice) - Number(productForm.purchasePrice)).toLocaleString("ar-DZ")} دج ({Math.round(((Number(productForm.discountPrice || productForm.basePrice) - Number(productForm.purchasePrice)) / Number(productForm.discountPrice || productForm.basePrice)) * 100)}%)
              </div>
            )}
          </div>
          <input value={productForm.discountPrice} onChange={(event) => setProductForm({ ...productForm, discountPrice: event.target.value })} className="field-input" placeholder={translate(language, "adminDiscountPrice")} type="number" min="0" />
          <div className="relative">
            <input
              value={productForm.purchasePrice}
              onChange={(event) => setProductForm({ ...productForm, purchasePrice: event.target.value })}
              className="field-input border-amber-300 bg-amber-50/60 focus:border-amber-500 focus:ring-amber-500/12"
              placeholder={language === "ar" ? "💰 سعر الشراء / التكلفة (سري)" : "💰 Purchase / cost price (private)"}
              type="number"
              min="0"
            />
          </div>
          <input value={productForm.stock} onChange={(event) => setProductForm({ ...productForm, stock: event.target.value })} className="field-input" placeholder={translate(language, "adminTotalStock")} type="number" min="0" />
          <select value={productForm.condition} onChange={(event) => setProductForm({ ...productForm, condition: event.target.value as "NEW" | "USED" })} className="field-select">
            <option value="NEW">{translate(language, "adminConditionNew")}</option>
            <option value="USED">{translate(language, "adminConditionUsed")}</option>
          </select>

          <textarea
            value={productForm.adminNote}
            onChange={(event) => setProductForm({ ...productForm, adminNote: event.target.value })}
            className="field-input md:col-span-2 xl:col-span-4"
            rows={2}
            placeholder={translate(language, "adminNotePlaceholder")}
          />

          <div className="md:col-span-2 xl:col-span-4">
            <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5">
              <Video className="h-4 w-4 shrink-0 text-slate-400" />
              <input
                value={productForm.videoUrl}
                onChange={(event) => setProductForm({ ...productForm, videoUrl: event.target.value })}
                className="flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400"
                placeholder={language === "ar" ? "رابط فيديو المنتج (Facebook / TikTok) — اختياري" : "Product video link (Facebook / TikTok) — optional"}
              />
              {productForm.videoUrl && (
                <a href={productForm.videoUrl} target="_blank" rel="noreferrer" className="shrink-0 text-xs font-semibold text-teal-700 hover:underline">
                  {language === "ar" ? "معاينة" : "Preview"}
                </a>
              )}
            </div>
          </div>

          <div className="md:col-span-2 xl:col-span-4 flex flex-wrap gap-4">
            <label className="flex items-center gap-3 rounded-2xl border border-orange-300 bg-gradient-to-r from-orange-50 to-rose-50 px-4 py-3 text-sm font-semibold text-orange-800 cursor-pointer shadow-[0_2px_12px_rgba(251,146,60,0.18)]">
              <input
                type="checkbox"
                checked={productForm.isFeatured}
                onChange={(event) => setProductForm({ ...productForm, isFeatured: event.target.checked })}
                className="h-4 w-4 rounded border-orange-300 accent-orange-500"
              />
              🔥 {language === "ar" ? "تمييز البطاقة — إطار وتوهج متحرك للمنتج" : "Featured card — animated glow on the product card"}
            </label>
            <label className="flex items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700 cursor-pointer">
              <input
                type="checkbox"
                checked={productForm.isSoldOut}
                onChange={(event) => setProductForm({ ...productForm, isSoldOut: event.target.checked })}
                className="h-4 w-4 rounded border-rose-300 accent-rose-600"
              />
              {translate(language, "productSoldOut")} — {translate(language, "adminSoldOutHint") || "يُظهر المنتج كـ Sold Out ولا يمكن الشراء منه"}
            </label>
            <label className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800 cursor-pointer">
              <input
                type="checkbox"
                checked={productForm.localPickupOnly}
                onChange={(event) => setProductForm({ ...productForm, localPickupOnly: event.target.checked })}
                className="h-4 w-4 rounded border-amber-300 accent-amber-600"
              />
              متوفر في المتجر فقط — لا يوجد توصيل لهذا المنتج
            </label>
            <label className="flex items-center gap-3 rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-semibold text-blue-800 cursor-pointer">
              <input
                type="checkbox"
                checked={(productForm as { isEuropean?: boolean }).isEuropean ?? false}
                onChange={(event) => setProductForm({ ...productForm, isEuropean: event.target.checked } as typeof productForm)}
                className="h-4 w-4 rounded border-blue-300 accent-blue-600"
              />
              🇪🇺 علامة أوروبية — يُعرض شارة "EU Origin" على بطاقة المنتج
            </label>
          </div>

          <div className="admin-soft-card md:col-span-2 xl:col-span-4 space-y-3">
            <label className="flex items-center gap-3 text-sm font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={productForm.affiliateEnabled}
                onChange={(event) => setProductForm({ ...productForm, affiliateEnabled: event.target.checked })}
                className="h-4 w-4 rounded border-slate-300"
              />
              {translate(language, "adminAffiliateProgramLabel")}
            </label>
            {productForm.affiliateEnabled && (
              <p className="text-xs text-slate-500">
                {language === "ar"
                  ? "العمولة تُحسب تلقائياً حسب شرائح السعر المحددة في الإعدادات."
                  : "Commission is calculated automatically based on price tiers set in Settings."}
              </p>
            )}
            <label className="flex items-center gap-3 text-sm font-semibold text-slate-700 border-t border-slate-100 pt-3">
              <input
                type="checkbox"
                checked={productForm.excludeFromProfits}
                onChange={(event) => setProductForm({ ...productForm, excludeFromProfits: event.target.checked })}
                className="h-4 w-4 rounded border-slate-300"
              />
              {language === "ar" ? "استثناء من حساب الأرباح" : "Exclude from profit calculations"}
            </label>
            {productForm.excludeFromProfits && (
              <p className="text-xs text-amber-600">
                {language === "ar"
                  ? "لن يُحسب هذا المنتج ضمن تكلفة المخزون أو الأرباح المتوقعة."
                  : "This product won't count toward inventory cost or potential profit."}
              </p>
            )}
          </div>

          <div className="admin-soft-card md:col-span-2 xl:col-span-4 space-y-3">
            <div className="text-sm font-semibold text-slate-700">{translate(language, "adminVariantsTitle")}</div>
            <p className="text-xs leading-6 text-slate-500">{translate(language, "adminVariantsHint")}</p>
            {variantDrafts.map((draft, index) => (
              <div key={index} className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">
                <input value={draft.ram} onChange={(event) => updateVariantDraft(index, { ram: event.target.value })} className="field-input" placeholder={translate(language, "adminRam")} />
                <input value={draft.storage} onChange={(event) => updateVariantDraft(index, { storage: event.target.value })} className="field-input" placeholder={translate(language, "adminStorage")} />
                <input value={draft.color} onChange={(event) => updateVariantDraft(index, { color: event.target.value })} className="field-input" placeholder={translate(language, "adminColor")} />
                <input value={draft.price} onChange={(event) => updateVariantDraft(index, { price: event.target.value })} className="field-input" placeholder={translate(language, "adminVariantPrice")} />
                <input value={draft.stock} onChange={(event) => updateVariantDraft(index, { stock: event.target.value })} className="field-input" placeholder={translate(language, "adminVariantStock")} />
                <button
                  type="button"
                  onClick={() => setVariantDrafts((current) => current.filter((_, draftIndex) => draftIndex !== index))}
                  disabled={variantDrafts.length <= 1}
                  className="text-sm font-semibold text-rose-600 disabled:opacity-30"
                >
                  {translate(language, "adminRemoveVariant")}
                </button>
              </div>
            ))}
            <button type="button" onClick={() => setVariantDrafts((current) => [...current, { ...defaultVariantDraft }])} className="ghost-button">
              {translate(language, "adminAddVariant")}
            </button>
          </div>

          <div className="flex flex-wrap gap-3 xl:col-span-4">
            <button className="primary-button">{translate(language, editingProductId ? "adminSave" : "adminCreate")}</button>
            <button type="button" onClick={cancelEditProduct} className="ghost-button">
              {translate(language, "adminClearForm")}
            </button>
          </div>
        </form>
      </Panel>
      </div>
      )}

      <div className="mb-3 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-48 max-w-xs">
          <Search className="absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input
            type="text"
            value={productSearch}
            onChange={(e) => setProductSearch(e.target.value)}
            placeholder={language === "ar" ? "ابحث عن منتج..." : "Rechercher un produit..."}
            className="w-full rounded-full border border-slate-200 bg-white py-1.5 ps-8 pe-4 text-sm text-slate-800 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
          />
        </div>
        <button
          type="button"
          onClick={() => setHideZeroStock((v) => !v)}
          className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-semibold transition ${hideZeroStock ? "bg-rose-100 text-rose-700 hover:bg-rose-200" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}
        >
          <PackageX className="h-3.5 w-3.5" />
          {hideZeroStock ? (language === "ar" ? `إخفاء المنتهية (${products.filter(p => p.stock === 0).length})` : `Hiding out-of-stock (${products.filter(p => p.stock === 0).length})`) : (language === "ar" ? "إظهار المنتهية أيضاً" : "Show all (incl. out-of-stock)")}
        </button>
        <span className="text-xs text-slate-400">{language === "ar" ? `${hideZeroStock ? products.filter(p => p.stock > 0).length : products.length} منتج` : `${hideZeroStock ? products.filter(p => p.stock > 0).length : products.length} products`}</span>
      </div>

      {/* ── MOBILE CARD LIST (hidden on md+) ── */}
      <div className="flex flex-col gap-3 md:hidden">
        {products.filter((p) => (!hideZeroStock || p.stock > 0) && (!productSearch || `${p.name.ar} ${p.name.fr} ${p.name.en} ${typeof p.brand === "string" ? p.brand : p.brand.name}`.toLowerCase().includes(productSearch.toLowerCase()))).map((product) => {
          const sellPrice = product.discountPrice ?? product.basePrice;
          const margin = product.purchasePrice ? sellPrice - product.purchasePrice : null;
          const marginPct = margin !== null && sellPrice > 0 ? Math.round((margin / sellPrice) * 100) : null;
          const catName = typeof product.category === "string" ? "" : getLocalizedText(product.category.name, language);
          const brandName = typeof product.brand === "string" ? product.brand : product.brand.name;
          return (
            <div key={product._id} className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
              {/* Top row: image + name + stock */}
              <div className="flex items-start gap-3">
                {product.images?.[0] ? (
                  <img src={product.images[0]} alt="" className="h-14 w-14 shrink-0 rounded-xl object-cover ring-1 ring-slate-100" />
                ) : (
                  <div className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-slate-100">
                    <Package className="h-6 w-6 text-slate-300" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="font-bold leading-snug text-slate-900">{getLocalizedText(product.name, language)}</div>
                  <div className="mt-0.5 text-[11px] text-slate-400">{[brandName, catName].filter(Boolean).join(" · ")}</div>
                  {/* Status badges */}
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {product.isSoldOut ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700"><PackageX className="h-2.5 w-2.5" />Sold Out</span>
                    ) : (
                      <span className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">{language === "ar" ? "نشط" : "Active"}</span>
                    )}
                    {product.isFeatured && !product.isSoldOut && <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-bold text-orange-700">🔥</span>}
                    {product.localPickupOnly && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-700">{language === "ar" ? "محل" : "Store"}</span>}
                  </div>
                </div>
                {/* Stock badge */}
                <span className={`shrink-0 inline-flex items-center justify-center rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  product.stock === 0 ? "bg-rose-100 text-rose-700" :
                  product.stock === 1 ? "bg-orange-100 text-orange-800 ring-1 ring-orange-300" :
                  product.stock <= 3 ? "bg-amber-100 text-amber-800" :
                  "bg-emerald-50 text-emerald-700"
                }`}>
                  {product.stock === 0 ? (language === "ar" ? "نفد" : "0") : product.stock === 1 ? "⚠ 1" : product.stock}
                </span>
              </div>

              {/* Price row */}
              <div className="mt-3 flex items-center gap-3 border-t border-slate-100 pt-3">
                <div className="flex-1">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{language === "ar" ? "سعر البيع" : "Price"}</div>
                  <div className="mt-0.5 font-bold text-slate-900">{formatCurrency(sellPrice, language)}</div>
                  {product.discountPrice && product.basePrice !== product.discountPrice && (
                    <div className="text-[10px] text-slate-400 line-through">{formatCurrency(product.basePrice, language)}</div>
                  )}
                </div>
                {product.purchasePrice ? (
                  <div className="flex-1">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-500">{language === "ar" ? "التكلفة" : "Cost"}</div>
                    <div className="mt-0.5 font-bold text-amber-700">{formatCurrency(product.purchasePrice, language)}</div>
                  </div>
                ) : null}
                {margin !== null && (
                  <div className="flex-1">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-500">{language === "ar" ? "الهامش" : "Margin"}</div>
                    <span className={`mt-0.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${margin >= 0 ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
                      {marginPct !== null ? `${marginPct}%` : ""} <span className="opacity-60 text-[10px]">({margin >= 0 ? "+" : ""}{formatCurrency(margin, language)})</span>
                    </span>
                  </div>
                )}
              </div>

              {/* Action buttons — always visible on mobile */}
              <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-3">
                <button
                  onClick={() => setConfirmModal({
                    title: language === "ar" ? (product.isSoldOut ? "تفعيل المنتج" : "إيقاف المنتج") : (product.isSoldOut ? "Activate product" : "Deactivate product"),
                    message: language === "ar"
                      ? (product.isSoldOut ? `تفعيل "${product.name.ar}" وجعله متاحاً للشراء؟` : `إيقاف "${product.name.ar}" وإظهاره كـ Sold Out؟`)
                      : (product.isSoldOut ? `Activate "${product.name.en}" and make it purchasable?` : `Mark "${product.name.en}" as Sold Out?`),
                    confirmLabel: language === "ar" ? (product.isSoldOut ? "تفعيل" : "إيقاف") : (product.isSoldOut ? "Activate" : "Deactivate"),
                    tone: product.isSoldOut ? "info" : "danger",
                    onConfirm: () => void adminService.updateProduct(token, product._id, { isSoldOut: !product.isSoldOut }).then(loadAll).catch((error: unknown) => pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error")),
                  })}
                  className={`flex-1 rounded-xl py-2 text-xs font-bold transition ${product.isSoldOut ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}
                >
                  {product.isSoldOut ? (language === "ar" ? "تفعيل" : "Activate") : (language === "ar" ? "إيقاف" : "Deactivate")}
                </button>
                <button
                  onClick={() => startEditProduct(product)}
                  className="flex-1 rounded-xl bg-slate-900 py-2 text-xs font-bold text-white transition hover:bg-slate-700"
                >
                  {translate(language, "adminEdit")}
                </button>
                <button
                  onClick={() => setConfirmModal({
                    title: language === "ar" ? "حذف المنتج" : "Delete Product",
                    message: language === "ar"
                      ? `هل أنت متأكد من حذف "${product.name.ar}"؟ لا يمكن التراجع.`
                      : `Permanently delete "${product.name.en}"? This cannot be undone.`,
                    confirmLabel: language === "ar" ? "حذف" : "Delete",
                    tone: "danger",
                    onConfirm: () => void adminService.deleteProduct(token, product._id).then(loadAll).catch((error: unknown) => pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error")),
                  })}
                  className="rounded-xl bg-rose-50 px-4 py-2 text-xs font-bold text-rose-600 transition hover:bg-rose-100"
                >
                  {translate(language, "adminDelete")}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* ── DESKTOP TABLE (hidden on mobile) ── */}
      <div className="hidden md:block overflow-x-auto rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <table className="min-w-[700px] w-full text-sm">
          <thead>
            <tr className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              <th className="w-16 px-3 py-3" />
              <th className="px-4 py-3 text-start">{language === "ar" ? "المنتج" : "Product"}</th>
              <th className="px-4 py-3 text-start">{translate(language, "adminBrand")}</th>
              <th className="px-4 py-3 text-end">{translate(language, "adminBasePrice")}</th>
              <th className="px-4 py-3 text-end text-amber-600">{language === "ar" ? "التكلفة" : "Cost"}</th>
              <th className="px-4 py-3 text-end text-emerald-600">{language === "ar" ? "الهامش" : "Margin"}</th>
              <th className="px-4 py-3 text-center">{translate(language, "productStock")}</th>
              <th className="px-4 py-3 text-start">{language === "ar" ? "الحالة" : "Status"}</th>
              <th className="px-4 py-3 pe-5 text-end">{language === "ar" ? "إجراءات" : "Actions"}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {products.filter((p) => (!hideZeroStock || p.stock > 0) && (!productSearch || `${p.name.ar} ${p.name.fr} ${p.name.en} ${typeof p.brand === "string" ? p.brand : p.brand.name}`.toLowerCase().includes(productSearch.toLowerCase()))).map((product) => {
              const sellPrice = product.discountPrice ?? product.basePrice;
              const margin = product.purchasePrice ? sellPrice - product.purchasePrice : null;
              const marginPct = margin !== null && sellPrice > 0 ? Math.round((margin / sellPrice) * 100) : null;
              const catName = typeof product.category === "string" ? "" : getLocalizedText(product.category.name, language);
              return (
              <tr key={product._id} className="group hover:bg-slate-50/60 transition-colors">
                <td className="px-3 py-2.5">
                  {product.images?.[0] ? (
                    <img src={product.images[0]} alt="" className="h-12 w-12 rounded-xl object-cover ring-1 ring-slate-100" />
                  ) : (
                    <div className="grid h-12 w-12 place-items-center rounded-xl bg-slate-100">
                      <Package className="h-5 w-5 text-slate-300" />
                    </div>
                  )}
                </td>
                <td className="px-4 py-2.5">
                  <div className="font-semibold leading-tight text-slate-900">{getLocalizedText(product.name, language)}</div>
                  {catName && <div className="mt-0.5 text-[11px] text-slate-400">{catName}</div>}
                </td>
                <td className="px-4 py-2.5 text-sm text-slate-600">
                  {typeof product.brand === "string" ? product.brand : product.brand.name}
                </td>
                <td className="px-4 py-2.5 text-end">
                  <div className="font-bold text-slate-900">{formatCurrency(sellPrice, language)}</div>
                  {product.discountPrice && product.basePrice !== product.discountPrice && (
                    <div className="text-[11px] text-slate-400 line-through">{formatCurrency(product.basePrice, language)}</div>
                  )}
                </td>
                <td className="px-4 py-2.5 text-end font-semibold text-amber-700">
                  {product.purchasePrice ? formatCurrency(product.purchasePrice, language) : <span className="text-slate-300">—</span>}
                </td>
                <td className="px-4 py-2.5 text-end">
                  {margin !== null ? (
                    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${margin >= 0 ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
                      {marginPct !== null ? `${marginPct}%` : ""}
                      <span className="opacity-70 text-[10px]">({margin >= 0 ? "+" : ""}{formatCurrency(margin, language)})</span>
                    </span>
                  ) : <span className="text-slate-300">—</span>}
                </td>
                <td className="px-4 py-2.5 text-center">
                  <span className={`inline-flex items-center justify-center rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    product.stock === 0 ? "bg-rose-100 text-rose-700" :
                    product.stock === 1 ? "bg-orange-100 text-orange-800 ring-1 ring-orange-300" :
                    product.stock <= 3 ? "bg-amber-100 text-amber-800" :
                    "bg-emerald-50 text-emerald-700"
                  }`}>
                    {product.stock === 0 ? (language === "ar" ? "نفد" : "0") : product.stock === 1 ? `⚠ 1` : product.stock}
                  </span>
                </td>
                <td className="px-4 py-2.5">
                  <div className="flex flex-wrap gap-1">
                    {product.isSoldOut ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                        <PackageX className="h-2.5 w-2.5" /> Sold Out
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                        {language === "ar" ? "نشط" : "Active"}
                      </span>
                    )}
                    {product.isFeatured && !product.isSoldOut && (
                      <span className="inline-flex items-center rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-bold text-orange-700">🔥</span>
                    )}
                    {product.localPickupOnly && (
                      <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-700">{language === "ar" ? "محل" : "Store"}</span>
                    )}
                  </div>
                </td>
                <td className="px-4 py-2.5 pe-5">
                  <div className="flex items-center justify-end gap-2 opacity-0 transition-opacity group-hover:opacity-100">
                    <button
                      onClick={() => setConfirmModal({
                        title: language === "ar" ? (product.isSoldOut ? "تفعيل المنتج" : "إيقاف المنتج") : (product.isSoldOut ? "Activate product" : "Deactivate product"),
                        message: language === "ar"
                          ? (product.isSoldOut ? `تفعيل "${product.name.ar}" وجعله متاحاً للشراء؟` : `إيقاف "${product.name.ar}" وإظهاره كـ Sold Out؟`)
                          : (product.isSoldOut ? `Activate "${product.name.en}"?` : `Mark "${product.name.en}" as Sold Out?`),
                        confirmLabel: language === "ar" ? (product.isSoldOut ? "تفعيل" : "إيقاف") : (product.isSoldOut ? "Activate" : "Deactivate"),
                        tone: product.isSoldOut ? "info" : "danger",
                        onConfirm: () => void adminService.updateProduct(token, product._id, { isSoldOut: !product.isSoldOut }).then(loadAll).catch((error: unknown) => pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error")),
                      })}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${product.isSoldOut ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100" : "bg-rose-50 text-rose-700 hover:bg-rose-100"}`}
                    >
                      {product.isSoldOut ? (language === "ar" ? "تفعيل" : "Activate") : (language === "ar" ? "إيقاف" : "Deactivate")}
                    </button>
                    <button onClick={() => startEditProduct(product)} className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-200 transition">
                      {translate(language, "adminEdit")}
                    </button>
                    <button
                      onClick={() => setConfirmModal({
                        title: language === "ar" ? "حذف المنتج" : "Delete Product",
                        message: language === "ar"
                          ? `هل أنت متأكد من حذف "${product.name.ar}"؟ لا يمكن التراجع.`
                          : `Permanently delete "${product.name.en}"? This cannot be undone.`,
                        confirmLabel: language === "ar" ? "حذف" : "Delete",
                        tone: "danger",
                        onConfirm: () => void adminService.deleteProduct(token, product._id).then(loadAll).catch((error: unknown) => pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error")),
                      })}
                      className="rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-600 hover:bg-rose-100 transition"
                    >
                      {translate(language, "adminDelete")}
                    </button>
                  </div>
                </td>
              </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );

  const renderCategories = () => (
    <div className="space-y-6">
      <Panel title={translate(language, "adminCategoriesTitle")}>
        <div className="grid gap-4 md:grid-cols-4">
          <input value={categoryForm.ar} onChange={(event) => setCategoryForm({ ...categoryForm, ar: event.target.value })} className="field-input" placeholder={translate(language, "adminProductNameAr")} />
          <input value={categoryForm.fr} onChange={(event) => setCategoryForm({ ...categoryForm, fr: event.target.value })} className="field-input" placeholder={translate(language, "adminProductNameFr")} />
          <input value={categoryForm.en} onChange={(event) => setCategoryForm({ ...categoryForm, en: event.target.value })} className="field-input" placeholder={translate(language, "adminProductNameEn")} />
          <input value={categoryForm.slug} onChange={(event) => setCategoryForm({ ...categoryForm, slug: event.target.value })} className="field-input" placeholder={translate(language, "adminSlug")} />
        </div>
        <div className="mt-4 max-w-sm">
          <ImageUploadField token={token} value={categoryForm.image} onChange={(url) => setCategoryForm({ ...categoryForm, image: url })} />
        </div>
        <button
          onClick={() =>
            void adminService
              .createCategory(token, {
                name: { ar: categoryForm.ar, fr: categoryForm.fr, en: categoryForm.en },
                slug: categoryForm.slug,
                image: categoryForm.image || undefined,
                isActive: true,
              })
              .then(async () => {
                setCategoryForm({ ar: "", fr: "", en: "", slug: "", image: "" });
                await loadAll();
              })
              .catch((error: unknown) => pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error"))
          }
          className="primary-button mt-4"
        >
          {translate(language, "adminCreate")}
        </button>
      </Panel>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {categories.map((category) => {
          const draft = categoryDrafts[category._id];
          const isEditing = editingCategoryId === category._id;

          if (isEditing && draft) {
            return (
              <div key={category._id} className="admin-record-card space-y-3">
                <input value={draft.ar} onChange={(event) => setCategoryDrafts((current) => ({ ...current, [category._id]: { ...draft, ar: event.target.value } }))} className="field-input" placeholder={translate(language, "adminProductNameAr")} />
                <input value={draft.fr} onChange={(event) => setCategoryDrafts((current) => ({ ...current, [category._id]: { ...draft, fr: event.target.value } }))} className="field-input" placeholder={translate(language, "adminProductNameFr")} />
                <input value={draft.en} onChange={(event) => setCategoryDrafts((current) => ({ ...current, [category._id]: { ...draft, en: event.target.value } }))} className="field-input" placeholder={translate(language, "adminProductNameEn")} />
                <input value={draft.slug} onChange={(event) => setCategoryDrafts((current) => ({ ...current, [category._id]: { ...draft, slug: event.target.value } }))} className="field-input" placeholder={translate(language, "adminSlug")} />
                <ImageUploadField token={token} value={draft.image} onChange={(url) => setCategoryDrafts((current) => ({ ...current, [category._id]: { ...draft, image: url } }))} />
                <div className="flex flex-wrap gap-3">
                  <button
                    onClick={() =>
                      void adminService
                        .updateCategory(token, category._id, {
                          name: { ar: draft.ar, fr: draft.fr, en: draft.en },
                          slug: draft.slug,
                          image: draft.image || undefined,
                          isActive: draft.isActive,
                        })
                        .then(async () => {
                          setEditingCategoryId(null);
                          await loadAll();
                        })
                        .catch((error: unknown) => pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error"))
                    }
                    className="primary-button"
                  >
                    {translate(language, "adminSave")}
                  </button>
                  <button type="button" onClick={() => setEditingCategoryId(null)} className="ghost-button">
                    {translate(language, "adminCancel")}
                  </button>
                </div>
              </div>
            );
          }

          return (
            <div key={category._id} className="admin-record-card">
              {category.image ? (
                <img src={category.image} alt="" className="mb-3 h-24 w-full rounded-[1rem] object-cover" />
              ) : null}
              <div className="text-lg font-semibold text-slate-950">{getLocalizedText(category.name, language)}</div>
              <div className="mt-1 text-sm text-slate-500">{category.slug}</div>
              <div className="mt-4 flex items-center gap-3">
                <button onClick={() => setEditingCategoryId(category._id)} className="ghost-button px-4 py-2 text-xs">
                  {translate(language, "adminEdit")}
                </button>
                <button onClick={() => void adminService.deleteCategory(token, category._id).then(loadAll).catch((error: unknown) => pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error"))} className="ghost-button px-4 py-2 text-xs text-rose-600">
                  {translate(language, "adminDelete")}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  const renderBrands = () => (
    <div className="space-y-6">
      <Panel title={translate(language, "adminBrandsTitle")}>
        <div className="grid gap-4 md:grid-cols-2">
          <input value={brandForm.name} onChange={(event) => setBrandForm({ ...brandForm, name: event.target.value })} className="field-input" placeholder={translate(language, "adminBrand")} />
          <ImageUploadField token={token} value={brandForm.logo} onChange={(url) => setBrandForm({ ...brandForm, logo: url })} />
        </div>
        <button onClick={() => void adminService.createBrand(token, { ...brandForm, isActive: true }).then(loadAll).catch((error: unknown) => pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error"))} className="primary-button mt-4">
          {translate(language, "adminCreate")}
        </button>
      </Panel>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {brands.map((brand) => {
          const draft = brandDrafts[brand._id];
          const isEditing = editingBrandId === brand._id;

          if (isEditing && draft) {
            return (
              <div key={brand._id} className="admin-record-card space-y-3">
                <input value={draft.name} onChange={(event) => setBrandDrafts((current) => ({ ...current, [brand._id]: { ...draft, name: event.target.value } }))} className="field-input" placeholder={translate(language, "adminBrand")} />
                <ImageUploadField token={token} value={draft.logo} onChange={(url) => setBrandDrafts((current) => ({ ...current, [brand._id]: { ...draft, logo: url } }))} />
                <div className="flex flex-wrap gap-3">
                  <button
                    onClick={() =>
                      void adminService
                        .updateBrand(token, brand._id, { name: draft.name, logo: draft.logo, isActive: draft.isActive })
                        .then(async () => {
                          setEditingBrandId(null);
                          await loadAll();
                        })
                        .catch((error: unknown) => pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error"))
                    }
                    className="primary-button"
                  >
                    {translate(language, "adminSave")}
                  </button>
                  <button type="button" onClick={() => setEditingBrandId(null)} className="ghost-button">
                    {translate(language, "adminCancel")}
                  </button>
                </div>
              </div>
            );
          }

          return (
            <div key={brand._id} className="admin-record-card">
              <div className="text-lg font-semibold text-slate-950">{brand.name}</div>
              <div className="mt-4 flex items-center gap-3">
                <button onClick={() => setEditingBrandId(brand._id)} className="ghost-button px-4 py-2 text-xs">
                  {translate(language, "adminEdit")}
                </button>
                <button onClick={() => void adminService.deleteBrand(token, brand._id).then(loadAll).catch((error: unknown) => pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error"))} className="ghost-button px-4 py-2 text-xs text-rose-600">
                  {translate(language, "adminDelete")}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  const exportOrdersCSV = () => {
    const headers = ["Order #", "Customer", "Phone", "Wilaya", "Status", "Total (DZD)", "Date", "Items"];
    const rows = filteredOrders.map((order) => [
      order.orderNumber,
      order.customer.fullName,
      order.customer.phone,
      typeof order.customer.wilaya === "string" ? order.customer.wilaya : order.customer.wilaya.name.fr,
      order.status,
      String(order.total),
      order.createdAt.slice(0, 10),
      order.items.map((item) => `${item.productName.en ?? item.productName.ar} x${item.quantity}`).join("; "),
    ]);
    const csv = [headers, ...rows].map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const updateOrderStatusAction = async (orderId: string, status: Order["status"], cancellationReason?: string) => {
    setOrderActionId(orderId);
    try {
      await adminService.updateOrderStatus(token, orderId, status, cancellationReason);
      await loadAll();
    } catch (error) {
      pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error");
    } finally {
      setOrderActionId(null);
    }
  };

  const confirmUpdateStatus = (orderId: string, status: Order["status"], orderNumber: string) => {
    const cancelStatuses = new Set(["CANCELLED", "RETURNED", "FAILED"]);
    if (cancelStatuses.has(status)) {
      setCancelReasonInput("");
      setCancelReasonModal({ orderId, status, orderNumber });
      return;
    }
    const statusLabel = translate(language, `status_${status}` as TranslationKey);
    setConfirmModal({
      title: language === "ar" ? "تغيير حالة الطلب" : language === "fr" ? "Changer le statut" : "Change Order Status",
      message: language === "ar"
        ? `هل تريد تغيير حالة الطلب ${orderNumber} إلى "${statusLabel}"؟`
        : language === "fr"
          ? `Changer le statut de la commande ${orderNumber} en "${statusLabel}" ?`
          : `Change order ${orderNumber} status to "${statusLabel}"?`,
      confirmLabel: language === "ar" ? "تأكيد" : language === "fr" ? "Confirmer" : "Confirm",
      tone: "info",
      onConfirm: () => void updateOrderStatusAction(orderId, status),
    });
  };

  const deleteOrderAction = async (orderId: string) => {
    setOrderActionId(orderId);
    try {
      await adminService.deleteOrder(token, orderId);
      await loadAll();
    } catch (error) {
      pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error");
    } finally {
      setOrderActionId(null);
    }
  };

  const confirmDeleteOrder = (orderId: string, orderNumber: string) => {
    setConfirmModal({
      title: language === "ar" ? "حذف الطلب" : language === "fr" ? "Supprimer la commande" : "Delete Order",
      message: language === "ar"
        ? `هل أنت متأكد من حذف الطلب ${orderNumber}؟ لا يمكن التراجع عن هذا الإجراء.`
        : language === "fr"
          ? `Supprimer définitivement la commande ${orderNumber} ? Cette action est irréversible.`
          : `Permanently delete order ${orderNumber}? This cannot be undone.`,
      confirmLabel: language === "ar" ? "حذف" : language === "fr" ? "Supprimer" : "Delete",
      tone: "danger",
      onConfirm: () => void deleteOrderAction(orderId),
    });
  };

  const createZRParcelAction = async (orderId: string) => {
    setOrderActionId(orderId);
    try {
      const result = await adminService.createZRParcel(token, orderId);
      pushToast(`ZR parcel created: ${result.trackingNumber}`, "success");
      await loadAll();
    } catch (error) {
      pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error");
    } finally {
      setOrderActionId(null);
    }
  };

  const confirmCreateZRParcel = (orderId: string, orderNumber: string) => {
    setConfirmModal({
      title: language === "ar" ? "إنشاء شحنة ZR Express" : language === "fr" ? "Créer un colis ZR" : "Create ZR Express Parcel",
      message: language === "ar"
        ? `هل تريد إنشاء شحنة ZR Express للطلب ${orderNumber}؟`
        : language === "fr"
          ? `Créer un colis ZR Express pour la commande ${orderNumber} ?`
          : `Create a ZR Express parcel for order ${orderNumber}?`,
      confirmLabel: language === "ar" ? "إنشاء" : language === "fr" ? "Créer" : "Create",
      tone: "info",
      onConfirm: () => void createZRParcelAction(orderId),
    });
  };

  const syncZRStatusAction = async (orderId: string) => {
    setZrSyncingId(orderId);
    try {
      const result = await adminService.syncZRParcelStatus(token, orderId);
      pushToast(`ZR: ${result.zrState} → ${result.orderStatus}`, "success");
      await loadAll();
    } catch (error) {
      pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error");
    } finally {
      setZrSyncingId(null);
    }
  };

  const setZRStateAction = async (orderId: string, stateId: string, stateLabel: string) => {
    setZrStateChangingId(orderId);
    try {
      await adminService.setZRParcelState(token, orderId, stateId);
      pushToast(language === "ar" ? `تم تغيير حالة ZR إلى: ${stateLabel}` : `ZR state changed to: ${stateLabel}`, "success");
      await loadAll();
    } catch (error) {
      pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error");
    } finally {
      setZrStateChangingId(null);
    }
  };

  const cancelZRParcelAction = (orderId: string, orderNumber: string) => {
    setConfirmModal({
      title: language === "ar" ? "إلغاء شحنة ZR" : "Cancel ZR Parcel",
      message: language === "ar" ? `هل تريد إلغاء شحنة ZR للطلب ${orderNumber}؟` : `Cancel ZR parcel for order ${orderNumber}?`,
      confirmLabel: language === "ar" ? "إلغاء الشحنة" : "Cancel Parcel",
      tone: "danger",
      onConfirm: async () => {
        setZrCancellingId(orderId);
        try {
          await adminService.cancelZRParcel(token, orderId);
          pushToast(language === "ar" ? "تم إلغاء شحنة ZR ✓" : "ZR parcel cancelled", "success");
          await loadAll();
        } catch (error) {
          pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error");
        } finally {
          setZrCancellingId(null);
        }
      },
    });
  };

  const saveOrderNote = async (orderId: string, note: string) => {
    try {
      await adminService.saveOrderNote(token, orderId, note);
      pushToast(language === "ar" ? "تم حفظ الملاحظة ✓" : "Note saved", "success");
      setOrderNoteEditing(null);
      await loadAll();
    } catch (error) {
      pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error");
    }
  };

  const startOrderEdit = (order: Order) => {
    setOrderEditingId(order._id);
    setOrderEditDraft(createOrderEditDraft(order));
  };

  const saveOrderEdit = async (order: Order) => {
    if (!orderEditDraft) {
      return;
    }

    if (!orderEditDraft.customer.wilayaCode.trim()) {
      pushToast(language === "ar" ? "اختر الولاية أولاً" : "Select a wilaya first", "error");
      return;
    }

    if (!orderEditDraft.customer.commune.trim()) {
      pushToast(language === "ar" ? "اختر البلدية أو جهة الشحن" : "Select a commune / shipping destination", "error");
      return;
    }

    if (selectedOrderEditZrTerritories.length > 0 && !orderEditDraft.zrTerritoryId.trim()) {
      pushToast(language === "ar" ? "اختر البلدية من قائمة ZR" : "Select the ZR commune for this wilaya", "error");
      return;
    }

    setOrderSavingId(order._id);
    try {
      await adminService.updateOrder(token, order._id, {
        customer: {
          fullName: orderEditDraft.customer.fullName.trim(),
          phone: orderEditDraft.customer.phone.trim(),
          phone2: orderEditDraft.customer.phone2.trim(),
          wilayaCode: orderEditDraft.customer.wilayaCode.trim(),
          commune: orderEditDraft.customer.commune.trim(),
          address: orderEditDraft.customer.address.trim(),
        },
        deliveryType: orderEditDraft.deliveryType,
        shippingFee: Number(orderEditDraft.shippingFee || 0),
        discount: Number(orderEditDraft.discount || 0),
        promoCode: orderEditDraft.promoCode.trim(),
        zrTerritoryId: orderEditDraft.zrTerritoryId.trim(),
        items: orderEditDraft.items.map((item) => ({
          productId: item.productId,
          variantId: item.variantId,
          productSlug: item.productSlug,
          variantLabel: item.variantLabel.trim(),
          quantity: Number(item.quantity || 0),
          unitPrice: Number(item.unitPrice || 0),
          image: item.image,
          productName: {
            ar: item.productName.ar.trim(),
            fr: item.productName.fr.trim(),
            en: item.productName.en.trim(),
          },
        })),
      });
      pushToast(language === "ar" ? "تم تحديث الطلب ✓" : language === "fr" ? "Commande mise à jour" : "Order updated", "success");
      setOrderEditingId(null);
      setOrderEditDraft(null);
      await loadAll();
    } catch (error) {
      pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error");
    } finally {
      setOrderSavingId(null);
    }
  };

  const loadZRHistory = async (orderId: string) => {
    if (zrHistory[orderId]) {
      setZrHistory((prev) => { const next = { ...prev }; delete next[orderId]; return next; });
      return;
    }
    setZrHistoryLoading(orderId);
    try {
      const history = await adminService.getZRParcelHistory(token, orderId);
      setZrHistory((prev) => ({ ...prev, [orderId]: history }));
    } catch (error) {
      pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error");
    } finally {
      setZrHistoryLoading(null);
    }
  };

  const printBulkLabels = async () => {
    const ids = [...selectedOrderIds];
    if (ids.length === 0) return;
    setBulkLabelPrinting(true);
    try {
      const blob = await adminService.printBulkZRLabels(token, ids);
      const url = URL.createObjectURL(blob instanceof Blob ? blob : new Blob([blob as unknown as BlobPart], { type: "application/pdf" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `zr-labels-bulk.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      setSelectedOrderIds(new Set());
    } catch (error) {
      pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error");
    } finally {
      setBulkLabelPrinting(false);
    }
  };

  const bulkReadyToShipAction = async () => {
    const ids = [...selectedOrderIds];
    if (ids.length === 0) return;
    setBulkReadyToShipping(true);
    try {
      const result = await adminService.bulkReadyToShip(token, ids);
      pushToast(
        language === "ar"
          ? `جاهز للشحن: ${result.succeeded.length} ✓، ${result.failed.length} فشل`
          : `Ready to ship: ${result.succeeded.length} ok, ${result.failed.length} failed`,
        result.failed.length === 0 ? "success" : "error",
      );
      setSelectedOrderIds(new Set());
    } catch (error) {
      pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error");
    } finally {
      setBulkReadyToShipping(false);
    }
  };

  const sendLabelToTelegramAction = async (orderId: string) => {
    setTelegramLabelId(orderId);
    try {
      await adminService.sendLabelToTelegram(token, orderId);
      pushToast(language === "ar" ? "تم إرسال الوصل إلى Telegram ✓" : language === "fr" ? "Bon envoyé sur Telegram ✓" : "Waybill sent to Telegram ✓", "success");
    } catch (error) {
      pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error");
    } finally {
      setTelegramLabelId(null);
    }
  };

  const printReceiptAction = (order: Order) => {
    const wilayaLabel = typeof order.customer.wilaya === "string"
      ? order.customer.wilaya
      : order.customer.wilaya.name.ar || order.customer.wilaya.name.fr || order.customer.wilaya.name.en;
    const html = `<!DOCTYPE html><html dir="rtl" lang="ar"><head><meta charset="UTF-8"><title>وصل طلب ${order.orderNumber}</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: 'Segoe UI', Arial, sans-serif; color: #111; background: #fff; padding: 32px; font-size: 14px; }
  .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #111; padding-bottom: 16px; margin-bottom: 20px; }
  .logo { font-size: 24px; font-weight: 800; letter-spacing: -0.5px; }
  .meta { text-align: left; font-size: 12px; color: #555; }
  .meta .num { font-size: 18px; font-weight: 700; color: #111; }
  .section-title { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #888; margin-bottom: 8px; }
  .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 20px; }
  .info-box { background: #f8f8f8; border-radius: 8px; padding: 12px 16px; }
  .info-box p { margin-bottom: 4px; font-size: 13px; }
  .info-box strong { font-weight: 600; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
  th { text-align: right; padding: 8px 10px; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: #888; border-bottom: 1px solid #e5e5e5; }
  td { padding: 10px; font-size: 13px; border-bottom: 1px solid #f0f0f0; }
  .totals { margin-left: auto; width: 240px; }
  .totals tr td:first-child { color: #666; }
  .totals tr td:last-child { font-weight: 600; text-align: left; }
  .totals .grand td { font-size: 16px; font-weight: 800; border-top: 2px solid #111; padding-top: 10px; }
  .badge { display: inline-block; padding: 3px 10px; border-radius: 20px; font-size: 11px; font-weight: 700; background: #f0fdf4; color: #166534; }
  .footer { margin-top: 24px; padding-top: 16px; border-top: 1px solid #e5e5e5; font-size: 11px; color: #aaa; text-align: center; }
  @media print { body { padding: 16px; } }
</style></head><body>
<div class="header">
  <div class="logo">VisaDZ</div>
  <div class="meta">
    <div class="num">${order.orderNumber}</div>
    <div>${new Date(order.createdAt).toLocaleDateString("fr-DZ", { day: "2-digit", month: "long", year: "numeric" })}</div>
    ${order.zrTrackingNumber ? `<div style="margin-top:4px;font-weight:600">ZR: ${order.zrTrackingNumber}</div>` : ""}
  </div>
</div>
<div class="grid2">
  <div class="info-box">
    <div class="section-title">بيانات الزبون</div>
    <p><strong>${order.customer.fullName}</strong></p>
    <p>${order.customer.phone}${order.customer.phone2 ? ` / ${order.customer.phone2}` : ""}</p>
    <p>${wilayaLabel}${order.customer.commune ? ` — ${order.customer.commune}` : ""}</p>
    ${order.customer.address ? `<p>${order.customer.address}</p>` : ""}
  </div>
  <div class="info-box">
    <div class="section-title">بيانات التسليم</div>
    <p><strong>${order.deliveryType === "HOME_DELIVERY" ? "توصيل للمنزل" : "استلام من المكتب"}</strong></p>
    <p>طريقة الدفع: <strong>COD — الدفع عند التسليم</strong></p>
    <p>الحالة: <span class="badge">${order.status}</span></p>
  </div>
</div>
<div class="section-title">المنتجات</div>
<table>
  <thead><tr><th>المنتج</th><th>المتغير</th><th>الكمية</th><th>السعر</th><th>المجموع</th></tr></thead>
  <tbody>
    ${order.items.map((item) => `<tr>
      <td>${typeof item.productName === "object" ? (item.productName.ar || item.productName.fr || item.productName.en) : item.productName}</td>
      <td style="color:#888">${item.variantLabel ?? "—"}</td>
      <td style="text-align:center">${item.quantity}</td>
      <td>${item.unitPrice.toLocaleString("fr-DZ")} دج</td>
      <td style="font-weight:600">${item.lineTotal.toLocaleString("fr-DZ")} دج</td>
    </tr>`).join("")}
  </tbody>
</table>
<table class="totals">
  <tr><td>المبلغ الفرعي</td><td>${order.subtotal.toLocaleString("fr-DZ")} دج</td></tr>
  ${order.discount > 0 ? `<tr><td>الخصم</td><td>- ${order.discount.toLocaleString("fr-DZ")} دج</td></tr>` : ""}
  <tr><td>رسوم التوصيل</td><td>${order.shippingFee.toLocaleString("fr-DZ")} دج</td></tr>
  <tr class="grand"><td>الإجمالي</td><td>${order.total.toLocaleString("fr-DZ")} دج</td></tr>
</table>
<div class="footer">VisaDZ · visadz.store · شكراً لتسوقك معنا</div>
<script>window.onload = () => { window.print(); }</script>
</body></html>`;
    const w = window.open("", "_blank");
    if (w) { w.document.write(html); w.document.close(); }
  };

  const printLabelAction = async (orderId: string, trackingNumber: string) => {
    setPrintLabelId(orderId);
    try {
      const blob = await adminService.downloadLabel(token, orderId);
      const url = URL.createObjectURL(blob instanceof Blob ? blob : new Blob([blob as unknown as BlobPart], { type: "application/pdf" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `waybill-${trackingNumber}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error");
    } finally {
      setPrintLabelId(null);
    }
  };

  const renderOrders = () => {
    const colOrder = language === "ar" ? "الطلب" : language === "fr" ? "Commande" : "Order";
    const colCustomer = language === "ar" ? "العميل" : language === "fr" ? "Client" : "Customer";
    const colPhone = language === "ar" ? "الهاتف" : language === "fr" ? "Téléphone" : "Phone";
    const colStatus = language === "ar" ? "الحالة" : language === "fr" ? "Statut" : "Status";
    const colTotal = language === "ar" ? "المبلغ" : language === "fr" ? "Total" : "Total";
    const colDate = language === "ar" ? "التاريخ" : language === "fr" ? "Date" : "Date";
    const emptyText = language === "ar" ? "لا توجد طلبات" : language === "fr" ? "Aucune commande" : "No orders found";

    const webhookAlreadyRegistered = zrStatus?.webhooks.some((wh) =>
      wh.url === zrStatus.webhookUrl || wh.url?.includes("/webhooks/zrexpress"),
    );

    return (
      <div className="space-y-4">

        {/* ── مبيعات المحل (Store Walk-in Sales) ── */}
        {(() => {
          const totalSales = storeSales.reduce((s, sl) => s + sl.total, 0);
          return (
            <div className="surface-card overflow-hidden p-0">
              {/* Header — click to expand */}
              <button
                type="button"
                onClick={() => setStoreSalesOpen((v) => !v)}
                className="flex w-full items-center justify-between px-5 py-3.5 text-start transition hover:bg-slate-50"
              >
                <div className="flex items-center gap-3">
                  <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-teal-100 text-teal-700">
                    <Store className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="font-bold text-slate-800">{language === "ar" ? "مبيعات المحل (بدون اسم عميل)" : "Walk-in Store Sales (no client name)"}</div>
                    <div className="text-[11px] text-slate-400">{storeSales.length} {language === "ar" ? "عملية" : "records"} · {formatCurrency(totalSales, language)}</div>
                  </div>
                </div>
                <ChevronDown className={`h-4 w-4 text-slate-400 transition-transform ${storeSalesOpen ? "rotate-180" : ""}`} />
              </button>

              {storeSalesOpen && (
                <div className="border-t border-slate-100 px-5 py-4 space-y-4">
                  {/* Quick-add form — product picker */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const fd = new FormData(e.currentTarget);
                      const qty = storeSaleQty;
                      const price = Number(storeSalePrice);
                      if (!price || price <= 0) { pushToast(language === "ar" ? "أدخل السعر" : "Enter price", "error"); return; }
                      const selectedProduct = products.find((p) => p._id === storeSaleProductId);
                      const payload = {
                        productName: selectedProduct ? getLocalizedText(selectedProduct.name, language) : (fd.get("productName") as string),
                        quantity: qty,
                        salePrice: price,
                        total: qty * price,
                        productId: storeSaleProductId || undefined,
                        notes: fd.get("notes") as string || undefined,
                        date: fd.get("date") as string || undefined,
                      };
                      void adminService.createStoreSale(token, payload)
                        .then((doc) => {
                          setStoreSales((prev) => [doc, ...prev]);
                          setStoreSaleProductId("");
                          setStoreSalePrice("");
                          setStoreSaleQty(1);
                          (e.target as HTMLFormElement).reset();
                          pushToast(language === "ar" ? "تمت الإضافة ✓" : "Added ✓", "success");
                        })
                        .catch(() => pushToast(language === "ar" ? "خطأ" : "Error", "error"));
                    }}
                    className="space-y-3"
                  >
                    {/* Row 1: product picker + qty */}
                    <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
                      <div className="relative">
                        <select
                          value={storeSaleProductId}
                          onChange={(e) => {
                            const pid = e.target.value;
                            setStoreSaleProductId(pid);
                            if (pid) {
                              const p = products.find((x) => x._id === pid);
                              if (p) setStoreSalePrice(String(p.discountPrice ?? p.basePrice));
                            } else {
                              setStoreSalePrice("");
                            }
                          }}
                          className="field-select w-full"
                        >
                          <option value="">{language === "ar" ? "— اختر منتجاً —" : "— Select a product —"}</option>
                          {products.map((p) => (
                            <option key={p._id} value={p._id}>
                              {getLocalizedText(p.name, language)} — {formatCurrency(p.discountPrice ?? p.basePrice, language)} {p.stock === 0 || p.isSoldOut ? `(${language === "ar" ? "نفد المخزون" : "out of stock"})` : p.stock <= 1 ? `(${language === "ar" ? "آخر قطعة" : "last unit"})` : ""}
                            </option>
                          ))}
                        </select>
                      </div>
                      <input
                        name="quantity"
                        type="number"
                        min="1"
                        value={storeSaleQty}
                        onChange={(e) => setStoreSaleQty(Math.max(1, Number(e.target.value) || 1))}
                        placeholder={language === "ar" ? "الكمية" : "Qty"}
                        className="field-input w-24 shrink-0"
                      />
                    </div>

                    {/* Selected product preview + live profit calculator */}
                    {storeSaleProductId && (() => {
                      const p = products.find((x) => x._id === storeSaleProductId);
                      if (!p) return null;
                      const cost = p.purchasePrice ?? null;
                      const sp = Number(storeSalePrice) || 0;
                      const unitProfit = cost != null && sp > 0 ? sp - cost : null;
                      const totalProfit = unitProfit != null ? unitProfit * storeSaleQty : null;
                      const margin = unitProfit != null && sp > 0 ? Math.round((unitProfit / sp) * 100) : null;
                      const isProfitable = unitProfit == null || unitProfit >= 0;
                      return (
                        <div className="space-y-2">
                          <div className="flex items-center gap-3 rounded-2xl border border-teal-200 bg-teal-50 px-4 py-3">
                            {p.images?.[0] && <img src={p.images[0]} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover ring-1 ring-teal-100" />}
                            <div className="flex-1 min-w-0">
                              <div className="font-bold text-slate-800 truncate">{getLocalizedText(p.name, language)}</div>
                              <div className="flex flex-wrap gap-x-3 text-xs text-slate-500">
                                <span>{language === "ar" ? `مخزون: ${p.stock}` : `Stock: ${p.stock}`}</span>
                                {cost != null && <span className="text-slate-400">{language === "ar" ? `التكلفة: ${formatCurrency(cost, language)}` : `Cost: ${formatCurrency(cost, language)}`}</span>}
                              </div>
                            </div>
                            <div className="shrink-0 text-end">
                              <div className="text-[10px] font-semibold uppercase text-slate-400">{language === "ar" ? "سعر البيع" : "Sale price"}</div>
                              <input
                                type="number"
                                min="0"
                                step="1"
                                value={storeSalePrice}
                                onChange={(e) => setStoreSalePrice(e.target.value)}
                                className="mt-0.5 w-32 rounded-xl border border-teal-300 bg-white px-3 py-1.5 text-right font-black text-teal-800 outline-none focus:ring-2 focus:ring-teal-400"
                                required
                              />
                            </div>
                          </div>
                          {/* Live profit preview */}
                          {cost != null && sp > 0 && (
                            <div className={`grid grid-cols-3 gap-2 rounded-2xl border px-4 py-3 text-center text-xs ${isProfitable ? "border-emerald-200 bg-emerald-50" : "border-rose-200 bg-rose-50"}`}>
                              <div>
                                <div className="font-semibold text-slate-500">{language === "ar" ? "التكلفة / وحدة" : "Cost/unit"}</div>
                                <div className="mt-0.5 font-black text-slate-700">{formatCurrency(cost, language)}</div>
                              </div>
                              <div>
                                <div className="font-semibold text-slate-500">{language === "ar" ? `الربح × ${storeSaleQty}` : `Profit × ${storeSaleQty}`}</div>
                                <div className={`mt-0.5 font-black ${isProfitable ? "text-emerald-700" : "text-rose-700"}`}>
                                  {totalProfit != null ? (totalProfit >= 0 ? "+" : "") + formatCurrency(totalProfit, language) : "—"}
                                </div>
                              </div>
                              <div>
                                <div className="font-semibold text-slate-500">{language === "ar" ? "هامش الربح" : "Margin"}</div>
                                <div className={`mt-0.5 font-black ${isProfitable ? "text-emerald-700" : "text-rose-700"}`}>
                                  {margin != null ? `${margin}%` : "—"}
                                </div>
                              </div>
                            </div>
                          )}
                          {cost == null && sp > 0 && (
                            <p className="text-[11px] text-amber-600 text-center">{language === "ar" ? "⚠️ لم يُحدد سعر التكلفة لهذا المنتج — لن يُحسب الربح" : "⚠️ No cost price set for this product — profit won't be calculated"}</p>
                          )}
                        </div>
                      );
                    })()}

                    {/* Row 2: date + notes + submit */}
                    <div className="grid gap-3 sm:grid-cols-[auto_1fr_auto]">
                      <input name="date" type="date" className="field-input w-40" defaultValue={new Date().toISOString().split("T")[0]} />
                      <input name="notes" placeholder={language === "ar" ? "ملاحظات (اختياري)" : "Notes (optional)"} className="field-input" />
                      <button type="submit" className="primary-button px-6">{language === "ar" ? "بيع ✓" : "Sell ✓"}</button>
                    </div>
                  </form>

                  {/* Sales list */}
                  {storeSales.length > 0 && (
                    <div className="overflow-x-auto rounded-xl border border-slate-100">
                      <table className="min-w-[540px] w-full text-sm">
                        <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          <tr>
                            <th className="px-4 py-2.5 text-start">{language === "ar" ? "المنتج" : "Product"}</th>
                            <th className="px-4 py-2.5 text-center">{language === "ar" ? "الكمية" : "Qty"}</th>
                            <th className="px-4 py-2.5 text-end">{language === "ar" ? "السعر" : "Price"}</th>
                            <th className="px-4 py-2.5 text-end text-teal-600">{language === "ar" ? "الإجمالي" : "Total"}</th>
                            <th className="px-4 py-2.5 text-start">{language === "ar" ? "التاريخ" : "Date"}</th>
                            <th className="px-4 py-2.5 text-start">{language === "ar" ? "ملاحظات" : "Notes"}</th>
                            <th className="px-4 py-2.5" />
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {storeSales.slice(0, 10).map((sl) => (
                            <tr key={sl._id} className="hover:bg-slate-50">
                              <td className="px-4 py-2.5 font-medium text-slate-800">{sl.productName}</td>
                              <td className="px-4 py-2.5 text-center font-bold">{sl.quantity}</td>
                              <td className="px-4 py-2.5 text-end">{formatCurrency(sl.salePrice, language)}</td>
                              <td className="px-4 py-2.5 text-end font-black text-teal-700">{formatCurrency(sl.total, language)}</td>
                              <td className="px-4 py-2.5 text-xs text-slate-400">{new Date(sl.date).toLocaleDateString("ar-DZ")}</td>
                              <td className="px-4 py-2.5 text-xs text-slate-400">{sl.notes || "—"}</td>
                              <td className="px-4 py-2.5">
                                <button
                                  onClick={() => setConfirmModal({
                                    title: language === "ar" ? "حذف البيع" : "Delete sale",
                                    message: language === "ar" ? `حذف بيع "${sl.productName}"؟` : `Delete sale of "${sl.productName}"?`,
                                    confirmLabel: language === "ar" ? "حذف" : "Delete",
                                    tone: "danger",
                                    onConfirm: () => void adminService.deleteStoreSale(token, sl._id).then(() => setStoreSales((prev) => prev.filter((x) => x._id !== sl._id))).catch(() => undefined),
                                  })}
                                  className="text-xs text-rose-400 hover:text-rose-600"
                                >
                                  {language === "ar" ? "حذف" : "Del"}
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr className="bg-teal-50 text-sm font-bold">
                            <td colSpan={3} className="px-4 py-2 text-slate-500">{language === "ar" ? "الإجمالي" : "Total"}</td>
                            <td className="px-4 py-2 font-black text-teal-700">{formatCurrency(totalSales, language)}</td>
                            <td colSpan={3} />
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  )}
                  {storeSales.length === 0 && (
                    <p className="text-center text-sm text-slate-400 py-4">{language === "ar" ? "لا توجد مبيعات مسجلة" : "No store sales yet"}</p>
                  )}
                </div>
              )}
            </div>
          );
        })()}

        {/* ZR Express Status Panel — always visible */}
        <div className={`rounded-2xl border px-5 py-4 ${
          zrStatus === null
            ? "border-slate-200 bg-slate-50 animate-pulse"
            : zrStatus.configured
              ? "border-emerald-200 bg-emerald-50"
              : "border-rose-200 bg-rose-50"
        }`}>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              {/* ZR logo mark */}
              <div className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-sm font-black ${
                zrStatus === null ? "bg-slate-200 text-slate-400" : zrStatus.configured ? "bg-emerald-600 text-white" : "bg-rose-100 text-rose-600"
              }`}>
                ZR
              </div>
              <div>
                <div className={`text-base font-bold ${
                  zrStatus === null ? "text-slate-400" : zrStatus.configured ? "text-emerald-800" : "text-rose-700"
                }`}>
                  {zrStatus === null
                    ? (language === "ar" ? "جارٍ التحقق من ZR Express..." : "Checking ZR Express...")
                    : zrStatus.configured
                      ? (language === "ar" ? "ZR Express — متصل ✓" : language === "fr" ? "ZR Express — Connecté ✓" : "ZR Express — Connected ✓")
                      : (language === "ar" ? "ZR Express — غير مُفعّل" : "ZR Express — Not configured")}
                </div>
                {zrStatus?.configured && (
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-emerald-700">
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 font-semibold">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      {language === "ar" ? "الـ API تعمل" : "API active"}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 font-semibold">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      Webhook
                    </span>
                    <span className="font-mono opacity-70">{zrStatus.webhookUrl}</span>
                  </div>
                )}
                {zrStatus && !zrStatus.configured && (
                  <div className="mt-0.5 text-xs text-rose-600">
                    {language === "ar" ? "أضف ZR_EXPRESS_TENANT_ID و ZR_EXPRESS_SECRET_KEY في ملف .env على الخادم" : "Add ZR_EXPRESS_TENANT_ID and ZR_EXPRESS_SECRET_KEY to server .env"}
                  </div>
                )}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {/* Refresh status */}
              <button
                type="button"
                onClick={() => {
                  setZrStatus(null);
                  adminService.getZRStatus(token).then(setZrStatus).catch(() => setZrStatus({ configured: false, webhookUrl: "", webhooks: [] }));
                }}
                className="ghost-button gap-1.5 px-3 py-2 text-xs"
                title={language === "ar" ? "تحديث" : "Refresh"}
              >
                <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 4v6h6"/><path d="M23 20v-6h-6"/><path d="M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4-4.64 4.36A9 9 0 0 1 3.51 15"/></svg>
                {language === "ar" ? "تحديث" : "Refresh"}
              </button>
              {/* Register webhook if not found via API (may be registered via ZR panel) */}
              {zrStatus?.configured && !webhookAlreadyRegistered && (
                <button
                  type="button"
                  disabled={zrWebhookRegistering}
                  onClick={() => {
                    setZrWebhookRegistering(true);
                    adminService.registerZRWebhook(token, zrStatus.webhookUrl)
                      .then(() => {
                        pushToast(language === "ar" ? "تم تسجيل الـ Webhook بنجاح" : "Webhook registered successfully", "success");
                        return adminService.getZRStatus(token).then(setZrStatus);
                      })
                      .catch((error: unknown) => pushToast(error instanceof ApiError ? error.message : "Webhook registration failed", "error"))
                      .finally(() => setZrWebhookRegistering(false));
                  }}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
                >
                  <Package className="h-4 w-4" />
                  {zrWebhookRegistering
                    ? (language === "ar" ? "جارٍ..." : "Registering...")
                    : (language === "ar" ? "ربط Webhook" : language === "fr" ? "Enregistrer" : "Register Webhook")}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Status summary tiles */}
        <div className="grid gap-2 grid-cols-2 sm:grid-cols-3 xl:grid-cols-6">
          {orderSummaryCards.map((card) => {
            const Icon = card.icon;
            const active = orderFilters.status === card.key || (card.key === "all" && orderFilters.status === "all");
            return (
              <button
                key={card.key}
                type="button"
                onClick={() => setOrderFilters((c) => ({ ...c, status: card.key === "all" ? "all" : card.key }))}
                className={`rounded-2xl border px-3 py-2.5 text-start transition ${active ? "border-slate-950 shadow-md shadow-slate-200/50" : "border-slate-200 hover:border-slate-300"} ${card.tone}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <Icon className="h-3.5 w-3.5 opacity-60" />
                  <span className="text-lg font-bold">{card.count}</span>
                </div>
                <div className="mt-1 truncate text-[9px] font-bold uppercase tracking-widest opacity-70">{card.label}</div>
              </button>
            );
          })}
        </div>

        {/* Manual / local order creation */}
        <div className="admin-panel px-5 py-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">طلب محلي (بدون موقع)</h3>
              <p className="mt-0.5 text-xs text-slate-500">أنشئ طلباً يدوياً من رسالة أو مكالمة دون أن يمر بالموقع</p>
            </div>
            <button
              type="button"
              onClick={() => setShowManualOrderForm((v) => !v)}
              className="primary-button gap-2 shrink-0"
            >
              <Package className="h-4 w-4" />
              {showManualOrderForm ? "إخفاء النموذج" : "إنشاء طلب محلي"}
            </button>
          </div>

          {showManualOrderForm ? (
            <div className="mt-5 space-y-4 border-t border-slate-100 pt-5">
              {/* Customer info */}
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                <input
                  value={manualOrderForm.fullName}
                  onChange={(e) => setManualOrderForm((f) => ({ ...f, fullName: e.target.value }))}
                  className="field-input"
                  placeholder="اسم العميل *"
                />
                <input
                  value={manualOrderForm.phone}
                  onChange={(e) => setManualOrderForm((f) => ({ ...f, phone: e.target.value }))}
                  className="field-input"
                  placeholder="الهاتف * (05xxxxxxxx)"
                />
                <input
                  value={manualOrderForm.phone2}
                  onChange={(e) => setManualOrderForm((f) => ({ ...f, phone2: e.target.value }))}
                  className="field-input"
                  placeholder="هاتف ثانٍ (اختياري)"
                />
                <select
                  value={manualOrderForm.wilayaCode}
                  onChange={(e) => setManualOrderForm((f) => ({ ...f, wilayaCode: e.target.value, commune: "" }))}
                  className="field-select"
                >
                  <option value="">اختر الولاية *</option>
                  {wilayas.map((w) => (
                    <option key={w.code} value={w.code}>{w.code} - {w.name.ar}</option>
                  ))}
                </select>
                <select
                  value={manualOrderForm.commune}
                  onChange={(e) => setManualOrderForm((f) => ({ ...f, commune: e.target.value }))}
                  className="field-select"
                  disabled={!manualOrderForm.wilayaCode}
                >
                  <option value="">اختر البلدية *</option>
                  {(wilayas.find((w) => w.code === manualOrderForm.wilayaCode)?.communes || []).map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <input
                  value={manualOrderForm.address}
                  onChange={(e) => setManualOrderForm((f) => ({ ...f, address: e.target.value }))}
                  className="field-input"
                  placeholder="العنوان التفصيلي"
                />
              </div>

              {/* Delivery + promo */}
              <div className="flex flex-wrap items-center gap-3">
                <select
                  value={manualOrderForm.deliveryType}
                  onChange={(e) => setManualOrderForm((f) => ({ ...f, deliveryType: e.target.value as "HOME_DELIVERY" | "DESK_PICKUP" }))}
                  className="field-select max-w-[180px]"
                >
                  <option value="HOME_DELIVERY">توصيل للمنزل</option>
                  <option value="DESK_PICKUP">سحب من المكتب</option>
                </select>
                <input
                  value={manualOrderForm.promoCode}
                  onChange={(e) => setManualOrderForm((f) => ({ ...f, promoCode: e.target.value.toUpperCase() }))}
                  className="field-input max-w-[180px] uppercase"
                  placeholder="كود تخفيض (اختياري)"
                />
              </div>

              {/* Items */}
              <div className="space-y-2">
                <div className="text-sm font-semibold text-slate-700">المنتجات</div>
                {manualOrderForm.items.map((item, idx) => {
                  const selectedProduct = products.find((p) => p._id === item.productId);
                  return (
                    <div key={idx} className="flex flex-wrap items-center gap-2">
                      <select
                        value={item.productId}
                        onChange={(e) => setManualOrderForm((f) => {
                          const updated = [...f.items];
                          updated[idx] = { productId: e.target.value, variantId: "", quantity: "1" };
                          return { ...f, items: updated };
                        })}
                        className="field-select flex-1 min-w-[180px]"
                      >
                        <option value="">اختر المنتج</option>
                        {products.map((p) => (
                          <option key={p._id} value={p._id}>{getLocalizedText(p.name, language)}</option>
                        ))}
                      </select>
                      {selectedProduct?.variants && selectedProduct.variants.length > 0 ? (
                        <select
                          value={item.variantId}
                          onChange={(e) => setManualOrderForm((f) => {
                            const updated = [...f.items];
                            updated[idx] = { ...updated[idx], variantId: e.target.value };
                            return { ...f, items: updated };
                          })}
                          className="field-select max-w-[180px]"
                        >
                          <option value="">اختر الخيار</option>
                          {selectedProduct.variants.map((v) => (
                            <option key={v._id} value={v._id}>{v.ram} {v.storage} {v.color} - {v.price} دج</option>
                          ))}
                        </select>
                      ) : null}
                      <input
                        type="number"
                        min={1}
                        value={item.quantity}
                        onChange={(e) => setManualOrderForm((f) => {
                          const updated = [...f.items];
                          updated[idx] = { ...updated[idx], quantity: e.target.value };
                          return { ...f, items: updated };
                        })}
                        className="field-input w-20"
                        placeholder="الكمية"
                      />
                      {manualOrderForm.items.length > 1 ? (
                        <button
                          type="button"
                          onClick={() => setManualOrderForm((f) => ({ ...f, items: f.items.filter((_, i) => i !== idx) }))}
                          className="ghost-button px-2 py-2 text-rose-600"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      ) : null}
                    </div>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setManualOrderForm((f) => ({ ...f, items: [...f.items, { productId: "", variantId: "", quantity: "1" }] }))}
                  className="ghost-button gap-2 text-sm"
                >
                  + إضافة منتج آخر
                </button>
              </div>

              {/* Submit */}
              <div className="flex flex-wrap gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  disabled={manualOrderSaving}
                  onClick={async () => {
                    if (!manualOrderForm.fullName || !manualOrderForm.phone || !manualOrderForm.wilayaCode || !manualOrderForm.commune) {
                      pushToast("يرجى ملء جميع الحقول المطلوبة", "error");
                      return;
                    }
                    if (manualOrderForm.items.some((i) => !i.productId)) {
                      pushToast("يرجى اختيار منتج لكل سطر", "error");
                      return;
                    }
                    setManualOrderSaving(true);
                    try {
                      await orderService.createOrder({
                        customer: {
                          fullName: manualOrderForm.fullName,
                          phone: manualOrderForm.phone,
                          phone2: manualOrderForm.phone2 || undefined,
                          wilayaCode: manualOrderForm.wilayaCode,
                          commune: manualOrderForm.commune,
                          address: manualOrderForm.address,
                        },
                        items: manualOrderForm.items.map((i) => ({
                          productId: i.productId,
                          variantId: i.variantId || "",
                          quantity: Number(i.quantity) || 1,
                        })),
                        deliveryType: manualOrderForm.deliveryType,
                        promoCode: manualOrderForm.promoCode || undefined,
                        manualConfirm: true,
                      });
                      pushToast("تم إنشاء الطلب بنجاح", "success");
                      setManualOrderForm({ fullName: "", phone: "", phone2: "", wilayaCode: "", commune: "", address: "", deliveryType: "HOME_DELIVERY", promoCode: "", items: [{ productId: "", variantId: "", quantity: "1" }] });
                      setShowManualOrderForm(false);
                      await loadAll();
                    } catch (error) {
                      pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error");
                    } finally {
                      setManualOrderSaving(false);
                    }
                  }}
                  className="primary-button gap-2"
                >
                  {manualOrderSaving ? "جارٍ الحفظ..." : "إنشاء الطلب"}
                </button>
                <button type="button" onClick={() => setShowManualOrderForm(false)} className="ghost-button">
                  إلغاء
                </button>
              </div>
            </div>
          ) : null}
        </div>

        {/* Filter bar */}
        <div className="admin-panel py-4 px-5">
          <div className="flex flex-wrap items-center gap-3">
            <input
              value={orderFilters.orderNumber}
              onChange={(e) => setOrderFilters((c) => ({ ...c, orderNumber: e.target.value }))}
              className="field-input min-w-[110px] flex-1 py-2 text-sm"
              placeholder="Order #"
            />
            <select
              value={orderFilters.status}
              onChange={(e) => setOrderFilters((c) => ({ ...c, status: e.target.value }))}
              className="field-select min-w-[140px] flex-1 py-2 text-sm"
            >
              <option value="all">{translate(language, "filterAllStatuses")}</option>
              {orderStatusOptions.map((s) => (
                <option key={s} value={s}>{translate(language, `status_${s}` as TranslationKey)}</option>
              ))}
            </select>
            <select
              value={orderFilters.wilaya}
              onChange={(e) => setOrderFilters((c) => ({ ...c, wilaya: e.target.value }))}
              className="field-select min-w-[130px] flex-1 py-2 text-sm"
            >
              <option value="all">{translate(language, "filterAllWilayas")}</option>
              {[...new Set(orders.map((o) =>
                typeof o.customer.wilaya === "string"
                  ? o.customer.wilaya
                  : language === "ar" ? o.customer.wilaya.name.ar : language === "fr" ? o.customer.wilaya.name.fr : o.customer.wilaya.name.en,
              ))].map((w) => <option key={w} value={w}>{w}</option>)}
            </select>
            <input
              type="date"
              value={orderFilters.date}
              onChange={(e) => setOrderFilters((c) => ({ ...c, date: e.target.value }))}
              className="field-input min-w-[130px] flex-1 py-2 text-sm"
            />
            <input
              value={orderFilters.phone}
              onChange={(e) => setOrderFilters((c) => ({ ...c, phone: e.target.value }))}
              className="field-input min-w-[130px] flex-1 py-2 text-sm"
              placeholder={translate(language, "filterPhonePlaceholder")}
            />
            <div className="ms-auto flex shrink-0 flex-wrap items-center gap-2">
              <span className="text-sm text-slate-400">{filteredOrders.length} {translate(language, "orders")}</span>
              <button type="button" onClick={exportOrdersCSV} className="ghost-button gap-1.5 px-3 py-2 text-sm">
                <BarChart3 className="h-4 w-4" /> CSV
              </button>
              {selectedOrderIds.size > 0 && (
                <button
                  type="button"
                  disabled={bulkLabelPrinting}
                  onClick={() => void printBulkLabels()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:opacity-60"
                >
                  <Printer className="h-4 w-4" />
                  {bulkLabelPrinting
                    ? (language === "ar" ? "جارٍ التحميل..." : language === "fr" ? "Chargement..." : "Downloading...")
                    : `${language === "ar" ? "طباعة" : language === "fr" ? "Imprimer" : "Print"} ${selectedOrderIds.size} ${language === "ar" ? "وصل" : language === "fr" ? "bons" : "labels"}`}
                </button>
              )}
              {selectedOrderIds.size > 0 && (
                <select
                  defaultValue=""
                  onChange={(e) => {
                    const newStatus = e.target.value;
                    if (!newStatus) return;
                    if (!window.confirm(language === "ar" ? `تغيير حالة ${selectedOrderIds.size} طلب إلى "${newStatus}"؟` : `Change ${selectedOrderIds.size} orders to "${newStatus}"?`)) return;
                    void Promise.all([...selectedOrderIds].map((id) => adminService.updateOrderStatus(token, id, newStatus)))
                      .then(loadAll)
                      .catch((err: unknown) => pushToast(err instanceof ApiError ? err.message : translate(language, "adminActionError"), "error"));
                    e.target.value = "";
                  }}
                  className="field-select py-2 text-sm max-w-[160px]"
                >
                  <option value="">{language === "ar" ? `تغيير الحالة (${selectedOrderIds.size})` : `Bulk status (${selectedOrderIds.size})`}</option>
                  {["CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED"].map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              )}
              {[...selectedOrderIds].some((id) => ordersById.get(id)?.zrParcelId) && (
                <button
                  type="button"
                  disabled={bulkReadyToShipping}
                  onClick={() => void bulkReadyToShipAction()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-600 disabled:opacity-60"
                >
                  <Truck className="h-4 w-4" />
                  {bulkReadyToShipping ? "جارٍ..." : `جاهز للشحن للكل (${selectedOrderIds.size})`}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Orders table */}
        <div className="table-wrap">
          {filteredOrders.length === 0 ? (
            <div className="py-16 text-center text-sm text-slate-400">{emptyText}</div>
          ) : (
            <table className="table-base">
              <thead>
                <tr>
                  <th className="w-6 ps-5" />
                  <th className="w-8 ps-1">
                    <input
                      type="checkbox"
                      className="h-3.5 w-3.5 cursor-pointer rounded"
                      checked={filteredOrders.filter((o) => o.zrTrackingNumber).every((o) => selectedOrderIds.has(o._id)) && filteredOrders.some((o) => o.zrTrackingNumber)}
                      onChange={(e) => {
                        const withTracking = filteredOrders.filter((o) => o.zrTrackingNumber).map((o) => o._id);
                        setSelectedOrderIds(e.target.checked ? new Set(withTracking) : new Set());
                      }}
                      title={language === "ar" ? "تحديد كل الطلبات بوصل" : "Select all with tracking"}
                    />
                  </th>
                  <th>{colOrder}</th>
                  <th>{colCustomer}</th>
                  <th>{colPhone}</th>
                  <th>{colStatus}</th>
                  <th>{colTotal}</th>
                  <th>{colDate}</th>
                  <th className="w-8 pe-5" />
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map((order) => {
                  const busy = orderActionId === order._id;
                  const urgent = order.status === "AWAITING_CALL_CONFIRMATION" || order.status === "PENDING_AI_CONFIRMATION";
                  const isExpanded = expandedOrderId === order._id;
                  const wilayaLabel =
                    typeof order.customer.wilaya === "string"
                      ? order.customer.wilaya
                      : language === "ar"
                        ? order.customer.wilaya.name.ar
                        : language === "fr"
                          ? order.customer.wilaya.name.fr
                          : order.customer.wilaya.name.en;

                  const quickActions =
                    order.status === "AWAITING_CALL_CONFIRMATION" || order.status === "PENDING_AI_CONFIRMATION"
                      ? [{ status: "CONFIRMED" as const, icon: Check }, { status: "PROCESSING" as const, icon: Store }, { status: "CANCELLED" as const, icon: X }]
                      : order.status === "CONFIRMED"
                        ? [{ status: "PROCESSING" as const, icon: Store }, { status: "CANCELLED" as const, icon: X }]
                        : order.status === "PROCESSING"
                          ? [{ status: "SHIPPED" as const, icon: Truck }, { status: "CANCELLED" as const, icon: X }]
                          : order.status === "SHIPPED"
                            ? [{ status: "DELIVERED" as const, icon: Shield }, { status: "RETURNED" as const, icon: AlertTriangle }]
                            : [];

                  return (
                    <Fragment key={order._id}>
                      <tr
                        onClick={() => setExpandedOrderId(isExpanded ? null : order._id)}
                        className={`cursor-pointer transition-colors ${urgent ? "bg-amber-50/50 hover:bg-amber-50" : isExpanded ? "bg-slate-50" : "hover:bg-slate-50/70"}`}
                      >
                        <td className="ps-5 py-3.5">
                          <span
                            className={`block h-2.5 w-2.5 rounded-full ${
                              urgent
                                ? "bg-amber-400 shadow-[0_0_0_3px_rgba(251,191,36,0.25)]"
                                : order.status === "DELIVERED" || order.status === "PICKED_UP"
                                  ? "bg-emerald-400"
                                  : order.status === "CANCELLED" || order.status === "RETURNED" || order.status === "FAILED"
                                    ? "bg-rose-400"
                                    : "bg-slate-300"
                            }`}
                          />
                        </td>
                        <td className="ps-1 py-3.5">
                          {order.zrTrackingNumber ? (
                            <input
                              type="checkbox"
                              className="h-3.5 w-3.5 cursor-pointer rounded"
                              checked={selectedOrderIds.has(order._id)}
                              onChange={(e) => {
                                e.stopPropagation();
                                setSelectedOrderIds((prev) => {
                                  const next = new Set(prev);
                                  if (e.target.checked) next.add(order._id);
                                  else next.delete(order._id);
                                  return next;
                                });
                              }}
                              onClick={(e) => e.stopPropagation()}
                            />
                          ) : null}
                        </td>
                        <td className="py-3.5 font-mono text-xs font-semibold text-slate-600">{order.orderNumber}</td>
                        <td className="py-3.5">
                          <div className="text-sm font-semibold leading-tight text-slate-950">{order.customer.fullName}</div>
                          <div className="mt-0.5 text-xs text-slate-400">{wilayaLabel}{order.customer.commune ? ` · ${order.customer.commune}` : ""}</div>
                        </td>
                        <td className="py-3.5">
                          <a
                            href={`tel:${order.customer.phone}`}
                            className="text-sm font-medium text-teal-600 hover:underline"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {order.customer.phone}
                          </a>
                          {order.customer.callbackWindow ? (
                            <div className="mt-1 text-xs font-semibold text-orange-800">
                              {translate(language, "orderCallbackPreferred")} <bdi dir="ltr" className="whitespace-nowrap">{formatOrderCallbackWindow(order.customer.callbackWindow)}</bdi>
                            </div>
                          ) : null}
                        </td>
                        <td className="py-3.5">
                          <StatusBadge label={order.status} language={language} />
                        </td>
                        <td className="whitespace-nowrap py-3.5 text-sm font-bold text-slate-950">{formatCurrency(order.total, language)}</td>
                        <td className="whitespace-nowrap py-3.5 text-xs text-slate-400">{formatDate(order.createdAt, language)}</td>
                        <td className="pe-5 py-3.5 text-end">
                          <ChevronDown className={`h-4 w-4 text-slate-400 transition-transform duration-200 ${isExpanded ? "rotate-180" : ""}`} />
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr className={urgent ? "bg-amber-50/30" : "bg-slate-50/60"}>
                          <td colSpan={2} />
                          <td colSpan={7} className="pb-5 pe-5 pt-1">
                            {/* Products */}
                            <div className="mb-3 flex flex-wrap gap-2">
                              {order.items.map((item) => (
                                item.productSlug ? (
                                  <a
                                    key={`${order._id}-${item.productId}-${item.variantId ?? item.variantLabel}`}
                                    href={`/products/${item.productSlug}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={(e) => e.stopPropagation()}
                                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm transition hover:border-teal-300 hover:text-teal-700"
                                  >
                                    {getLocalizedText(item.productName, language)}
                                    {item.variantLabel ? <span className="text-slate-400">· {item.variantLabel}</span> : null}
                                    <span className="ms-0.5 font-bold text-slate-950">×{item.quantity}</span>
                                    <ExternalLink className="h-3 w-3 shrink-0 opacity-40" />
                                  </a>
                                ) : (
                                  <span
                                    key={`${order._id}-${item.productId}-${item.variantId ?? item.variantLabel}`}
                                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm"
                                  >
                                    {getLocalizedText(item.productName, language)}
                                    {item.variantLabel ? <span className="text-slate-400">· {item.variantLabel}</span> : null}
                                    <span className="ms-0.5 font-bold text-slate-950">×{item.quantity}</span>
                                  </span>
                                )
                              ))}
                            </div>

                            {/* ZR Express tracking */}
                            {order.zrTrackingNumber ? (
                              <div className="mb-3 space-y-2">
                                {/* Tracking badge + action buttons */}
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700">
                                    <Truck className="h-3.5 w-3.5" />
                                    ZR: {order.zrTrackingNumber}
                                  </span>

                                  {/* Print label */}
                                  <button
                                    type="button"
                                    disabled={printLabelId === order._id}
                                    onClick={(e) => { e.stopPropagation(); void printLabelAction(order._id, order.zrTrackingNumber ?? order.orderNumber); }}
                                    className="ghost-button gap-1.5 px-3 py-1.5 text-xs"
                                  >
                                    {printLabelId === order._id
                                      ? <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-slate-300 border-t-slate-600" />
                                      : <Printer className="h-3.5 w-3.5" />}
                                    {language === "ar" ? "طباعة الوصل" : language === "fr" ? "Imprimer le bon" : "Print Waybill"}
                                  </button>

                                  {/* Send to Telegram */}
                                  <button
                                    type="button"
                                    disabled={telegramLabelId === order._id}
                                    onClick={(e) => { e.stopPropagation(); void sendLabelToTelegramAction(order._id); }}
                                    className="ghost-button gap-1.5 px-3 py-1.5 text-xs"
                                    title="Send waybill to Telegram"
                                  >
                                    {telegramLabelId === order._id ? (
                                      <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-slate-300 border-t-slate-600" />
                                    ) : (
                                      <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor"><path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.894 8.221-1.97 9.28c-.145.658-.537.818-1.084.508l-3-2.21-1.447 1.394c-.16.16-.295.295-.605.295l.213-3.053 5.56-5.023c.242-.213-.054-.333-.373-.12l-6.871 4.326-2.962-.924c-.643-.204-.657-.643.136-.953l11.57-4.461c.537-.194 1.006.131.833.941z"/></svg>
                                    )}
                                    {language === "ar" ? "إرسال إلى Telegram" : language === "fr" ? "Envoyer Telegram" : "Send to Telegram"}
                                  </button>

                                  {/* Sync from ZR */}
                                  <button
                                    type="button"
                                    disabled={zrSyncingId === order._id}
                                    onClick={(e) => { e.stopPropagation(); void syncZRStatusAction(order._id); }}
                                    className="ghost-button gap-1.5 px-3 py-1.5 text-xs"
                                    title="Refresh status from ZR"
                                  >
                                    <svg className={`h-3.5 w-3.5 ${zrSyncingId === order._id ? "animate-spin" : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 4v6h6"/><path d="M23 20v-6h-6"/><path d="M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4-4.64 4.36A9 9 0 0 1 3.51 15"/></svg>
                                    {language === "ar" ? "تحديث الحالة" : language === "fr" ? "Actualiser" : "Sync Status"}
                                  </button>

                                  {/* Change ZR state directly */}
                                  <div className="relative" onClick={(e) => e.stopPropagation()}>
                                    <select
                                      disabled={zrStateChangingId === order._id}
                                      defaultValue=""
                                      onChange={(e) => {
                                        const stateId = e.target.value;
                                        if (!stateId) return;
                                        const labels: Record<string, string> = {
                                          "8a948c66-1ab7-4433-aeb0-94219125d134": "جاهز للشحن",
                                        };
                                        void setZRStateAction(order._id, stateId, labels[stateId] ?? stateId);
                                        e.target.value = "";
                                      }}
                                      className="h-7 cursor-pointer rounded-lg border border-slate-200 bg-white px-2 text-[11px] text-slate-700 shadow-sm hover:border-blue-300 focus:border-blue-400 focus:outline-none focus:ring-1 focus:ring-blue-200 disabled:opacity-50"
                                    >
                                      <option value="" disabled>
                                        {zrStateChangingId === order._id
                                          ? (language === "ar" ? "جارٍ التغيير..." : "Changing...")
                                          : (language === "ar" ? "تغيير حالة ZR" : "Set ZR State")}
                                      </option>
                                      <option value="8a948c66-1ab7-4433-aeb0-94219125d134">جاهز للشحن (Prêt à expédier)</option>
                                    </select>
                                  </div>

                                  {/* Cancel ZR parcel */}
                                  <button
                                    type="button"
                                    disabled={zrCancellingId === order._id}
                                    onClick={(e) => { e.stopPropagation(); cancelZRParcelAction(order._id, order.orderNumber); }}
                                    className="ghost-button gap-1.5 px-3 py-1.5 text-xs text-red-600 hover:bg-red-50"
                                  >
                                    {zrCancellingId === order._id
                                      ? <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-red-300 border-t-red-600" />
                                      : <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="m15 9-6 6M9 9l6 6"/></svg>}
                                    {language === "ar" ? "إلغاء ZR" : "Cancel ZR"}
                                  </button>

                                  {/* Toggle history */}
                                  <button
                                    type="button"
                                    disabled={zrHistoryLoading === order._id}
                                    onClick={(e) => { e.stopPropagation(); void loadZRHistory(order._id); }}
                                    className={`ghost-button gap-1.5 px-3 py-1.5 text-xs ${zrHistory[order._id] ? "font-semibold text-slate-950" : ""}`}
                                  >
                                    <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                                    {zrHistoryLoading === order._id
                                      ? (language === "ar" ? "جارٍ التحميل..." : "Loading...")
                                      : zrHistory[order._id]
                                        ? (language === "ar" ? "إخفاء السجل" : language === "fr" ? "Masquer l'historique" : "Hide History")
                                        : (language === "ar" ? "سجل التتبع" : language === "fr" ? "Historique" : "Track History")}
                                  </button>
                                </div>

                                {/* ZR history timeline */}
                                {zrHistory[order._id] && (
                                  <div className="ms-1 border-s-2 border-emerald-100 ps-4 space-y-2">
                                    {zrHistory[order._id].length === 0 ? (
                                      <p className="text-xs text-slate-400">{language === "ar" ? "لا يوجد سجل بعد" : "No history yet"}</p>
                                    ) : (
                                      zrHistory[order._id].map((entry, idx) => (
                                        <div key={idx} className="flex items-start gap-2">
                                          <span className="mt-0.5 h-2 w-2 shrink-0 rounded-full bg-emerald-400" />
                                          <div>
                                            <div className="text-[11px] font-semibold text-slate-800">
                                              {language === "ar" ? getZRStateAr(entry.state, entry.stateAr) : entry.state}
                                            </div>
                                            <div className="text-[10px] text-slate-400">{entry.date ? new Date(entry.date).toLocaleString(language === "ar" ? "ar-DZ" : language === "fr" ? "fr-DZ" : "en-DZ") : ""}</div>
                                          </div>
                                        </div>
                                      ))
                                    )}
                                  </div>
                                )}
                              </div>
                            ) : zrStatus?.configured && (order.status === "CONFIRMED" || order.status === "PROCESSING") ? (
                              <div className="mb-3">
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={(e) => { e.stopPropagation(); confirmCreateZRParcel(order._id, order.orderNumber); }}
                                  className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] font-semibold text-amber-700 transition hover:bg-amber-100 disabled:opacity-60"
                                >
                                  <Package className="h-3.5 w-3.5" />
                                  {language === "ar" ? "إنشاء شحنة ZR" : language === "fr" ? "Créer colis ZR" : "Create ZR parcel"}
                                </button>
                              </div>
                            ) : null}

                            {/* Phone2 backup number */}
                            {order.customer.phone2 ? (
                              <div className="mb-2 flex items-center gap-1.5 text-xs text-slate-500">
                                <Phone className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                                <a href={`tel:${order.customer.phone2}`} className="font-medium text-teal-600 hover:underline" dir="ltr" onClick={(e) => e.stopPropagation()}>{order.customer.phone2}</a>
                                <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] text-slate-400">{language === "ar" ? "رقم بديل" : language === "fr" ? "N° alternatif" : "Backup"}</span>
                              </div>
                            ) : null}

                            {/* Address + delivery type */}
                            {order.customer.address ? (
                              <div className="mb-3 flex items-center gap-1.5 text-xs text-slate-500">
                                <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                                <span>{order.customer.address}</span>
                                <span className="ms-1.5 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-medium text-slate-500">
                                  {order.deliveryType === "HOME_DELIVERY" ? translate(language, "homeDelivery") : translate(language, "deskPickup")}
                                </span>
                              </div>
                            ) : null}

                            {/* IP + device info */}
                            {(order as Order & { customerIp?: string; ipCountry?: string; userAgent?: string }).customerIp ? (
                              <div className="mb-3 flex flex-wrap items-center gap-2">
                                <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-mono text-[10px] text-slate-600">
                                  🌐 {(order as Order & { customerIp?: string }).customerIp}
                                  {(order as Order & { ipCountry?: string }).ipCountry && (
                                    <span className={`ms-1 font-bold ${(order as Order & { ipCountry?: string }).ipCountry !== "DZ" ? "text-rose-600" : "text-emerald-600"}`}>
                                      ({(order as Order & { ipCountry?: string }).ipCountry})
                                    </span>
                                  )}
                                </span>
                                {(order as Order & { userAgent?: string }).userAgent ? (
                                  <span className="text-[10px] text-slate-400 truncate max-w-[200px]" title={(order as Order & { userAgent?: string }).userAgent}>
                                    📱 {(order as Order & { userAgent?: string }).userAgent?.slice(0, 50)}...
                                  </span>
                                ) : null}
                              </div>
                            ) : null}

                            {/* Admin note */}
                            <div className="mb-3" onClick={(e) => e.stopPropagation()}>
                              {orderNoteEditing === order._id ? (
                                <div className="flex items-start gap-2">
                                  <textarea
                                    autoFocus
                                    value={orderNoteDraft}
                                    onChange={(e) => setOrderNoteDraft(e.target.value)}
                                    rows={2}
                                    className="field-input flex-1 resize-none text-xs"
                                    placeholder={language === "ar" ? "ملاحظة على الطلب..." : "Order note..."}
                                  />
                                  <div className="flex flex-col gap-1">
                                    <button type="button" onClick={() => void saveOrderNote(order._id, orderNoteDraft)} className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-700">{language === "ar" ? "حفظ" : "Save"}</button>
                                    <button type="button" onClick={() => setOrderNoteEditing(null)} className="rounded-lg border border-slate-200 px-3 py-1 text-xs text-slate-500 hover:bg-slate-50">{language === "ar" ? "إلغاء" : "Cancel"}</button>
                                  </div>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => { setOrderNoteEditing(order._id); setOrderNoteDraft(order.adminNote ?? ""); }}
                                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs transition ${order.adminNote ? "border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100" : "border border-dashed border-slate-200 text-slate-400 hover:border-slate-300 hover:text-slate-600"}`}
                                >
                                  <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                                  {order.adminNote ? order.adminNote : (language === "ar" ? "إضافة ملاحظة" : "Add note")}
                                </button>
                              )}
                            </div>

                            {orderEditingId === order._id && orderEditDraft ? (
                              <div className="mb-4 rounded-2xl border border-sky-200 bg-sky-50/60 p-4" onClick={(e) => e.stopPropagation()}>
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                  <h3 className="text-sm font-semibold text-slate-900">
                                    {language === "ar" ? "تعديل بيانات الطلب" : language === "fr" ? "Modifier la commande" : "Edit order"}
                                  </h3>
                                  <div className="text-xs text-slate-500">
                                    {language === "ar" ? "إذا كانت شحنة ZR موجودة فسيتم تحديثها تلقائياً أو إعادة إنشائها" : "ZR parcel will be refreshed when shipping details change"}
                                  </div>
                                </div>
                                <div className="mt-4 grid gap-3 md:grid-cols-2">
                                  <input
                                    value={orderEditDraft.customer.fullName}
                                    onChange={(e) => setOrderEditDraft((current) => current ? { ...current, customer: { ...current.customer, fullName: e.target.value } } : current)}
                                    className="field-input"
                                    placeholder="Full name"
                                  />
                                  <input
                                    value={orderEditDraft.customer.phone}
                                    onChange={(e) => setOrderEditDraft((current) => current ? { ...current, customer: { ...current.customer, phone: e.target.value.replace(/\D/g, "").slice(0, 10) } } : current)}
                                    className="field-input"
                                    placeholder="05XXXXXXXX"
                                    dir="ltr"
                                  />
                                  <input
                                    value={orderEditDraft.customer.phone2}
                                    onChange={(e) => setOrderEditDraft((current) => current ? { ...current, customer: { ...current.customer, phone2: e.target.value.replace(/\D/g, "").slice(0, 10) } } : current)}
                                    className="field-input"
                                    placeholder="Backup phone"
                                    dir="ltr"
                                  />
                                  <select
                                    value={orderEditDraft.customer.wilayaCode}
                                    onChange={(e) => setOrderEditDraft((current) => current ? {
                                      ...current,
                                      zrTerritoryId: "",
                                      customer: {
                                        ...current.customer,
                                        wilayaCode: e.target.value,
                                        commune: "",
                                      },
                                    } : current)}
                                    className="field-select"
                                  >
                                    <option value="">Select wilaya</option>
                                    {wilayas.map((wilaya) => (
                                      <option key={wilaya._id} value={wilaya.code}>
                                        {wilaya.code} � {language === "ar" ? wilaya.name.ar : language === "fr" ? wilaya.name.fr : wilaya.name.en}
                                      </option>
                                    ))}
                                  </select>
                                  {selectedOrderEditZrTerritories.length > 0 ? (
                                    <select
                                      value={orderEditDraft.zrTerritoryId}
                                      onChange={(e) => {
                                        const territory = selectedOrderEditZrTerritories.find((entry) => entry.id === e.target.value) ?? null;
                                        setOrderEditDraft((current) => current ? {
                                          ...current,
                                          zrTerritoryId: territory?.id ?? "",
                                          customer: {
                                            ...current.customer,
                                            commune: territory?.name ?? "",
                                          },
                                        } : current);
                                      }}
                                      className="field-select"
                                    >
                                      <option value="">Select ZR commune</option>
                                      {selectedOrderEditZrTerritories.map((territory) => (
                                        <option key={territory.id} value={territory.id}>
                                          {getZrTerritoryOptionLabel(territory, orderEditDraft.deliveryType, language)}
                                        </option>
                                      ))}
                                    </select>
                                  ) : (
                                    <input
                                      value={orderEditDraft.customer.commune}
                                      onChange={(e) => setOrderEditDraft((current) => current ? {
                                        ...current,
                                        zrTerritoryId: "",
                                        customer: { ...current.customer, commune: e.target.value },
                                      } : current)}
                                      className="field-input"
                                      placeholder="Commune"
                                    />
                                  )}
                                  <select
                                    value={orderEditDraft.deliveryType}
                                    onChange={(e) => setOrderEditDraft((current) => current ? { ...current, deliveryType: e.target.value as Order["deliveryType"] } : current)}
                                    className="field-select"
                                  >
                                    <option value="HOME_DELIVERY">{translate(language, "homeDelivery")}</option>
                                    <option value="DESK_PICKUP">{translate(language, "deskPickup")}</option>
                                  </select>
                                </div>
                                {selectedOrderEditZrTerritories.length > 0 ? (
                                  <div className="mt-2 rounded-xl border border-sky-100 bg-white/80 px-3 py-2 text-xs text-slate-600">
                                    <span className="font-semibold text-slate-800">
                                      {language === "ar" ? "وجهة ZR:" : "ZR destination:"}
                                    </span>
                                    {" "}
                                    {selectedOrderEditTerritory
                                      ? getZrTerritoryOptionLabel(selectedOrderEditTerritory, orderEditDraft.deliveryType, language)
                                      : (language === "ar" ? "اختر البلدية من قائمة ZR بعد تغيير الولاية" : "Choose the ZR commune after changing wilaya")}
                                    {selectedOrderEditTerritory ? (
                                      <span className="ms-2 font-mono text-[11px] text-slate-400">{selectedOrderEditTerritory.id}</span>
                                    ) : null}
                                  </div>
                                ) : null}
                                <textarea
                                  value={orderEditDraft.customer.address}
                                  onChange={(e) => setOrderEditDraft((current) => current ? { ...current, customer: { ...current.customer, address: e.target.value } } : current)}
                                  rows={2}
                                  className="field-input mt-3 w-full resize-none"
                                  placeholder={language === "ar" ? "العنوان" : "Address"}
                                />
                                <div className="mt-3 grid gap-3 md:grid-cols-4">
                                  <input
                                    value={orderEditDraft.shippingFee}
                                    onChange={(e) => setOrderEditDraft((current) => current ? { ...current, shippingFee: e.target.value } : current)}
                                    className="field-input"
                                    placeholder={language === "ar" ? "رسوم التوصيل" : "Shipping fee"}
                                  />
                                  <input
                                    value={orderEditDraft.discount}
                                    onChange={(e) => setOrderEditDraft((current) => current ? { ...current, discount: e.target.value } : current)}
                                    className="field-input"
                                    placeholder={language === "ar" ? "الخصم" : "Discount"}
                                  />
                                  <input
                                    value={orderEditDraft.promoCode}
                                    onChange={(e) => setOrderEditDraft((current) => current ? { ...current, promoCode: e.target.value.toUpperCase() } : current)}
                                    className="field-input"
                                    placeholder={language === "ar" ? "كود الخصم" : "Promo code"}
                                  />
                                  {selectedOrderEditZrTerritories.length === 0 ? (
                                    <input
                                    value={orderEditDraft.zrTerritoryId}
                                    onChange={(e) => setOrderEditDraft((current) => current ? { ...current, zrTerritoryId: e.target.value } : current)}
                                    className="field-input"
                                    placeholder="ZR territory ID"
                                    />
                                  ) : (
                                    <div className="flex items-center rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-500">
                                      {selectedOrderEditTerritory
                                        ? `ZR ID: ${selectedOrderEditTerritory.id}`
                                        : (language === "ar" ? "حدد البلدية من ZR" : "Pick the ZR commune")}
                                    </div>
                                  )}
                                </div>
                                <div className="mt-4 space-y-3">
                                  {orderEditDraft.items.map((item, itemIndex) => {
                                    const selectedProduct = products.find((product) => product._id === item.productId) ?? null;
                                    const selectedVariant = selectedProduct?.variants.find((variant) => variant._id === item.variantId) ?? null;
                                    const replacementOptions = selectedProduct && !orderReplacementProducts.some((product) => product._id === selectedProduct._id)
                                      ? [selectedProduct, ...orderReplacementProducts]
                                      : orderReplacementProducts;

                                    return (
                                    <div key={`${item.variantId}-${itemIndex}`} className="rounded-2xl border border-slate-200 bg-white p-4">
                                      <div className="mb-4 rounded-2xl border border-orange-100 bg-orange-50/70 p-3">
                                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                                          <div>
                                            <div className="text-sm font-black text-slate-900">
                                              {language === "ar" ? "تبديل المنتج داخل الطلب" : "Replace order product"}
                                            </div>
                                            <div className="text-xs font-semibold text-slate-500">
                                              {language === "ar"
                                                ? "اختر منتجاً آخر، ثم احفظ. السعر والمجموع والمخزون يتحدثون تلقائياً."
                                                : "Pick another product, then save. Price, total, and stock update automatically."}
                                            </div>
                                          </div>
                                          {selectedVariant ? (
                                            <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-slate-600">
                                              {language === "ar" ? "المخزون:" : "Stock:"} {selectedVariant.stock}
                                            </span>
                                          ) : null}
                                          {orderEditDraft.items.length > 1 ? (
                                            <button
                                              type="button"
                                              onClick={() => removeOrderEditItem(itemIndex)}
                                              className="rounded-full border border-rose-200 bg-white px-3 py-1 text-xs font-black text-rose-600 hover:bg-rose-50"
                                            >
                                              {language === "ar" ? "حذف السطر" : "Remove line"}
                                            </button>
                                          ) : null}
                                        </div>
                                        <div className="grid gap-2 md:grid-cols-[minmax(0,1fr)_minmax(180px,260px)_auto]">
                                          <select
                                            value={item.productId}
                                            onChange={(e) => applyOrderItemProduct(itemIndex, e.target.value)}
                                            className="field-select min-w-0"
                                          >
                                            {replacementOptions.map((product) => (
                                              <option key={product._id} value={product._id}>
                                                {getLocalizedText(product.name, language)} - {formatCurrency(product.discountPrice ?? product.basePrice, language)}
                                              </option>
                                            ))}
                                          </select>
                                          <select
                                            value={item.variantId}
                                            onChange={(e) => selectedProduct ? applyOrderItemProduct(itemIndex, selectedProduct._id, e.target.value) : undefined}
                                            disabled={!selectedProduct}
                                            className="field-select min-w-0"
                                          >
                                            {selectedProduct?.variants.map((variant) => (
                                              <option key={variant._id} value={variant._id} disabled={variant.stock <= 0 && variant._id !== item.variantId}>
                                                {getOrderVariantOptionLabel(variant)}
                                              </option>
                                            ))}
                                          </select>
                                          <button
                                            type="button"
                                            disabled={!selectedProduct}
                                            onClick={() => selectedProduct ? applyOrderItemProduct(itemIndex, selectedProduct._id, item.variantId) : undefined}
                                            className="rounded-xl border border-orange-200 bg-white px-3 py-2 text-xs font-black text-orange-700 hover:bg-orange-100 disabled:opacity-50"
                                          >
                                            {language === "ar" ? "رجّع السعر" : "Reset price"}
                                          </button>
                                        </div>
                                      </div>
                                      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                                        <input
                                          value={item.productName.ar}
                                          onChange={(e) => setOrderEditDraft((current) => current ? {
                                            ...current,
                                            items: current.items.map((entry, index) => index === itemIndex ? { ...entry, productName: { ...entry.productName, ar: e.target.value } } : entry),
                                          } : current)}
                                          className="field-input"
                                          placeholder="اسم المنتج AR"
                                        />
                                        <input
                                          value={item.productName.fr}
                                          onChange={(e) => setOrderEditDraft((current) => current ? {
                                            ...current,
                                            items: current.items.map((entry, index) => index === itemIndex ? { ...entry, productName: { ...entry.productName, fr: e.target.value } } : entry),
                                          } : current)}
                                          className="field-input"
                                          placeholder="Nom produit FR"
                                        />
                                        <input
                                          value={item.productName.en}
                                          onChange={(e) => setOrderEditDraft((current) => current ? {
                                            ...current,
                                            items: current.items.map((entry, index) => index === itemIndex ? { ...entry, productName: { ...entry.productName, en: e.target.value } } : entry),
                                          } : current)}
                                          className="field-input"
                                          placeholder="Product name EN"
                                        />
                                        <input
                                          value={item.variantLabel}
                                          onChange={(e) => setOrderEditDraft((current) => current ? {
                                            ...current,
                                            items: current.items.map((entry, index) => index === itemIndex ? { ...entry, variantLabel: e.target.value } : entry),
                                          } : current)}
                                          className="field-input"
                                          placeholder={language === "ar" ? "المتغير" : "Variant"}
                                        />
                                        <input
                                          value={item.quantity}
                                          onChange={(e) => setOrderEditDraft((current) => current ? {
                                            ...current,
                                            items: current.items.map((entry, index) => index === itemIndex ? { ...entry, quantity: e.target.value } : entry),
                                          } : current)}
                                          className="field-input"
                                          placeholder={language === "ar" ? "الكمية" : "Qty"}
                                        />
                                        <input
                                          value={item.unitPrice}
                                          onChange={(e) => setOrderEditDraft((current) => current ? {
                                            ...current,
                                            items: current.items.map((entry, index) => index === itemIndex ? { ...entry, unitPrice: e.target.value } : entry),
                                          } : current)}
                                          className="field-input"
                                          placeholder={language === "ar" ? "سعر الوحدة" : "Unit price"}
                                        />
                                        <div className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-500">
                                          SKU: <span className="font-mono">{item.variantId}</span>
                                        </div>
                                        <div className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-500">
                                          {language === "ar" ? "المجموع" : "Line total"}:{" "}
                                          <span className="font-semibold text-slate-900">
                                            {formatCurrency(Number(item.quantity || 0) * Number(item.unitPrice || 0), language)}
                                          </span>
                                        </div>
                                      </div>
                                    </div>
                                    );
                                  })}
                                  <button
                                    type="button"
                                    onClick={addOrderEditItem}
                                    className="rounded-full border border-dashed border-orange-300 bg-white px-4 py-2 text-sm font-black text-orange-700 hover:bg-orange-50"
                                  >
                                    {language === "ar" ? "+ إضافة منتج للطلب" : "+ Add product to order"}
                                  </button>
                                </div>
                                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                                  <div className="text-sm font-semibold text-slate-700">
                                    {language === "ar" ? "الإجمالي الجديد" : language === "fr" ? "Nouveau total" : "Updated total"}:{" "}
                                    <span className="text-slate-950">
                                      {formatCurrency(
                                        orderEditDraft.items.reduce((sum, item) => sum + (Number(item.quantity || 0) * Number(item.unitPrice || 0)), 0) +
                                          Number(orderEditDraft.shippingFee || 0) -
                                          Number(orderEditDraft.discount || 0),
                                        language,
                                      )}
                                    </span>
                                  </div>
                                  <div className="flex flex-wrap gap-2">
                                    <button
                                      type="button"
                                      disabled={orderSavingId === order._id}
                                      onClick={() => void saveOrderEdit(order)}
                                      className="rounded-full bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-60"
                                    >
                                      {orderSavingId === order._id ? (language === "ar" ? "جارٍ الحفظ..." : "Saving...") : (language === "ar" ? "حفظ التعديل" : "Save changes")}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => { setOrderEditingId(null); setOrderEditDraft(null); }}
                                      className="rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100"
                                    >
                                      {language === "ar" ? "إلغاء" : "Cancel"}
                                    </button>
                                  </div>
                                </div>
                              </div>
                            ) : null}

                            {/* Actions */}
                            <div className="flex flex-wrap items-center gap-2">
                              <select
                                value={order.status}
                                onChange={(e) => { e.stopPropagation(); confirmUpdateStatus(order._id, e.target.value as Order["status"], order.orderNumber); }}
                                disabled={busy}
                                className="field-select max-w-[200px] py-2 text-sm"
                                onClick={(e) => e.stopPropagation()}
                              >
                                {orderStatusOptions.map((s) => (
                                  <option key={s} value={s}>{translate(language, `status_${s}` as TranslationKey)}</option>
                                ))}
                              </select>
                              {quickActions.map((action) => {
                                const Icon = action.icon;
                                return (
                                  <button
                                    key={action.status}
                                    type="button"
                                    onClick={(e) => { e.stopPropagation(); confirmUpdateStatus(order._id, action.status, order.orderNumber); }}
                                    disabled={busy}
                                    className="ghost-button gap-1.5 px-4 py-2 text-sm"
                                  >
                                    <Icon className="h-4 w-4" />
                                    {translate(language, `status_${action.status}` as TranslationKey)}
                                  </button>
                                );
                              })}
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); startOrderEdit(order); }}
                                disabled={busy || orderSavingId === order._id}
                                className="ghost-button gap-1.5 px-4 py-2 text-sm"
                              >
                                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4Z"/></svg>
                                {language === "ar" ? "تعديل" : language === "fr" ? "Modifier" : "Edit"}
                              </button>
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); printReceiptAction(order); }}
                                className="ghost-button gap-1.5 px-4 py-2 text-sm"
                                title={language === "ar" ? "طباعة الوصل" : language === "fr" ? "Imprimer le reçu" : "Print Receipt"}
                              >
                                <Printer className="h-4 w-4" />
                                {language === "ar" ? "وصل" : language === "fr" ? "Reçu" : "Receipt"}
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const phone = order.customer?.phone;
                                  if (!phone) return;
                                  if (window.confirm(language === "ar" ? `حظر الرقم ${phone}؟ لن يتمكن من الطلب مجدداً.` : `Block ${phone}? They won't be able to order again.`)) {
                                    void adminService.addToBlacklist(token, phone, `Manual block — order ${order.orderNumber}`)
                                      .then(() => pushToast(language === "ar" ? `تم حظر ${phone}` : `${phone} blocked`, "success"))
                                      .catch((err: unknown) => pushToast(err instanceof ApiError ? err.message : "Error", "error"));
                                  }
                                }}
                                disabled={busy}
                                className="rounded-full px-3 py-2 text-sm font-semibold text-amber-600 transition hover:bg-amber-50 disabled:opacity-60"
                                title={language === "ar" ? "حظر رقم الهاتف" : "Block phone"}
                              >
                                🚫 {language === "ar" ? "حظر" : "Block"}
                              </button>
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); confirmDeleteOrder(order._id, order.orderNumber); }}
                                disabled={busy}
                                className="ms-auto rounded-full px-4 py-2 text-sm font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-60"
                              >
                                {translate(language, "adminDelete")}
                              </button>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Load more */}
        {orders.length < ordersTotal && (
          <div className="mt-4 flex items-center justify-center gap-4">
            <span className="text-sm text-slate-400">
              {language === "ar" ? `${orders.length} من ${ordersTotal} طلب` : language === "fr" ? `${orders.length} sur ${ordersTotal} commandes` : `${orders.length} of ${ordersTotal} orders`}
            </span>
            <button
              type="button"
              disabled={ordersLoadingMore}
              onClick={() => {
                setOrdersLoadingMore(true);
                adminService.getOrders(token, orders.length, 100)
                  .then((result) => {
                    setOrders((prev) => [...prev, ...result.orders]);
                    setOrdersTotal(result.total);
                  })
                  .catch((err: unknown) => pushToast(err instanceof ApiError ? err.message : translate(language, "adminActionError"), "error"))
                  .finally(() => setOrdersLoadingMore(false));
              }}
              className="ghost-button gap-2 px-4 py-2 text-sm"
            >
              {ordersLoadingMore
                ? (language === "ar" ? "جارٍ التحميل..." : language === "fr" ? "Chargement..." : "Loading...")
                : (language === "ar" ? "تحميل المزيد" : language === "fr" ? "Charger plus" : "Load more")}
            </button>
          </div>
        )}
      </div>
    );
  };

  const renderShipping = () => (
    <div className="grid gap-4 xl:grid-cols-2">
      {wilayas.map((wilaya) => (
        <div key={wilaya._id} className="surface-card p-5">
          <div className="text-lg font-semibold text-slate-950">
            {wilaya.code} · {language === "ar" ? wilaya.name.ar : language === "fr" ? wilaya.name.fr : wilaya.name.en}
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <input
              value={shippingDrafts[wilaya._id]?.homeDeliveryFee || ""}
              onChange={(event) =>
                setShippingDrafts((current) => ({
                  ...current,
                  [wilaya._id]: { ...current[wilaya._id], homeDeliveryFee: event.target.value, deskPickupFee: current[wilaya._id]?.deskPickupFee || String(wilaya.deskPickupFee) },
                }))
              }
              className="field-input"
              placeholder={translate(language, "homeDelivery")}
            />
            <input
              value={shippingDrafts[wilaya._id]?.deskPickupFee || ""}
              onChange={(event) =>
                setShippingDrafts((current) => ({
                  ...current,
                  [wilaya._id]: { ...current[wilaya._id], deskPickupFee: event.target.value, homeDeliveryFee: current[wilaya._id]?.homeDeliveryFee || String(wilaya.homeDeliveryFee) },
                }))
              }
              className="field-input"
              placeholder={translate(language, "deskPickup")}
            />
          </div>
          <button
            onClick={() =>
              void adminService
                .updateWilaya(token, wilaya._id, {
                  homeDeliveryFee: Number(shippingDrafts[wilaya._id]?.homeDeliveryFee || wilaya.homeDeliveryFee),
                  deskPickupFee: Number(shippingDrafts[wilaya._id]?.deskPickupFee || wilaya.deskPickupFee),
                })
                .then(loadAll).catch((error: unknown) => pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error"))
            }
            className="primary-button mt-4"
          >
            {translate(language, "adminSave")}
          </button>
        </div>
      ))}
    </div>
  );

  const renderPromos = () => (
    <div className="space-y-6">
      <Panel title={translate(language, "adminPromoTitle")} description={translate(language, "adminPromoCreateDescription")}>
        <div className="grid gap-4 md:grid-cols-4">
          <input value={promoForm.code} onChange={(event) => setPromoForm({ ...promoForm, code: event.target.value.toUpperCase() })} className="field-input uppercase" placeholder={translate(language, "promoCode")} />
          <select value={promoForm.type} onChange={(event) => setPromoForm({ ...promoForm, type: event.target.value })} className="field-select">
            {["FIXED", "PERCENTAGE", "FREE_SHIPPING"].map((type) => (
              <option key={type}>{type}</option>
            ))}
          </select>
          <input value={promoForm.value} onChange={(event) => setPromoForm({ ...promoForm, value: event.target.value })} className="field-input" placeholder={translate(language, "adminBasePrice")} />
          <input value={promoForm.minimumOrderAmount} onChange={(event) => setPromoForm({ ...promoForm, minimumOrderAmount: event.target.value })} className="field-input" placeholder={translate(language, "subtotal")} />
          <input value={promoForm.usageLimit} onChange={(event) => setPromoForm({ ...promoForm, usageLimit: event.target.value })} className="field-input" placeholder={translate(language, "adminPromoUsageLimit")} />
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-500">{translate(language, "adminPromoExpiry")}</label>
            <input type="date" value={promoForm.expiresAt} onChange={(event) => setPromoForm({ ...promoForm, expiresAt: event.target.value })} className="field-input" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-500">{translate(language, "adminPromoAffiliate")}</label>
            <select value={promoForm.affiliate} onChange={(event) => setPromoForm({ ...promoForm, affiliate: event.target.value })} className="field-select">
              <option value="">{translate(language, "adminPromoGeneral")}</option>
              {affiliates.map((affiliate) => (
                <option key={affiliate._id} value={affiliate._id}>
                  {affiliate.name} ({affiliate.referralCode})
                </option>
              ))}
            </select>
          </div>
        </div>
        <p className="mt-2 text-xs leading-6 text-slate-500">{translate(language, "adminPromoAffiliateHint")}</p>
        <button
          onClick={() =>
            void adminService
              .createPromoCode(token, {
                code: promoForm.code,
                type: promoForm.type as PromoCode["type"],
                value: Number(promoForm.value),
                minimumOrderAmount: Number(promoForm.minimumOrderAmount),
                usageLimit: promoForm.usageLimit ? Number(promoForm.usageLimit) : null,
                expiresAt: promoForm.expiresAt || null,
                affiliate: promoForm.affiliate || undefined,
                isActive: true,
                usedCount: 0,
                productRestrictions: [],
                categoryRestrictions: [],
                oneUsePerPhone: true,
              })
              .then(async () => {
                setPromoForm({ code: "", type: "FIXED", value: "1000", minimumOrderAmount: "0", usageLimit: "", expiresAt: "", affiliate: "" });
                await loadAll();
              })
              .catch((error: unknown) => pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error"))
          }
          className="primary-button mt-4"
        >
          {translate(language, "adminCreate")}
        </button>
      </Panel>

      {/* Promo search + filter bar */}
      <div className="flex flex-wrap items-center gap-3">
        <input
          value={promoSearch}
          onChange={(event) => setPromoSearch(event.target.value)}
          className="field-input max-w-xs"
          placeholder="بحث بالكود..."
        />
        <select value={promoStatusFilter} onChange={(event) => setPromoStatusFilter(event.target.value)} className="field-select max-w-[10rem]">
          <option value="all">جميع الحالات</option>
          <option value="active">مفعّل</option>
          <option value="inactive">معطّل</option>
        </select>
        <span className="text-sm text-slate-500">
          {promos.filter((promo) => {
            const q = promoSearch.toLowerCase();
            const isExpired = Boolean(promo.expiresAt && new Date(promo.expiresAt).getTime() < Date.now());
            const isExhausted = Boolean(promo.usageLimit && promo.usedCount >= promo.usageLimit);
            const isActive = promo.isActive && !isExpired && !isExhausted;
            if (promoStatusFilter === "active" && !isActive) return false;
            if (promoStatusFilter === "inactive" && isActive) return false;
            return !q || promo.code.toLowerCase().includes(q);
          }).length} نتيجة
        </span>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {promos.filter((promo) => {
          const q = promoSearch.toLowerCase();
          const isExpired = Boolean(promo.expiresAt && new Date(promo.expiresAt).getTime() < Date.now());
          const isExhausted = Boolean(promo.usageLimit && promo.usedCount >= promo.usageLimit);
          const isActive = promo.isActive && !isExpired && !isExhausted;
          if (promoStatusFilter === "active" && !isActive) return false;
          if (promoStatusFilter === "inactive" && isActive) return false;
          return !q || promo.code.toLowerCase().includes(q);
        }).map((promo) => {
          const draft = promoDrafts[promo._id];
          const isEditing = editingPromoId === promo._id;

          if (isEditing && draft) {
            return (
              <div key={promo._id} className="surface-card space-y-3 p-5">
                <div className="text-lg font-semibold text-slate-950">{promo.code}</div>
                <select value={draft.type} onChange={(event) => setPromoDrafts((current) => ({ ...current, [promo._id]: { ...draft, type: event.target.value } }))} className="field-select">
                  {["FIXED", "PERCENTAGE", "FREE_SHIPPING"].map((type) => (
                    <option key={type}>{type}</option>
                  ))}
                </select>
                <input value={draft.value} onChange={(event) => setPromoDrafts((current) => ({ ...current, [promo._id]: { ...draft, value: event.target.value } }))} className="field-input" placeholder={translate(language, "adminBasePrice")} />
                <input value={draft.usageLimit} onChange={(event) => setPromoDrafts((current) => ({ ...current, [promo._id]: { ...draft, usageLimit: event.target.value } }))} className="field-input" placeholder={translate(language, "adminPromoUsageLimit")} />
                <input type="date" value={draft.expiresAt} onChange={(event) => setPromoDrafts((current) => ({ ...current, [promo._id]: { ...draft, expiresAt: event.target.value } }))} className="field-input" />
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-500">{translate(language, "adminPromoAffiliate")}</label>
                  <select value={draft.affiliate} onChange={(event) => setPromoDrafts((current) => ({ ...current, [promo._id]: { ...draft, affiliate: event.target.value } }))} className="field-select">
                    <option value="">{translate(language, "adminPromoGeneral")}</option>
                    {affiliates.map((affiliate) => (
                      <option key={affiliate._id} value={affiliate._id}>
                        {affiliate.name} ({affiliate.referralCode})
                      </option>
                    ))}
                  </select>
                </div>
                <label className="flex items-center gap-3 text-sm font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={draft.isActive}
                    onChange={(event) => setPromoDrafts((current) => ({ ...current, [promo._id]: { ...draft, isActive: event.target.checked } }))}
                    className="h-4 w-4 rounded border-slate-300"
                  />
                  {translate(language, "enabled")}
                </label>
                <div className="flex flex-wrap gap-3">
                  <button
                    onClick={() =>
                      void adminService
                        .updatePromoCode(token, promo._id, {
                          type: draft.type as PromoCode["type"],
                          value: Number(draft.value),
                          usageLimit: draft.usageLimit ? Number(draft.usageLimit) : null,
                          expiresAt: draft.expiresAt || null,
                          isActive: draft.isActive,
                          affiliate: draft.affiliate || null,
                        })
                        .then(async () => {
                          setEditingPromoId(null);
                          await loadAll();
                        })
                        .catch((error: unknown) => pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error"))
                    }
                    className="primary-button"
                  >
                    {translate(language, "adminSave")}
                  </button>
                  <button type="button" onClick={() => setEditingPromoId(null)} className="ghost-button">
                    {translate(language, "adminCancel")}
                  </button>
                </div>
              </div>
            );
          }

          const isExpired = Boolean(promo.expiresAt && new Date(promo.expiresAt).getTime() < Date.now());
          const isExhausted = Boolean(promo.usageLimit && promo.usedCount >= promo.usageLimit);

          return (
            <div key={promo._id} className="surface-card p-5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-lg font-semibold text-slate-950">{promo.code}</div>
                {promo.isActive && !isExpired && !isExhausted ? (
                  <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700">{translate(language, "enabled")}</span>
                ) : (
                  <span className="rounded-full bg-rose-100 px-3 py-1 text-xs font-semibold text-rose-700">{translate(language, "disabled")}</span>
                )}
              </div>
              <div className="mt-1 text-sm text-slate-500">
                {promo.type} · {promo.value}
                {promo.minimumOrderAmount ? ` · ${translate(language, "subtotal")} >= ${formatCurrency(promo.minimumOrderAmount, language)}` : ""}
              </div>
              <div className="mt-2 text-sm text-slate-500">
                {translate(language, "adminPromoUsageLimit")}: {promo.usedCount}{promo.usageLimit ? ` / ${promo.usageLimit}` : ` (${translate(language, "adminPromoUnlimited")})`}
              </div>
              <div className="mt-1 inline-flex items-center gap-2 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-700">
                <Link2 className="h-3.5 w-3.5" />
                {promo.affiliate && typeof promo.affiliate !== "string"
                  ? `${translate(language, "adminPromoAffiliate")}: ${promo.affiliate.name}`
                  : translate(language, "adminPromoGeneral")}
              </div>
              {promo.expiresAt ? (
                <div className={`mt-1 text-sm ${isExpired ? "text-rose-600" : "text-slate-500"}`}>
                  {translate(language, "adminPromoExpiry")}: {formatDate(promo.expiresAt, language)}
                </div>
              ) : null}
              <div className="mt-4 flex items-center gap-3">
                <button onClick={() => setEditingPromoId(promo._id)} className="text-sm font-semibold text-teal-700">
                  {translate(language, "adminEdit")}
                </button>
                <button onClick={() => void adminService.deletePromoCode(token, promo._id).then(loadAll).catch((error: unknown) => pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error"))} className="text-sm font-semibold text-rose-600">
                  {translate(language, "adminDelete")}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  const renderAffiliates = () => {
    const pendingAffiliates = affiliates.filter((a) => a.status === "PENDING");
    const activeAffiliates = affiliates.filter((a) => a.status === "ACTIVE");
    const totalVisitors = affiliates.reduce((sum, affiliate) => sum + (affiliate.visitorsCount ?? 0), 0);
    // Build per-affiliate order counts from commissions (sale type only, unique orders)
    const ordersByAffiliate = new Map<string, Set<string>>();
    for (const comm of commissions) {
      if (comm.type !== "REFERRAL_BONUS" && comm.order) {
        const affId = typeof comm.affiliate === "string" ? comm.affiliate : comm.affiliate._id;
        const orderId = typeof comm.order === "string" ? comm.order : comm.order._id;
        if (!ordersByAffiliate.has(affId)) ordersByAffiliate.set(affId, new Set());
        ordersByAffiliate.get(affId)!.add(orderId);
      }
    }
    const filteredAffiliates = affiliates.filter((affiliate) => {
      const q = affiliateSearch.toLowerCase();
      if (affiliateStatusFilter !== "all" && affiliate.status !== affiliateStatusFilter) return false;
      return !q || affiliate.name.toLowerCase().includes(q) || affiliate.email.toLowerCase().includes(q) || affiliate.phone?.includes(q) || affiliate.referralCode.toLowerCase().includes(q);
    });

    const levelColors: Record<string, string> = {
      BRONZE: "border-amber-300 bg-amber-50 text-amber-800",
      SILVER: "border-slate-300 bg-slate-100 text-slate-700",
      GOLD: "border-yellow-400 bg-yellow-50 text-yellow-800",
      PLATINUM: "border-teal-400 bg-teal-50 text-teal-800",
    };

    return (
    <div className="space-y-4">
      {/* Summary stat cards */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="surface-card p-4 text-center">
          <div className="text-2xl font-bold text-teal-600">{activeAffiliates.length}</div>
          <div className="text-xs text-slate-500 mt-0.5">{language === "ar" ? "نشط" : "Active"}</div>
        </div>
        <div className="surface-card p-4 text-center">
          <div className="text-2xl font-bold text-amber-600">{pendingAffiliates.length}</div>
          <div className="text-xs text-slate-500 mt-0.5">{language === "ar" ? "في الانتظار" : "Pending"}</div>
        </div>
        <div className="surface-card p-4 text-center">
          <div className="text-2xl font-bold text-slate-800">{affiliates.length}</div>
          <div className="text-xs text-slate-500 mt-0.5">{language === "ar" ? "إجمالي" : "Total"}</div>
        </div>
        <div className="surface-card p-4 text-center">
          <div className="text-2xl font-bold text-sky-700">{totalVisitors}</div>
          <div className="text-xs text-slate-500 mt-0.5">{translate(language, "analyticsVisitors")}</div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="admin-panel flex flex-wrap items-center gap-3 py-3 px-4">
        <input
          value={affiliateSearch}
          onChange={(event) => setAffiliateSearch(event.target.value)}
          className="field-input min-w-[200px] flex-1 py-2 text-sm"
          placeholder={language === "ar" ? "بحث بالاسم أو البريد أو الكود..." : "Search name, email, code..."}
        />
        <select value={affiliateStatusFilter} onChange={(event) => setAffiliateStatusFilter(event.target.value)} className="field-select py-2 text-sm max-w-[130px]">
          <option value="all">{language === "ar" ? "الكل" : "All"}</option>
          <option value="PENDING">{language === "ar" ? "انتظار" : "Pending"}</option>
          <option value="ACTIVE">{language === "ar" ? "نشط" : "Active"}</option>
          <option value="BLOCKED">{language === "ar" ? "محظور" : "Blocked"}</option>
        </select>
        {pendingAffiliates.length > 0 && (
          <button
            onClick={() => void Promise.all(
              pendingAffiliates.map((a) => adminService.updateAffiliate(token, a._id, { status: "ACTIVE", commissionRate: a.commissionRate, level: a.level || "BRONZE" }))
            ).then(loadAll).catch((error: unknown) => pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error"))}
            className="inline-flex items-center gap-1.5 rounded-full bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700"
          >
            <Check className="h-4 w-4" />
            {language === "ar" ? `قبول الكل (${pendingAffiliates.length})` : `Approve all (${pendingAffiliates.length})`}
          </button>
        )}
        <button
          onClick={() =>
            setConfirmModal({
              title: language === "ar" ? "إرسال بريد التحديث لجميع المسوّقين" : "Send commission update email to all affiliates",
              message: language === "ar"
                ? `سيتم إرسال بريد إلكتروني عربي لجميع المسوّقين النشطين (${activeAffiliates.length}) يشرح شرائح العمولة الجديدة. هل تريد المتابعة؟`
                : `This will email all ${activeAffiliates.length} active affiliates with the new commission tiers. Continue?`,
              confirmLabel: language === "ar" ? "إرسال" : "Send",
              tone: "info",
              onConfirm: () =>
                void adminService.notifyAffiliatesCommissionUpdate(token)
                  .then((result) => pushToast(
                    language === "ar"
                      ? `✅ تم الإرسال: ${result.sent} رسالة${result.failed > 0 ? ` · فشل: ${result.failed}` : ""}`
                      : `✅ Sent: ${result.sent}${result.failed > 0 ? ` · Failed: ${result.failed}` : ""}`,
                    "success",
                  ))
                  .catch((error: unknown) => pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error")),
            })
          }
          className="inline-flex items-center gap-1.5 rounded-full border border-violet-200 bg-violet-50 px-4 py-2 text-sm font-semibold text-violet-700 hover:bg-violet-100 transition"
        >
          📧 {language === "ar" ? `إعلام المسوّقين بالعمولات الجديدة` : "Notify affiliates of new commissions"}
        </button>
        <span className="text-sm text-slate-400">{filteredAffiliates.length} {language === "ar" ? "مسوّق" : "affiliates"}</span>
      </div>

      {/* Table */}
      <div className="table-wrap">
        <table className="table-base">
          <thead>
            <tr>
              <th className="ps-5">{language === "ar" ? "المسوّق" : "Affiliate"}</th>
              <th>{language === "ar" ? "المستوى" : "Level"}</th>
              <th>{language === "ar" ? "الرصيد" : "Balance"}</th>
              <th className="hidden md:table-cell">{language === "ar" ? "أداء" : "Performance"}</th>
              <th className="hidden md:table-cell">{language === "ar" ? "الكود" : "Code"}</th>
              <th className="hidden lg:table-cell">{language === "ar" ? "المحوِّل" : "Referred by"}</th>
              <th>{language === "ar" ? "الحالة" : "Status"}</th>
              <th>{language === "ar" ? "إجراء" : "Actions"}</th>
            </tr>
          </thead>
          <tbody>
            {filteredAffiliates.map((affiliate) => {
              const draft = affiliateDrafts[affiliate._id];
              const level = draft?.level || affiliate.level || "BRONZE";
              const LevelIcon = levelIcons[level];
              const referrer = typeof affiliate.referredBy === "string" ? null : affiliate.referredBy;
              const totalBalance = affiliate.balancePending + affiliate.balanceApproved;
              const affOrderCount = ordersByAffiliate.get(affiliate._id)?.size ?? 0;
              const affVisitors = affiliate.visitorsCount ?? 0;
              const convRate = affVisitors > 0 ? Math.round((affOrderCount / affVisitors) * 100) : 0;
              return (
                <tr key={affiliate._id} className={affiliate.status === "PENDING" ? "bg-amber-50/60" : ""}>
                  {/* Name + contact */}
                  <td className="ps-5">
                    <div className="font-semibold text-slate-950">{affiliate.name}</div>
                    <div className="text-xs text-slate-400 mt-0.5">{affiliate.email}</div>
                    <div className="text-xs text-slate-400" dir="ltr">{affiliate.phone}</div>
                  </td>

                  {/* Level selector */}
                  <td>
                    <div className="flex flex-col gap-1.5">
                      <span className={`inline-flex items-center gap-1 self-start rounded-full border px-2 py-0.5 text-[10px] font-bold ${levelColors[level] || ""}`}>
                        <LevelIcon className="h-3 w-3" />
                        {level}
                      </span>
                      <select
                        value={level}
                        onChange={(e) => setAffiliateDrafts((c) => ({ ...c, [affiliate._id]: { status: c[affiliate._id]?.status || affiliate.status, commissionRate: c[affiliate._id]?.commissionRate || String(affiliate.commissionRate), level: e.target.value as AffiliateLevel } }))}
                        className="field-select py-1 text-xs max-w-[90px]"
                      >
                        {affiliateLevelOrder.map((l) => <option key={l} value={l}>{l}</option>)}
                      </select>
                    </div>
                  </td>

                  {/* Balance */}
                  <td>
                    <div className="text-sm font-bold text-slate-950">{formatCurrency(totalBalance, language)}</div>
                    {affiliate.balancePaid > 0 && (
                      <div className="text-[10px] text-slate-400">{language === "ar" ? "مدفوع:" : "Paid:"} {formatCurrency(affiliate.balancePaid, language)}</div>
                    )}
                  </td>

                  {/* Performance: visitors + orders + conversion */}
                  <td className="hidden md:table-cell">
                    <div className="space-y-0.5 text-xs">
                      <div className="text-slate-500">{language === "ar" ? "زوار:" : "Visitors:"} <span className="font-semibold text-sky-700">{affVisitors.toLocaleString()}</span></div>
                      <div className="text-slate-500">{language === "ar" ? "طلبات:" : "Orders:"} <span className="font-semibold text-teal-700">{affOrderCount}</span></div>
                      {affVisitors > 0 && (
                        <div className="text-slate-500">{language === "ar" ? "تحويل:" : "Conv.:"} <span className={`font-semibold ${convRate >= 5 ? "text-emerald-700" : "text-slate-600"}`}>{convRate}%</span></div>
                      )}
                    </div>
                  </td>

                  {/* Code */}
                  <td className="hidden md:table-cell">
                    <code className="rounded-lg bg-slate-100 px-2 py-1 text-xs font-mono font-bold text-slate-700">{affiliate.referralCode}</code>
                  </td>

                  {/* Referred by */}
                  <td className="hidden lg:table-cell">
                    {referrer ? (
                      <span className="text-xs text-teal-700 font-medium">↑ {referrer.name}</span>
                    ) : (
                      <span className="text-xs text-slate-300">—</span>
                    )}
                  </td>

                  {/* Status selector */}
                  <td>
                    <select
                      value={draft?.status || affiliate.status}
                      onChange={(e) => setAffiliateDrafts((c) => ({ ...c, [affiliate._id]: { status: e.target.value as Affiliate["status"], commissionRate: c[affiliate._id]?.commissionRate || String(affiliate.commissionRate), level: c[affiliate._id]?.level || affiliate.level || "BRONZE" } }))}
                      className="field-select py-1 text-xs max-w-[100px]"
                    >
                      {["PENDING", "ACTIVE", "BLOCKED"].map((s) => <option key={s}>{s}</option>)}
                    </select>
                  </td>

                  {/* Save button */}
                  <td>
                    <button
                      onClick={() => void adminService.updateAffiliate(token, affiliate._id, {
                        status: draft?.status || affiliate.status,
                        commissionRate: Number(draft?.commissionRate || affiliate.commissionRate),
                        level: draft?.level || affiliate.level || "BRONZE",
                      }).then(loadAll).catch((error: unknown) => pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error"))}
                      className="ghost-button px-3 py-1.5 text-xs"
                    >
                      {translate(language, "adminSave")}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {filteredAffiliates.length === 0 && (
          <div className="py-12 text-center text-sm text-slate-400">{language === "ar" ? "لا يوجد مسوّقون" : "No affiliates found"}</div>
        )}
      </div>
    </div>
    );
  };

  const renderCommissions = () => {
    const filteredCommissions = commissions.filter((c) =>
      commissionStatusFilter === "all" || c.status === commissionStatusFilter
    );
    const pendingOnes = commissions.filter((c) => c.status === "PENDING");
    const approvedOnes = commissions.filter((c) => c.status === "APPROVED");
    return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <select value={commissionStatusFilter} onChange={(event) => setCommissionStatusFilter(event.target.value)} className="field-select max-w-[12rem]">
          <option value="all">جميع الحالات</option>
          <option value="PENDING">في الانتظار</option>
          <option value="APPROVED">موافق عليها</option>
          <option value="PAID">مدفوعة</option>
          <option value="REJECTED">مرفوضة</option>
        </select>
        {pendingOnes.length > 0 && (
          <button
            onClick={() =>
              void Promise.all(pendingOnes.map((c) => adminService.approveCommission(token, c._id)))
                .then(loadAll)
                .catch((error: unknown) => pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error"))
            }
            className="ghost-button gap-2 border-teal-300 text-teal-700 hover:bg-teal-50"
          >
            <Check className="h-4 w-4" />
            الموافقة على الكل ({pendingOnes.length})
          </button>
        )}
        {approvedOnes.length > 0 && (
          <button
            onClick={() =>
              void Promise.all(approvedOnes.map((c) => adminService.markCommissionPaid(token, c._id)))
                .then(loadAll)
                .catch((error: unknown) => pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error"))
            }
            className="primary-button gap-2"
          >
            <Check className="h-4 w-4" />
            تحديد الكل مدفوع ({approvedOnes.length})
          </button>
        )}
        <span className="text-sm text-slate-500">{filteredCommissions.length} عمولة</span>
      </div>
    <div className="grid gap-4 xl:grid-cols-2">
      {filteredCommissions.map((commission) => {
        const orderId = typeof commission.order === "string" ? commission.order : commission.order?._id;
        const order = orderId ? ordersById.get(orderId) : undefined;
        const affiliateName = typeof commission.affiliate === "string" ? commission.affiliate : commission.affiliate?.name ?? "";
        const affiliatePhone = typeof commission.affiliate === "object" && commission.affiliate ? commission.affiliate.phone : "";

        return (
          <div key={commission._id} className="surface-card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="font-semibold text-slate-950">{affiliateName}</div>
                {affiliatePhone && <div className="text-xs text-slate-400">{affiliatePhone}</div>}
                <div className="mt-1 text-xs text-slate-500">
                  {commission.type === "REFERRAL_BONUS" ? "🎁 مكافأة إحالة" : `طلب: ${order?.orderNumber || orderId || "—"}`}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge label={commission.status} language={language} />
                <span className="text-base font-black text-slate-900">{formatCurrency(commission.amount, language)}</span>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {commission.status === "PENDING" && (
                <button onClick={() => void adminService.approveCommission(token, commission._id).then(loadAll).catch((error: unknown) => pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error"))} className="ghost-button gap-1.5 border-teal-300 text-teal-700 hover:bg-teal-50 py-1.5 text-xs">
                  <Check className="h-3.5 w-3.5" /> الموافقة
                </button>
              )}
              {commission.status === "APPROVED" && (
                <button onClick={() => void adminService.markCommissionPaid(token, commission._id).then(loadAll).catch((error: unknown) => pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error"))} className="primary-button py-1.5 text-xs gap-1.5">
                  <Check className="h-3.5 w-3.5" /> {translate(language, "adminMarkPaid")}
                </button>
              )}
            </div>
          </div>
        );
      })}
      {filteredCommissions.length === 0 && (
        <div className="col-span-2 rounded-2xl border-2 border-dashed border-slate-200 py-12 text-center text-slate-400">
          {language === "ar" ? "لا توجد عمولات" : "No commissions found"}
        </div>
      )}
    </div>
    </div>
    );
  };

  const renderWithdrawals = () => {
    const filteredWithdrawals = [...withdrawals]
      .filter((w) => withdrawalStatusFilter === "all" || w.status === withdrawalStatusFilter)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return (
    <div className="space-y-4">
      <Panel title={translate(language, "adminWithdrawalsTitle")} description={translate(language, "adminWithdrawalsDescription")}>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <select value={withdrawalStatusFilter} onChange={(event) => setWithdrawalStatusFilter(event.target.value)} className="field-select max-w-[12rem]">
            <option value="all">جميع الحالات</option>
            <option value="PENDING">في الانتظار</option>
            <option value="APPROVED">موافق عليه</option>
            <option value="PAID">مدفوع</option>
            <option value="REJECTED">مرفوض</option>
          </select>
          <span className="text-sm text-slate-500">{filteredWithdrawals.length} طلب</span>
        </div>
        {filteredWithdrawals.length ? (
          <div className="grid gap-4 xl:grid-cols-2">
            {filteredWithdrawals.map((withdrawal) => {
              const affiliate = typeof withdrawal.affiliate === "string" ? null : withdrawal.affiliate;
              return (
                <div key={withdrawal._id} className="surface-card p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-lg font-semibold text-slate-950">{formatCurrency(withdrawal.amount, language)}</div>
                    <StatusBadge label={withdrawal.status} language={language} />
                  </div>
                  {affiliate ? (
                    <div className="mt-2 grid gap-1 text-sm text-slate-500">
                      <div className="flex items-center gap-2">
                        <Wallet className="h-4 w-4 shrink-0" />
                        {affiliate.name}
                      </div>
                      <div className="flex items-center gap-2">
                        <Mail className="h-4 w-4 shrink-0" />
                        {affiliate.email}
                      </div>
                      <div className="flex items-center gap-2">
                        <Phone className="h-4 w-4 shrink-0" />
                        {affiliate.phone}
                      </div>
                    </div>
                  ) : null}
                  <div className="mt-2 text-sm text-slate-500">
                    {withdrawal.method === "RIP" ? translate(language, "affiliateMethodRip") : translate(language, "affiliateMethodCardless")}: {withdrawal.accountInfo}
                  </div>
                  <div className="mt-1 text-sm text-slate-500">{formatDate(withdrawal.createdAt, language)}</div>
                  {affiliate ? (
                    <div className="mt-4 border-t border-slate-100 pt-4">
                      <div className="text-xs font-bold uppercase tracking-[0.24em] text-slate-400">{translate(language, "adminWithdrawalCommissionHistory")}</div>
                      {(() => {
                        const affiliateCommissions = commissions.filter((commission) => commission.affiliate && typeof commission.affiliate !== "string" && commission.affiliate._id === affiliate._id);
                        if (!affiliateCommissions.length) {
                          return <div className="mt-2 text-sm text-slate-500">{translate(language, "adminNoCommissionsForAffiliate")}</div>;
                        }
                        return (
                          <div className="mt-2 space-y-2">
                            {affiliateCommissions.map((commission) => {
                              const orderId = typeof commission.order === "string" ? commission.order : commission.order?._id;
                              const order = orderId ? ordersById.get(orderId) : undefined;
                              return (
                                <div key={commission._id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm">
                                  <div className="flex items-center gap-2 text-slate-600">
                                    <span className="font-medium text-slate-900">{order?.orderNumber || orderId}</span>
                                    {order ? <StatusBadge label={order.status} language={language} /> : null}
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <span className="text-slate-600">{formatCurrency(commission.amount, language)}</span>
                                    <StatusBadge label={commission.status} language={language} />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        );
                      })()}
                    </div>
                  ) : null}
                  {withdrawal.status !== "PAID" ? (
                    <div className="mt-4 flex flex-wrap gap-3">
                      {withdrawal.status !== "APPROVED" ? (
                        <button
                          onClick={() =>
                            void adminService
                              .updateWithdrawal(token, withdrawal._id, "APPROVED")
                              .then(loadAll)
                              .catch((error: unknown) => pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error"))
                          }
                          className="ghost-button"
                        >
                          {translate(language, "adminWithdrawalApprove")}
                        </button>
                      ) : null}
                      <button
                        onClick={() =>
                          void adminService
                            .updateWithdrawal(token, withdrawal._id, "PAID")
                            .then(loadAll)
                            .catch((error: unknown) => pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error"))
                        }
                        className="primary-button"
                      >
                        {translate(language, "adminMarkPaid")}
                      </button>
                      {withdrawal.status !== "REJECTED" ? (
                        <button
                          onClick={() =>
                            void adminService
                              .updateWithdrawal(token, withdrawal._id, "REJECTED")
                              .then(loadAll)
                              .catch((error: unknown) => pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error"))
                          }
                          className="text-sm font-semibold text-rose-600"
                        >
                          {translate(language, "adminWithdrawalReject")}
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        ) : (
          <EmptyState title={translate(language, "adminWithdrawalsTitle")} description={translate(language, "adminNoWithdrawals")} />
        )}
      </Panel>
    </div>
    );
  };

  const renderCouponRequests = () => {
    const filteredCoupons = couponRequests.filter(
      (r) => couponStatusFilter === "all" || r.status === couponStatusFilter
    );
    return (
    <div className="space-y-4">
      <Panel title={translate(language, "adminCouponRequestsTitle")} description={translate(language, "adminCouponRequestsDescription")}>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <select value={couponStatusFilter} onChange={(event) => setCouponStatusFilter(event.target.value)} className="field-select max-w-[12rem]">
            <option value="PENDING">في الانتظار</option>
            <option value="APPROVED">موافق عليه</option>
            <option value="REJECTED">مرفوض</option>
            <option value="all">الكل</option>
          </select>
          <span className="text-sm text-slate-500">{filteredCoupons.length} طلب</span>
        </div>
        {filteredCoupons.length ? (
          <div className="grid gap-4 xl:grid-cols-2">
            {filteredCoupons.map((request) => {
              const affiliate = typeof request.affiliate === "string" ? null : request.affiliate;
              const draft = couponDrafts[request._id] || { code: request.desiredCode || "", adminNote: request.adminNote || "" };
              return (
                <div key={request._id} className="surface-card p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-lg font-semibold text-slate-950">{affiliate?.name}</div>
                    <StatusBadge label={request.status} language={language} />
                  </div>
                  <div className="mt-2 text-sm text-slate-600">
                    {request.type === "FREE_SHIPPING"
                      ? translate(language, "freeShipping")
                      : request.type === "PERCENTAGE"
                        ? `${request.value}%`
                        : formatCurrency(request.value, language)}
                    {request.desiredCode ? ` · ${request.desiredCode}` : ""}
                  </div>
                  <div className="mt-1 text-sm text-slate-500">{request.reason}</div>
                  <div className="mt-1 text-xs text-slate-400">{formatDate(request.createdAt, language)}</div>
                  {request.status === "PENDING" ? (
                    <div className="mt-4 space-y-3">
                      <input
                        value={draft.code}
                        onChange={(event) => setCouponDrafts((current) => ({ ...current, [request._id]: { ...draft, code: event.target.value.toUpperCase() } }))}
                        className="field-input uppercase"
                        placeholder={translate(language, "affiliateDesiredCode")}
                      />
                      <textarea
                        value={draft.adminNote}
                        onChange={(event) => setCouponDrafts((current) => ({ ...current, [request._id]: { ...draft, adminNote: event.target.value } }))}
                        className="field-input"
                        rows={2}
                        placeholder={translate(language, "adminCouponRequestNote")}
                      />
                      <div className="flex flex-wrap gap-3">
                        <button
                          onClick={() =>
                            void adminService
                              .updateCouponRequest(token, request._id, { status: "APPROVED", code: draft.code.trim() || undefined, adminNote: draft.adminNote.trim() || undefined })
                              .then(loadAll)
                              .catch((error: unknown) => pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error"))
                          }
                          className="primary-button gap-2"
                        >
                          <Check className="h-4 w-4" />
                          {translate(language, "adminApprove")}
                        </button>
                        <button
                          onClick={() =>
                            void adminService
                              .updateCouponRequest(token, request._id, { status: "REJECTED", adminNote: draft.adminNote.trim() || undefined })
                              .then(loadAll)
                              .catch((error: unknown) => pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error"))
                          }
                          className="ghost-button gap-2 text-rose-600"
                        >
                          <X className="h-4 w-4" />
                          {translate(language, "adminWithdrawalReject")}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      {request.promoCode && typeof request.promoCode !== "string" ? (
                        <div className="mt-3 inline-flex items-center gap-2 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700">
                          <Gift className="h-3.5 w-3.5" />
                          {request.promoCode.code}
                        </div>
                      ) : null}
                      {request.adminNote ? <p className="mt-2 text-xs leading-6 text-slate-500">{request.adminNote}</p> : null}
                    </>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <EmptyState title={translate(language, "adminCouponRequestsTitle")} description={translate(language, "adminNoCouponRequests")} />
        )}
      </Panel>
    </div>
    );
  };

  const renderSettings = () =>
    settings ? (
      <div className="space-y-6">
        <Panel title={translate(language, "adminSettingsTitle")}>
          <div className="grid gap-4 md:grid-cols-2">
            <IconField icon={Store}>
              <input value={settings.storeName} onChange={(event) => setSettings({ ...settings, storeName: event.target.value })} className="field-input field-input-icon" placeholder={translate(language, "storeName")} />
            </IconField>
            <IconField icon={Phone}>
              <input value={settings.phone} onChange={(event) => setSettings({ ...settings, phone: event.target.value })} className="field-input field-input-icon" placeholder={translate(language, "phone")} />
            </IconField>
            <IconField icon={MessageCircle}>
              <input value={settings.whatsapp || ""} onChange={(event) => setSettings({ ...settings, whatsapp: event.target.value })} className="field-input field-input-icon" placeholder="WhatsApp" />
            </IconField>
            <IconField icon={Mail}>
              <input type="email" value={settings.email || ""} onChange={(event) => setSettings({ ...settings, email: event.target.value })} className="field-input field-input-icon" placeholder={translate(language, "adminContactEmail")} />
            </IconField>
            <IconField icon={TicketPercent}>
              <input value={settings.currency} onChange={(event) => setSettings({ ...settings, currency: event.target.value })} className="field-input field-input-icon" placeholder={translate(language, "currency")} />
            </IconField>
          </div>
          <div className="mt-4">
            <label className="mb-2 block text-sm font-semibold text-slate-700">{translate(language, "adminSiteLogo")}</label>
            <ImageUploadField token={token} value={settings.logo || ""} onChange={(url) => setSettings({ ...settings, logo: url })} />
          </div>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <IconField icon={Building2}>
              <textarea value={settings.address || ""} onChange={(event) => setSettings({ ...settings, address: event.target.value })} rows={2} className="field-textarea field-input-icon" placeholder={translate(language, "adminStoreAddress")} />
            </IconField>
            <IconField icon={MapPin}>
              <input value={settings.mapUrl || ""} onChange={(event) => setSettings({ ...settings, mapUrl: event.target.value })} className="field-input field-input-icon" placeholder={translate(language, "adminMapEmbedUrl")} />
            </IconField>
          </div>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <IconField icon={Facebook}>
              <input
                value={settings.socialLinks?.facebook || ""}
                onChange={(event) => setSettings({ ...settings, socialLinks: { ...settings.socialLinks, facebook: event.target.value } })}
                className="field-input field-input-icon"
                placeholder="Facebook URL"
              />
            </IconField>
            <IconField icon={Instagram}>
              <input
                value={settings.socialLinks?.instagram || ""}
                onChange={(event) => setSettings({ ...settings, socialLinks: { ...settings.socialLinks, instagram: event.target.value } })}
                className="field-input field-input-icon"
                placeholder="Instagram URL"
              />
            </IconField>
            <IconField icon={TikTokIcon}>
              <input
                value={settings.socialLinks?.tiktok || ""}
                onChange={(event) => setSettings({ ...settings, socialLinks: { ...settings.socialLinks, tiktok: event.target.value } })}
                className="field-input field-input-icon"
                placeholder="TikTok URL"
              />
            </IconField>
            <IconField icon={Youtube}>
              <input
                value={settings.socialLinks?.youtube || ""}
                onChange={(event) => setSettings({ ...settings, socialLinks: { ...settings.socialLinks, youtube: event.target.value } })}
                className="field-input field-input-icon"
                placeholder="YouTube URL"
              />
            </IconField>
          </div>
          <div className="mt-4 flex flex-wrap gap-3">
            <button onClick={() => setSettings({ ...settings, aiEnabled: !settings.aiEnabled })} className="ghost-button">
              AI: {settings.aiEnabled ? translate(language, "enabled") : translate(language, "disabled")}
            </button>
            <button onClick={() => setSettings({ ...settings, maintenanceMode: !settings.maintenanceMode })} className="ghost-button">
              {translate(language, "maintenanceMode")}: {settings.maintenanceMode ? translate(language, "on") : translate(language, "off")}
            </button>
            <button onClick={() => setSettings({ ...settings, promoCodeEnabled: !settings.promoCodeEnabled })} className="ghost-button">
              {translate(language, "adminPromoCodeFieldToggle")}: {settings.promoCodeEnabled !== false ? translate(language, "on") : translate(language, "off")}
            </button>
            <button
              onClick={() => setSettings({ ...settings, directOrderMode: !settings.directOrderMode })}
              className={`ghost-button gap-2 ${settings.directOrderMode ? "border-teal-400 bg-teal-50 text-teal-800" : ""}`}
            >
              <span className={`inline-block h-2.5 w-2.5 rounded-full ${settings.directOrderMode ? "bg-teal-500" : "bg-slate-300"}`} />
              {language === "ar" ? "الطلب المباشر من صفحة المنتج" : "Direct order on product page"}:
              <strong>{settings.directOrderMode ? (language === "ar" ? "مفعّل" : "ON") : (language === "ar" ? "معطّل" : "OFF")}</strong>
            </button>
            <button
              onClick={() => setSettings({ ...settings, whatsappFloat: settings.whatsappFloat !== false ? false : true })}
              className={`ghost-button gap-2 ${settings.whatsappFloat !== false ? "border-green-400 bg-green-50 text-green-800" : ""}`}
            >
              <span className={`inline-block h-2.5 w-2.5 rounded-full ${settings.whatsappFloat !== false ? "bg-green-500" : "bg-slate-300"}`} />
              {language === "ar" ? "زر واتساب العائم" : "Floating WhatsApp button"}:
              <strong>{settings.whatsappFloat !== false ? (language === "ar" ? "مفعّل" : "ON") : (language === "ar" ? "معطّل" : "OFF")}</strong>
            </button>

            {/* OTP verification toggle */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
              <div className="text-sm font-bold text-slate-700">{language === "ar" ? "إعدادات التحقق (OTP)" : "OTP Verification Settings"}</div>
              <button onClick={() => setSettings({ ...settings, otpEnabled: settings.otpEnabled !== false ? false : true })}
                className={`ghost-button gap-2 ${settings.otpEnabled !== false ? "border-teal-400 bg-teal-50 text-teal-800" : "border-rose-300 bg-rose-50 text-rose-700"}`}>
                <span className={`inline-block h-2.5 w-2.5 rounded-full ${settings.otpEnabled !== false ? "bg-teal-500" : "bg-rose-400"}`} />
                {language === "ar" ? "التحقق قبل الطلب" : "OTP before order"}:
                <strong>{settings.otpEnabled !== false ? (language === "ar" ? "مفعّل" : "ON") : (language === "ar" ? "معطّل" : "OFF")}</strong>
              </button>
              {settings.otpEnabled !== false && (
                <>
                  <button onClick={() => setSettings({ ...settings, otpWhatsappEnabled: settings.otpWhatsappEnabled !== false ? false : true })}
                    className={`ghost-button gap-2 ${settings.otpWhatsappEnabled !== false ? "border-green-400 bg-green-50 text-green-800" : ""}`}>
                    <span className={`inline-block h-2.5 w-2.5 rounded-full ${settings.otpWhatsappEnabled !== false ? "bg-green-500" : "bg-slate-300"}`} />
                    {language === "ar" ? "قناة واتساب" : "WhatsApp channel"}:
                    <strong>{settings.otpWhatsappEnabled !== false ? "ON" : "OFF"}</strong>
                  </button>
                  <button onClick={() => setSettings({ ...settings, otpEmailEnabled: settings.otpEmailEnabled !== false ? false : true })}
                    className={`ghost-button gap-2 ${settings.otpEmailEnabled !== false ? "border-blue-400 bg-blue-50 text-blue-800" : ""}`}>
                    <span className={`inline-block h-2.5 w-2.5 rounded-full ${settings.otpEmailEnabled !== false ? "bg-blue-500" : "bg-slate-300"}`} />
                    {language === "ar" ? "قناة البريد الإلكتروني" : "Email channel"}:
                    <strong>{settings.otpEmailEnabled !== false ? "ON" : "OFF"}</strong>
                  </button>
                </>
              )}
            </div>
            <button
              onClick={() => void adminService.updateSettings(token, settings)
                .then(() => { void loadAll(); refreshSiteSettings(); pushToast(language === "ar" ? "تم الحفظ ✓" : "Saved ✓", "success"); })
                .catch((error: unknown) => pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error"))}
              className="primary-button"
            >
              {translate(language, "adminSave")}
            </button>
          </div>
        </Panel>

        {/* ── COUPON CAMPAIGN PANEL ── */}
        <Panel title={language === "ar" ? "🎟️ حملة الكوبون (Get-Coupon)" : "🎟️ Coupon Campaign"} description={language === "ar" ? `رابط الصفحة: visadz.store/get-coupon` : "Landing page: visadz.store/get-coupon"}>
          <div className="space-y-4">
            {/* Master toggle */}
            <button
              onClick={() => setSettings({ ...settings, couponCampaignEnabled: !settings.couponCampaignEnabled })}
              className={`ghost-button gap-2 ${settings.couponCampaignEnabled ? "border-amber-400 bg-amber-50 text-amber-800" : ""}`}
            >
              <span className={`inline-block h-2.5 w-2.5 rounded-full ${settings.couponCampaignEnabled ? "bg-amber-500" : "bg-slate-300"}`} />
              {language === "ar" ? "حملة الكوبون" : "Coupon Campaign"}:
              <strong>{settings.couponCampaignEnabled ? (language === "ar" ? "مفعّل" : "ON") : (language === "ar" ? "معطّل" : "OFF")}</strong>
            </button>

            {settings.couponCampaignEnabled && (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {/* Discount type + value */}
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-slate-600">{language === "ar" ? "نوع الخصم" : "Discount type"}</label>
                  <select value={settings.couponDiscountType ?? "PERCENTAGE"} onChange={(e) => setSettings({ ...settings, couponDiscountType: e.target.value as "PERCENTAGE" | "FIXED" })} className="field-select">
                    <option value="PERCENTAGE">% نسبة مئوية</option>
                    <option value="FIXED">دج مبلغ ثابت</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-slate-600">{language === "ar" ? "قيمة الخصم" : "Discount value"}</label>
                  <input type="number" min={1} value={settings.couponDiscountValue ?? 10} onChange={(e) => setSettings({ ...settings, couponDiscountValue: Number(e.target.value) })} className="field-input" placeholder="10" />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-slate-600">{language === "ar" ? "صلاحية الكوبون (أيام)" : "Expires (days)"}</label>
                  <input type="number" min={1} max={365} value={settings.couponExpiryDays ?? 7} onChange={(e) => setSettings({ ...settings, couponExpiryDays: Number(e.target.value) })} className="field-input" placeholder="7" />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-slate-600">{language === "ar" ? "الحد الأدنى للطلب (دج)" : "Min order (DA)"}</label>
                  <input type="number" min={0} value={settings.couponMinOrder ?? 0} onChange={(e) => setSettings({ ...settings, couponMinOrder: Number(e.target.value) })} className="field-input" placeholder="0 = بدون حد" />
                </div>
                <div className="space-y-2 md:col-span-2">
                  <label className="text-xs font-semibold text-slate-600">{language === "ar" ? "شرط المتابعة (اختياري) — اتركه فارغاً إذا لا تريد شرطاً" : "Follow condition text (optional)"}</label>
                  <input value={settings.couponConditionText ?? ""} onChange={(e) => setSettings({ ...settings, couponConditionText: e.target.value })} className="field-input" placeholder={language === "ar" ? "مثال: تابعنا على TikTok للحصول على الخصم" : "e.g. Follow us on TikTok to get the discount"} />
                </div>
                {/* Social links */}
                <div className="space-y-2 md:col-span-2 xl:col-span-3">
                  <label className="text-xs font-semibold text-slate-600">{language === "ar" ? "روابط التواصل الاجتماعي (للأزرار)" : "Social links (for buttons)"}</label>
                  <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                    {["tiktok", "facebook", "instagram", "youtube"].map((platform) => (
                      <div key={platform} className="flex items-center gap-2">
                        <span className="w-20 shrink-0 text-xs font-semibold capitalize text-slate-600">{platform}</span>
                        <input
                          value={(settings.couponSocialLinks as Record<string,string> ?? {})[platform] ?? ""}
                          onChange={(e) => setSettings({ ...settings, couponSocialLinks: { ...(settings.couponSocialLinks as Record<string,string> ?? {}), [platform]: e.target.value } })}
                          className="field-input flex-1 text-xs"
                          placeholder={`https://...`}
                          dir="ltr"
                        />
                      </div>
                    ))}
                  </div>
                </div>
                {/* Preview link */}
                <div className="md:col-span-2 xl:col-span-3">
                  <a href="https://visadz.store/get-coupon" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full border border-teal-300 bg-teal-50 px-4 py-2 text-sm font-semibold text-teal-700 hover:bg-teal-100">
                    🔗 visadz.store/get-coupon — {language === "ar" ? "معاينة الصفحة" : "Preview page"}
                  </a>
                </div>
              </div>
            )}

            <button
              onClick={() => void adminService.updateSettings(token, settings as Parameters<typeof adminService.updateSettings>[1])
                .then(() => { void loadAll(); refreshSiteSettings(); pushToast(language === "ar" ? "تم الحفظ ✓" : "Saved ✓", "success"); })
                .catch((error: unknown) => pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error"))}
              className="primary-button"
            >
              {translate(language, "adminSave")}
            </button>
          </div>
        </Panel>

        <Panel title={language === "ar" ? "عمولات الإحالة — الشرائح حسب السعر" : "Affiliate Commission Tiers (by price)"} description={language === "ar" ? "حدد مبلغ العمولة الثابت لكل نطاق سعر. آخر شريحة تطبق على كل الأسعار فوقها." : "Set a flat commission amount per price range. Leave max price empty for the top tier."}>
          {(tierDrafts ?? []).map((tier, i) => (
            <div key={i} className="mb-3 grid grid-cols-[1fr_1fr_auto] items-end gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-500">
                  {language === "ar" ? "السعر الأقصى (دج)" : "Max price (DZD)"}
                </label>
                <input
                  value={tier.maxPrice}
                  onChange={(e) => setTierDrafts((d) => d ? d.map((t, j) => j === i ? { ...t, maxPrice: e.target.value } : t) : d)}
                  className="field-input"
                  type="number"
                  min="0"
                  placeholder={language === "ar" ? "فارغ = بلا حد" : "empty = no limit"}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-500">
                  {language === "ar" ? "مبلغ العمولة (دج)" : "Commission amount (DZD)"}
                </label>
                <input
                  value={tier.amount}
                  onChange={(e) => setTierDrafts((d) => d ? d.map((t, j) => j === i ? { ...t, amount: e.target.value } : t) : d)}
                  className="field-input"
                  type="number"
                  min="0"
                />
              </div>
              {(tierDrafts?.length ?? 0) > 1 && (
                <button
                  type="button"
                  onClick={() => setTierDrafts((d) => d ? d.filter((_, j) => j !== i) : d)}
                  className="mb-0.5 flex h-10 w-10 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-500 hover:bg-rose-100 transition"
                >✕</button>
              )}
            </div>
          ))}
          <div className="flex flex-wrap items-center gap-3 mt-2">
            <button
              type="button"
              onClick={() => setTierDrafts((d) => [...(d ?? []), { maxPrice: "", amount: "0" }])}
              className="ghost-button"
            >
              + {language === "ar" ? "أضف شريحة" : "Add tier"}
            </button>
            <button
              type="button"
              onClick={() => {
                if (!tierDrafts) return;
                const commissionTiers = tierDrafts.map((t) => ({
                  maxPrice: t.maxPrice ? Number(t.maxPrice) : null,
                  amount: Number(t.amount || 0),
                }));
                void adminService
                  .updateSettings(token, { commissionTiers })
                  .then(loadAll)
                  .catch((error: unknown) => pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error"));
              }}
              className="primary-button"
            >
              {translate(language, "adminSave")}
            </button>
          </div>
          <div className="mt-3 rounded-xl bg-amber-50 border border-amber-100 px-4 py-3 text-xs text-amber-700" dir="rtl">
            <strong>كيف تعمل؟</strong> عند تسليم طلب يحتوي منتجاً مفعلاً للإحالة، تُحسب عمولة كل منتج حسب سعره: أقل من الحد الأقصى الأول → المبلغ الأول، وهكذا. الشريحة بلا حد أقصى تطبق على أغلى المنتجات.
          </div>
        </Panel>

        <Panel title={translate(language, "adminAffiliateLevelsTitle")} description={translate(language, "adminAffiliateLevelsDescription")}>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {affiliateLevelOrder.map((level) => {
              const LevelIcon = levelIcons[level];
              const draft = levelDrafts?.[level] || { commissionRate: "0", referralBonus: "0" };
              return (
                <div key={level} className="rounded-[1.4rem] border border-slate-100 p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-950">
                    <LevelIcon className="h-4 w-4 text-amber-500" />
                    {translate(language, `affiliateLevel${level}` as TranslationKey)}
                  </div>
                  <label className="mt-3 block text-xs font-semibold text-slate-500">{translate(language, "adminCommissionRate")}</label>
                  <input
                    value={draft.commissionRate}
                    onChange={(event) =>
                      setLevelDrafts((current) => ({
                        ...(current as Record<AffiliateLevel, { commissionRate: string; referralBonus: string }>),
                        [level]: { ...draft, commissionRate: event.target.value },
                      }))
                    }
                    className="field-input mt-1"
                    placeholder="%"
                  />
                  <label className="mt-3 block text-xs font-semibold text-slate-500">{translate(language, "adminReferralBonus")}</label>
                  <input
                    value={draft.referralBonus}
                    onChange={(event) =>
                      setLevelDrafts((current) => ({
                        ...(current as Record<AffiliateLevel, { commissionRate: string; referralBonus: string }>),
                        [level]: { ...draft, referralBonus: event.target.value },
                      }))
                    }
                    className="field-input mt-1"
                    placeholder={translate(language, "currency")}
                  />
                </div>
              );
            })}
          </div>
          <button
            onClick={() => {
              if (!levelDrafts) {
                return;
              }
              const affiliateLevels = Object.fromEntries(
                affiliateLevelOrder.map((level) => [
                  level,
                  {
                    commissionRate: Number(levelDrafts[level].commissionRate || 0),
                    referralBonus: Number(levelDrafts[level].referralBonus || 0),
                  },
                ]),
              ) as Record<AffiliateLevel, { commissionRate: number; referralBonus: number }>;
              void adminService
                .updateSettings(token, { affiliateLevels })
                .then(loadAll)
                .catch((error: unknown) => pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error"));
            }}
            className="primary-button mt-4"
          >
            {translate(language, "adminSave")}
          </button>
        </Panel>

        <Panel title="Homepage slider ads" description="Small responsive slides for phone and desktop. Add image, title, link, priority, and active state.">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <input value={bannerForm.titleAr} onChange={(event) => setBannerForm({ ...bannerForm, titleAr: event.target.value })} className="field-input" placeholder="Arabic title" />
            <input value={bannerForm.titleFr} onChange={(event) => setBannerForm({ ...bannerForm, titleFr: event.target.value })} className="field-input" placeholder="French title" />
            <input value={bannerForm.titleEn} onChange={(event) => setBannerForm({ ...bannerForm, titleEn: event.target.value })} className="field-input" placeholder="English title" />
            <ImageUploadField token={token} value={bannerForm.image} onChange={(url) => setBannerForm({ ...bannerForm, image: url })} />
            <input value={bannerForm.link} onChange={(event) => setBannerForm({ ...bannerForm, link: event.target.value })} className="field-input" placeholder="/products?category=phones" />
            <input value={bannerForm.priority} onChange={(event) => setBannerForm({ ...bannerForm, priority: event.target.value })} className="field-input" placeholder="Priority" />
          </div>
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              onClick={() =>
                void adminService
                  .createBanner(token, {
                    title: {
                      ar: bannerForm.titleAr,
                      fr: bannerForm.titleFr,
                      en: bannerForm.titleEn,
                    },
                    image: bannerForm.image,
                    link: bannerForm.link || undefined,
                    priority: Number(bannerForm.priority || 0),
                    isActive: bannerForm.isActive,
                  })
                  .then(async () => {
                    setBannerForm(defaultBannerForm);
                    await loadAll();
                  })
              }
              className="primary-button"
            >
              Add slide
            </button>
          </div>
        </Panel>

        <div className="grid gap-4">
          {banners.map((banner) => {
            const draft = bannerDrafts[banner._id];
            if (!draft) {
              return null;
            }

            return (
              <div key={banner._id} className="surface-card p-5">
                <div className="grid gap-5 xl:grid-cols-[220px_1fr]">
                  <img src={draft.image} alt="" className="h-36 w-full rounded-[1.4rem] object-cover" />
                  <div className="space-y-4">
                    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                      <input value={draft.titleAr} onChange={(event) => setBannerDrafts((current) => ({ ...current, [banner._id]: { ...draft, titleAr: event.target.value } }))} className="field-input" placeholder="Arabic title" />
                      <input value={draft.titleFr} onChange={(event) => setBannerDrafts((current) => ({ ...current, [banner._id]: { ...draft, titleFr: event.target.value } }))} className="field-input" placeholder="French title" />
                      <input value={draft.titleEn} onChange={(event) => setBannerDrafts((current) => ({ ...current, [banner._id]: { ...draft, titleEn: event.target.value } }))} className="field-input" placeholder="English title" />
                      <div className="md:col-span-2">
                        <ImageUploadField token={token} value={draft.image} onChange={(url) => setBannerDrafts((current) => ({ ...current, [banner._id]: { ...draft, image: url } }))} />
                      </div>
                      <input value={draft.link} onChange={(event) => setBannerDrafts((current) => ({ ...current, [banner._id]: { ...draft, link: event.target.value } }))} className="field-input" placeholder="Link" />
                      <input value={draft.priority} onChange={(event) => setBannerDrafts((current) => ({ ...current, [banner._id]: { ...draft, priority: event.target.value } }))} className="field-input" placeholder="Priority" />
                    </div>
                    <div className="flex flex-wrap gap-3">
                      <button
                        onClick={() =>
                          void adminService
                            .updateBanner(token, banner._id, {
                              title: { ar: draft.titleAr, fr: draft.titleFr, en: draft.titleEn },
                              image: draft.image,
                              link: draft.link || undefined,
                              priority: Number(draft.priority || 0),
                              isActive: draft.isActive,
                            })
                            .then(loadAll).catch((error: unknown) => pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error"))
                        }
                        className="primary-button"
                      >
                        {translate(language, "adminSave")}
                      </button>
                      <button
                        onClick={() =>
                          void adminService
                            .updateBanner(token, banner._id, { isActive: !draft.isActive })
                            .then(loadAll).catch((error: unknown) => pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error"))
                        }
                        className="ghost-button"
                      >
                        {draft.isActive ? "Deactivate" : "Activate"}
                      </button>
                      <button
                        onClick={() => void adminService.deleteBanner(token, banner._id).then(loadAll).catch((error: unknown) => pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error"))}
                        className="ghost-button text-rose-600"
                      >
                        {translate(language, "adminDelete")}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    ) : null;

  const renderAdmins = () => {
    const filteredSubAdmins = subAdmins.filter((a) => {
      const q = subAdminSearch.toLowerCase();
      return !q || a.name.toLowerCase().includes(q) || a.email.toLowerCase().includes(q);
    });
    return (
    <div className="space-y-6">
      <Panel title={translate(language, "adminAdminsTitle")} description={translate(language, "adminAdminsDescription")}>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <input value={subAdminForm.name} onChange={(event) => setSubAdminForm({ ...subAdminForm, name: event.target.value })} className="field-input" placeholder={translate(language, "adminSubAdminName")} />
          <input type="email" value={subAdminForm.email} onChange={(event) => setSubAdminForm({ ...subAdminForm, email: event.target.value })} className="field-input" placeholder={translate(language, "adminSubAdminEmail")} />
          <input type="password" value={subAdminForm.password} onChange={(event) => setSubAdminForm({ ...subAdminForm, password: event.target.value })} className="field-input" placeholder={translate(language, "adminSubAdminPassword")} />
        </div>
        <div className="mt-4">
          <label className="mb-2 block text-sm font-semibold text-slate-700">{translate(language, "adminSubAdminPermissions")}</label>
          <div className="flex flex-wrap gap-3">
            {ADMIN_PERMISSIONS.map((permission) => (
              <label key={permission} className="flex items-center gap-2 rounded-full border border-slate-200 px-3 py-1.5 text-sm">
                <input
                  type="checkbox"
                  checked={subAdminForm.permissions.includes(permission)}
                  onChange={(event) =>
                    setSubAdminForm((current) => ({
                      ...current,
                      permissions: event.target.checked
                        ? [...current.permissions, permission]
                        : current.permissions.filter((item) => item !== permission),
                    }))
                  }
                />
                {translate(language, permissionLinkMap[permission].labelKey)}
              </label>
            ))}
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          <button
            onClick={() =>
              void adminService
                .createAdmin(token, subAdminForm)
                .then(async () => {
                  setSubAdminForm(defaultSubAdminForm);
                  await loadAll();
                })
                .catch((error: unknown) => pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error"))
            }
            className="primary-button"
          >
            {translate(language, "adminCreateSubAdmin")}
          </button>
        </div>
      </Panel>

      {subAdmins.length ? (
        <>
        <div className="flex flex-wrap items-center gap-3">
          <input
            value={subAdminSearch}
            onChange={(event) => setSubAdminSearch(event.target.value)}
            className="field-input max-w-xs"
            placeholder="بحث بالاسم أو البريد..."
          />
          <span className="text-sm text-slate-500">{filteredSubAdmins.length} مشرف</span>
        </div>
        <div className="grid gap-4">
          {filteredSubAdmins.map((subAdmin) => {
            const draft = subAdminDrafts[subAdmin._id] || { permissions: subAdmin.permissions, password: "" };
            return (
              <div key={subAdmin._id} className="surface-card p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-lg font-semibold text-slate-950">{subAdmin.name}</div>
                    <div className="text-sm text-slate-500">{subAdmin.email}</div>
                  </div>
                  <StatusBadge label={subAdmin.isActive ? "ACTIVE" : "INACTIVE"} language={language} />
                </div>
                <div className="mt-4">
                  <label className="mb-2 block text-sm font-semibold text-slate-700">{translate(language, "adminSubAdminPermissions")}</label>
                  <div className="flex flex-wrap gap-3">
                    {ADMIN_PERMISSIONS.map((permission) => (
                      <label key={permission} className="flex items-center gap-2 rounded-full border border-slate-200 px-3 py-1.5 text-sm">
                        <input
                          type="checkbox"
                          checked={draft.permissions.includes(permission)}
                          onChange={(event) =>
                            setSubAdminDrafts((current) => ({
                              ...current,
                              [subAdmin._id]: {
                                ...draft,
                                permissions: event.target.checked
                                  ? [...draft.permissions, permission]
                                  : draft.permissions.filter((item) => item !== permission),
                              },
                            }))
                          }
                        />
                        {translate(language, permissionLinkMap[permission].labelKey)}
                      </label>
                    ))}
                  </div>
                </div>
                <div className="mt-4 max-w-sm">
                  <input
                    type="password"
                    value={draft.password}
                    onChange={(event) => setSubAdminDrafts((current) => ({ ...current, [subAdmin._id]: { ...draft, password: event.target.value } }))}
                    className="field-input"
                    placeholder={translate(language, "adminNewPasswordOptional")}
                  />
                </div>
                <div className="mt-4 flex flex-wrap gap-3">
                  <button
                    onClick={() =>
                      void adminService
                        .updateAdmin(token, subAdmin._id, {
                          permissions: draft.permissions,
                          ...(draft.password ? { password: draft.password } : {}),
                        })
                        .then(loadAll)
                        .catch((error: unknown) => pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error"))
                    }
                    className="primary-button"
                  >
                    {translate(language, "adminSave")}
                  </button>
                  <button
                    onClick={() =>
                      void adminService
                        .updateAdmin(token, subAdmin._id, { isActive: !subAdmin.isActive })
                        .then(loadAll)
                        .catch((error: unknown) => pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error"))
                    }
                    className="ghost-button"
                  >
                    {subAdmin.isActive ? translate(language, "adminDeactivate") : translate(language, "adminActivate")}
                  </button>
                  <button
                    onClick={() => {
                      if (window.confirm(translate(language, "adminConfirmDeleteSubAdmin"))) {
                        void adminService
                          .deleteAdmin(token, subAdmin._id)
                          .then(loadAll)
                          .catch((error: unknown) => pushToast(error instanceof ApiError ? error.message : translate(language, "adminActionError"), "error"));
                      }
                    }}
                    className="ghost-button text-rose-600"
                  >
                    {translate(language, "adminDelete")}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        </>
      ) : (
        <EmptyState title={translate(language, "adminAdminsTitle")} description={translate(language, "adminNoSubAdmins")} />
      )}
    </div>
    );
  };

  const renderBlacklist = () => (
    <div className="space-y-6">
      <Panel title={language === "ar" ? "قائمة الأرقام المحظورة" : "Phone Blacklist"} description={language === "ar" ? "الأرقام المحظورة لا تستطيع إتمام أي طلب" : "Blacklisted phones cannot place orders"}>
        {/* Add form */}
        <div className="flex flex-wrap gap-3">
          <input value={blacklistPhone} onChange={(e) => setBlacklistPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
            className="field-input min-w-[160px] flex-1 py-2 text-sm" placeholder="05XXXXXXXX" dir="ltr" />
          <input value={blacklistReason} onChange={(e) => setBlacklistReason(e.target.value)}
            className="field-input flex-1 py-2 text-sm" placeholder={language === "ar" ? "سبب الحظر" : "Reason"} />
          <button type="button"
            disabled={blacklistLoading || !/^(05|06|07)\d{8}$/.test(blacklistPhone)}
            onClick={() => {
              setBlacklistLoading(true);
              adminService.addToBlacklist(token, blacklistPhone, blacklistReason)
                .then(() => { setBlacklistPhone(""); setBlacklistReason(""); return adminService.getBlacklist(token); })
                .then(setBlacklist)
                .catch((e: unknown) => pushToast(e instanceof ApiError ? e.message : translate(language, "adminActionError"), "error"))
                .finally(() => setBlacklistLoading(false));
            }}
            className="primary-button gap-2 py-2 text-sm">
            🚫 {language === "ar" ? "إضافة للحظر" : "Add to blacklist"}
          </button>
          <button type="button" onClick={() => adminService.getBlacklist(token).then(setBlacklist).catch(() => undefined)}
            className="ghost-button py-2 text-sm">
            {language === "ar" ? "تحديث" : "Refresh"}
          </button>
        </div>

        {/* List */}
        <div className="table-wrap mt-4">
          <table className="table-base">
            <thead><tr><th className="ps-4">{language === "ar" ? "الرقم" : "Phone"}</th><th>{language === "ar" ? "السبب" : "Reason"}</th><th>{language === "ar" ? "التاريخ" : "Date"}</th><th /></tr></thead>
            <tbody>
              {blacklist.length === 0 && (
                <tr><td colSpan={4} className="py-8 text-center text-sm text-slate-400">{language === "ar" ? "لا توجد أرقام محظورة" : "No blocked numbers"}</td></tr>
              )}
              {blacklist.map((b) => (
                <tr key={b._id}>
                  <td className="ps-4 font-mono font-bold text-slate-900" dir="ltr">{b.phone}</td>
                  <td className="text-sm text-slate-500">{b.reason || "—"}</td>
                  <td className="text-xs text-slate-400">{new Date(b.createdAt).toLocaleDateString("ar-DZ")}</td>
                  <td>
                    <button type="button"
                      onClick={() => adminService.removeFromBlacklist(token, b.phone)
                        .then(() => adminService.getBlacklist(token))
                        .then(setBlacklist)
                        .catch(() => undefined)}
                      className="rounded-full px-3 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50">
                      {language === "ar" ? "رفع الحظر" : "Unblock"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );

  const renderCustomers = () => {
    const filteredCustomers = customers.filter((c) => {
      const q = customerSearch.toLowerCase();
      return !q || c.phone.includes(q) || c.fullName.toLowerCase().includes(q);
    });
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center gap-3">
          <input
            value={customerSearch}
            onChange={(e) => setCustomerSearch(e.target.value)}
            placeholder="بحث بالاسم أو رقم الهاتف..."
            className="field-input min-w-[220px] flex-1 py-2 text-sm"
          />
          <span className="text-sm text-slate-400">{filteredCustomers.length} عميل</span>
        </div>
        <div className="table-wrap">
          {filteredCustomers.length === 0 ? (
            <div className="py-16 text-center text-sm text-slate-400">لا يوجد عملاء</div>
          ) : (
            <table className="table-base">
              <thead>
                <tr>
                  <th>الهاتف</th>
                  <th>الاسم</th>
                  <th>عدد الطلبات</th>
                  <th>المجموع</th>
                  <th>آخر طلب</th>
                  <th>الحالات</th>
                </tr>
              </thead>
              <tbody>
                {filteredCustomers.map((c) => (
                  <tr key={c.phone}>
                    <td className="font-mono text-sm">{c.phone}</td>
                    <td>{c.fullName}</td>
                    <td>{c.orderCount}</td>
                    <td>{formatCurrency(c.totalSpent)}</td>
                    <td>{formatDate(c.lastOrderDate)}</td>
                    <td>
                      <div className="flex flex-wrap gap-1">
                        {c.statuses.map((s) => (
                          <span key={s} className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{s}</span>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    );
  };

  const renderFinance = () => {
    const isAr = language === "ar";
    const expenseCategoryLabel: Record<ExpenseCategory, string> = {
      ADVERTISING: isAr ? "إعلانات" : "Advertising",
      SHIPPING: isAr ? "شحن" : "Shipping",
      RENT: isAr ? "إيجار" : "Rent",
      SALARY: isAr ? "رواتب" : "Salary",
      REPAIRS: isAr ? "صيانة" : "Repairs",
      OTHER: isAr ? "أخرى" : "Other",
    };

    // Forms state (local inside render, using refs pattern via state at component level would be cleaner but this avoids more state)
    const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);
    const totalDebtsOwed = debts.filter((d) => d.type === "BORROWED" && !d.isPaid).reduce((s, d) => s + (d.remainingAmount ?? d.amount), 0);
    const totalDebtsReceivable = debts.filter((d) => d.type === "LENT" && !d.isPaid).reduce((s, d) => s + (d.remainingAmount ?? d.amount), 0);
    const totalStockCost = stockPurchases.reduce((s, p) => s + p.totalCost, 0);
    const totalStoreSalesTotal = storeSales.reduce((s, sl) => s + sl.total, 0);

    const totalStockFromRevenue = stockPurchases.filter((sp) => sp.fundedByRevenue).reduce((s, sp) => s + sp.totalCost, 0);
    const totalNewCapital = totalStockCost - totalStockFromRevenue;

    const financeSubTabs: { key: typeof financeSubTab; label: string }[] = [
      { key: "expenses", label: isAr ? "المصاريف" : "Expenses" },
      { key: "debts", label: isAr ? "الديون" : "Debts" },
      { key: "stock-purchases", label: isAr ? "مشتريات المخزن" : "Stock Purchases" },
      { key: "store-sales", label: isAr ? "مبيعات المحل" : "Store Sales" },
    ];

    return (
      <div className="space-y-6">
        {/* Summary row */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: isAr ? "إجمالي المصاريف" : "Total Expenses", value: totalExpenses, color: "text-rose-600", bg: "bg-rose-50", border: "border-rose-200", sub: undefined as string | undefined },
            { label: isAr ? "ديون عليّ (غير مسددة)" : "Debts Owed", value: totalDebtsOwed, color: "text-amber-700", bg: "bg-amber-50", border: "border-amber-200", sub: undefined },
            { label: isAr ? "ديون لي (غير مستردة)" : "Debts Receivable", value: totalDebtsReceivable, color: "text-emerald-700", bg: "bg-emerald-50", border: "border-emerald-200", sub: undefined },
            { label: isAr ? "مشتريات المخزن" : "Stock Purchased", value: totalStockCost, color: "text-violet-700", bg: "bg-violet-50", border: "border-violet-200", sub: totalStockFromRevenue > 0 ? (isAr ? `منها ${formatCurrency(totalStockFromRevenue, language)} من العوائد` : `${formatCurrency(totalStockFromRevenue, language)} from revenue`) : undefined },
            { label: isAr ? "رأس مال جديد فعلي" : "New Capital Injected", value: totalNewCapital, color: "text-indigo-700", bg: "bg-indigo-50", border: "border-indigo-200", sub: undefined },
            { label: isAr ? "مبيعات المحل" : "Store Sales Revenue", value: totalStoreSalesTotal, color: "text-teal-700", bg: "bg-teal-50", border: "border-teal-200", sub: undefined },
          ].map((stat) => (
            <div key={stat.label} className={`rounded-2xl border ${stat.border} ${stat.bg} px-4 py-3`}>
              <div className="text-xs text-slate-500 mb-1">{stat.label}</div>
              <div className={`text-lg font-black ${stat.color}`}>{stat.value > 0 ? formatCurrency(stat.value, language) : "—"}</div>
              {stat.sub && <div className="text-[10px] text-slate-400 mt-0.5">{stat.sub}</div>}
            </div>
          ))}
        </div>

        {/* Sub-tabs */}
        <div className="flex flex-wrap gap-2">
          {financeSubTabs.map((st) => (
            <button
              key={st.key}
              onClick={() => setFinanceSubTab(st.key)}
              className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${financeSubTab === st.key ? "bg-violet-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}
            >
              {st.label}
            </button>
          ))}
        </div>

        {/* ── EXPENSES ── */}
        {financeSubTab === "expenses" && (
          <div className="space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                const payload = {
                  category: fd.get("category") as ExpenseCategory,
                  description: fd.get("description") as string,
                  amount: Number(fd.get("amount")),
                  date: fd.get("date") as string || undefined,
                  notes: fd.get("notes") as string || undefined,
                };
                void adminService.createExpense(token, payload)
                  .then((doc) => { setExpenses((prev) => [doc, ...prev]); (e.target as HTMLFormElement).reset(); pushToast(isAr ? "تمت الإضافة ✓" : "Added ✓", "success"); })
                  .catch(() => pushToast(isAr ? "خطأ" : "Error", "error"));
              }}
              className="admin-panel grid gap-3 md:grid-cols-4"
            >
              <select name="category" required className="field-select">
                {(Object.keys(expenseCategoryLabel) as ExpenseCategory[]).map((c) => (
                  <option key={c} value={c}>{expenseCategoryLabel[c]}</option>
                ))}
              </select>
              <input name="description" required placeholder={isAr ? "الوصف" : "Description"} className="field-input" />
              <input name="amount" type="number" min="0" step="1" required placeholder={isAr ? "المبلغ (دج)" : "Amount (DZD)"} className="field-input" />
              <input name="date" type="date" className="field-input" defaultValue={new Date().toISOString().split("T")[0]} />
              <input name="notes" placeholder={isAr ? "ملاحظات (اختياري)" : "Notes (optional)"} className="field-input md:col-span-3" />
              <button type="submit" className="primary-button">{isAr ? "إضافة مصروف" : "Add Expense"}</button>
            </form>
            {/* Monthly expense mini-chart (last 6 months) */}
            {expenses.length > 0 && (() => {
              const monthlyTotals: { label: string; key: string; total: number; byCategory: Record<string, number> }[] = [];
              for (let i = 5; i >= 0; i--) {
                const d = new Date(); d.setDate(1); d.setHours(0,0,0,0); d.setMonth(d.getMonth() - i);
                const end = new Date(d); end.setMonth(end.getMonth() + 1);
                const key = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`;
                const label = d.toLocaleDateString(isAr ? "ar-DZ" : "fr-DZ", { month: "short", year: "2-digit" });
                const slice = expenses.filter((e) => { const ed = new Date(e.date); return ed >= d && ed < end; });
                const byCategory: Record<string, number> = {};
                slice.forEach((e) => { byCategory[e.category] = (byCategory[e.category] ?? 0) + e.amount; });
                monthlyTotals.push({ label, key, total: slice.reduce((s, e) => s + e.amount, 0), byCategory });
              }
              const maxMonthly = Math.max(...monthlyTotals.map((m) => m.total), 1);
              const catColors: Record<string, string> = { ADVERTISING:"bg-violet-400", SHIPPING:"bg-sky-400", RENT:"bg-amber-400", SALARY:"bg-blue-400", REPAIRS:"bg-orange-400", OTHER:"bg-slate-400" };
              return (
                <div className="rounded-2xl border border-rose-100 bg-rose-50/40 p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-sm font-black text-slate-700">{isAr ? "المصاريف الشهرية — آخر 6 أشهر" : "Monthly expenses — last 6 months"}</span>
                    <span className="text-xs font-bold text-rose-600">{isAr ? `الإجمالي: ${formatCurrency(totalExpenses, language)}` : `Total: ${formatCurrency(totalExpenses, language)}`}</span>
                  </div>
                  <div className="flex items-end gap-2">
                    {monthlyTotals.map((m) => {
                      const h = m.total > 0 ? Math.max(8, Math.round((m.total / maxMonthly) * 80)) : 4;
                      const isCurrentMonth = m.key === `${new Date().getFullYear()}-${String(new Date().getMonth()+1).padStart(2,"0")}`;
                      return (
                        <div key={m.key} className="flex flex-1 flex-col items-center gap-1">
                          <div className="text-[9px] font-black text-rose-700">{m.total > 0 ? formatCurrency(m.total, language).replace("دج","").trim() : ""}</div>
                          <div className={`w-full rounded-t-lg transition-all ${m.total > 0 ? "bg-rose-400" : "bg-slate-200"} ${isCurrentMonth ? "ring-2 ring-rose-600" : ""}`} style={{ height: `${h}px` }} title={m.total > 0 ? formatCurrency(m.total, language) : "0"} />
                          <div className={`text-[9px] font-bold ${isCurrentMonth ? "text-rose-700" : "text-slate-400"}`}>{m.label}</div>
                        </div>
                      );
                    })}
                  </div>
                  {/* Category breakdown for current month */}
                  {(() => {
                    const cur = monthlyTotals[monthlyTotals.length - 1];
                    if (!cur || cur.total === 0) return null;
                    return (
                      <div className="mt-3 border-t border-rose-100 pt-3">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">{isAr ? "هذا الشهر حسب الفئة" : "This month by category"}</div>
                        <div className="space-y-1.5">
                          {(Object.entries(cur.byCategory) as [string, number][]).sort((a, b) => b[1] - a[1]).map(([cat, amt]) => (
                            <div key={cat} className="flex items-center gap-2">
                              <div className={`h-2 w-2 rounded-full shrink-0 ${catColors[cat] ?? "bg-slate-400"}`} />
                              <span className="text-[11px] text-slate-600 flex-1">{expenseCategoryLabel[cat as keyof typeof expenseCategoryLabel]}</span>
                              <span className="text-[11px] font-bold text-rose-700">{formatCurrency(amt, language)}</span>
                              <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-200">
                                <div className={`h-full rounded-full ${catColors[cat] ?? "bg-slate-400"}`} style={{ width: `${cur.total > 0 ? Math.round((amt / cur.total) * 100) : 0}%` }} />
                              </div>
                              <span className="text-[10px] text-slate-400 w-6 text-end">{cur.total > 0 ? Math.round((amt / cur.total) * 100) : 0}%</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              );
            })()}

            {/* Grouped-by-month expense list */}
            {expenses.length === 0 ? (
              <div className="rounded-2xl border border-slate-100 px-4 py-8 text-center text-slate-400">{isAr ? "لا توجد مصاريف مسجلة" : "No expenses recorded"}</div>
            ) : (() => {
              // Group by month key
              const grouped = new Map<string, { label: string; total: number; items: typeof expenses }>();
              [...expenses].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).forEach((e) => {
                const d = new Date(e.date);
                const key = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`;
                const label = d.toLocaleDateString(isAr ? "ar-DZ" : "fr-DZ", { month: "long", year: "numeric" });
                const g = grouped.get(key) ?? { label, total: 0, items: [] };
                g.total += e.amount;
                g.items.push(e);
                grouped.set(key, g);
              });
              return (
                <div className="space-y-3">
                  {[...grouped.entries()].map(([key, g]) => (
                    <div key={key} className="overflow-hidden rounded-2xl border border-slate-100">
                      <div className="flex items-center justify-between bg-slate-50 px-4 py-2.5">
                        <span className="text-sm font-black text-slate-700">{g.label}</span>
                        <span className="text-sm font-black text-rose-600">{formatCurrency(g.total, language)}</span>
                      </div>
                      <table className="min-w-full text-sm">
                        <tbody className="divide-y divide-slate-50">
                          {g.items.map((exp) => (
                            <tr key={exp._id} className="hover:bg-slate-50">
                              <td className="px-4 py-2.5"><span className="rounded-full bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-700">{expenseCategoryLabel[exp.category]}</span></td>
                              <td className="px-4 py-2.5 font-medium text-slate-700">{exp.description}</td>
                              <td className="px-4 py-2.5 font-bold text-rose-600 whitespace-nowrap">{formatCurrency(exp.amount, language)}</td>
                              <td className="px-4 py-2.5 text-slate-400 text-xs whitespace-nowrap">{new Date(exp.date).toLocaleDateString(isAr ? "ar-DZ" : "fr-DZ", { day: "numeric", month: "short" })}</td>
                              <td className="px-4 py-2.5">
                                <button onClick={() => void adminService.deleteExpense(token, exp._id).then(() => setExpenses((prev) => prev.filter((e) => e._id !== exp._id))).catch(() => undefined)} className="text-xs text-rose-400 hover:text-rose-700">✕</button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>
        )}

        {/* ── DEBTS ── */}
        {financeSubTab === "debts" && (
          <div className="space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                const amount = Number(fd.get("amount"));
                const payload = {
                  type: fd.get("type") as "BORROWED" | "LENT",
                  personName: fd.get("personName") as string,
                  description: fd.get("description") as string,
                  amount,
                  remainingAmount: amount,
                  isPaid: false,
                  dueDate: fd.get("dueDate") as string || undefined,
                  notes: fd.get("notes") as string || undefined,
                };
                void adminService.createDebt(token, payload)
                  .then((doc) => { setDebts((prev) => [doc, ...prev]); (e.target as HTMLFormElement).reset(); pushToast(isAr ? "تمت الإضافة ✓" : "Added ✓", "success"); })
                  .catch(() => pushToast(isAr ? "خطأ" : "Error", "error"));
              }}
              className="admin-panel grid gap-3 md:grid-cols-4"
            >
              <select name="type" required className="field-select">
                <option value="BORROWED">{isAr ? "اقترضت (عليّ)" : "Borrowed (I owe)"}</option>
                <option value="LENT">{isAr ? "أقرضت (لي)" : "Lent (owed to me)"}</option>
              </select>
              <input name="personName" required placeholder={isAr ? "اسم الشخص" : "Person name"} className="field-input" />
              <input name="description" required placeholder={isAr ? "الوصف" : "Description"} className="field-input" />
              <input name="amount" type="number" min="0" step="1" required placeholder={isAr ? "المبلغ (دج)" : "Amount (DZD)"} className="field-input" />
              <input name="dueDate" type="date" placeholder={isAr ? "تاريخ الاستحقاق (اختياري)" : "Due date (optional)"} className="field-input" />
              <input name="notes" placeholder={isAr ? "ملاحظات" : "Notes"} className="field-input md:col-span-2" />
              <button type="submit" className="primary-button">{isAr ? "إضافة دين" : "Add Debt"}</button>
            </form>
            <div className="overflow-x-auto rounded-2xl border border-slate-100">
              <table className="min-w-full text-sm">
                <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-4 py-3 text-start">{isAr ? "النوع" : "Type"}</th>
                    <th className="px-4 py-3 text-start">{isAr ? "الشخص" : "Person"}</th>
                    <th className="px-4 py-3 text-start">{isAr ? "الوصف" : "Description"}</th>
                    <th className="px-4 py-3 text-start">{isAr ? "المبلغ" : "Amount"}</th>
                    <th className="px-4 py-3 text-start">{isAr ? "المتبقي" : "Remaining"}</th>
                    <th className="px-4 py-3 text-start">{isAr ? "الحالة" : "Status"}</th>
                    <th className="px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {debts.length === 0 && (
                    <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-400">{isAr ? "لا توجد ديون مسجلة" : "No debts recorded"}</td></tr>
                  )}
                  {debts.map((debt) => (
                    <Fragment key={debt._id}>
                    <tr className={`hover:bg-slate-50 ${debt.isPaid ? "opacity-60" : ""}`}>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${debt.type === "BORROWED" ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"}`}>
                          {debt.type === "BORROWED" ? (isAr ? "عليّ" : "I owe") : (isAr ? "لي" : "Owed to me")}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-semibold">{debt.personName}</td>
                      <td className="px-4 py-3 text-slate-600">{debt.description}</td>
                      <td className="px-4 py-3 font-bold">{formatCurrency(debt.amount, language)}</td>
                      <td className="px-4 py-3 font-bold text-amber-700">{formatCurrency(debt.remainingAmount ?? debt.amount, language)}</td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => void adminService.updateDebt(token, debt._id, { isPaid: !debt.isPaid }).then((d) => setDebts((prev) => prev.map((x) => x._id === d._id ? d : x))).catch(() => undefined)}
                          className={`rounded-full px-2 py-0.5 text-xs font-bold ${debt.isPaid ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500 hover:bg-emerald-50 hover:text-emerald-700"}`}
                        >
                          {debt.isPaid ? (isAr ? "✓ مسدد" : "✓ Paid") : (isAr ? "تحديد مسدد" : "Mark paid")}
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          {!debt.isPaid && (
                            <button
                              onClick={() => { setDebtPaymentOpen(debtPaymentOpen === debt._id ? null : debt._id); setDebtPaymentAmount(""); setDebtPaymentNotes(""); }}
                              className="text-xs text-violet-600 hover:text-violet-800 font-semibold"
                            >
                              {isAr ? "دفع" : "Pay"}
                            </button>
                          )}
                          <button onClick={() => void adminService.deleteDebt(token, debt._id).then(() => setDebts((prev) => prev.filter((x) => x._id !== debt._id))).catch(() => undefined)} className="text-xs text-rose-500 hover:text-rose-700">
                            {isAr ? "حذف" : "Delete"}
                          </button>
                        </div>
                      </td>
                    </tr>
                    {/* Installment payment panel */}
                    {debtPaymentOpen === debt._id && (
                      <tr>
                        <td colSpan={7} className="bg-violet-50 px-4 py-3">
                          <div className="flex flex-wrap items-end gap-2">
                            <div className="flex flex-col gap-1">
                              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{isAr ? "المبلغ (دج)" : "Amount (DZD)"}</label>
                              <input type="number" min="1" step="1" value={debtPaymentAmount} onChange={(e) => setDebtPaymentAmount(e.target.value)} className="field-input w-32" placeholder="0" />
                            </div>
                            <div className="flex flex-col gap-1">
                              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{isAr ? "التاريخ" : "Date"}</label>
                              <input type="date" value={debtPaymentDate} onChange={(e) => setDebtPaymentDate(e.target.value)} className="field-input" />
                            </div>
                            <div className="flex flex-col gap-1 flex-1">
                              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{isAr ? "ملاحظة" : "Note"}</label>
                              <input value={debtPaymentNotes} onChange={(e) => setDebtPaymentNotes(e.target.value)} placeholder={isAr ? "اختياري" : "Optional"} className="field-input" />
                            </div>
                            <button
                              type="button"
                              disabled={!debtPaymentAmount || Number(debtPaymentAmount) <= 0}
                              onClick={() => void adminService.addDebtPayment(token, debt._id, { amount: Number(debtPaymentAmount), date: debtPaymentDate || undefined, notes: debtPaymentNotes || undefined })
                                .then((d) => { setDebts((prev) => prev.map((x) => x._id === d._id ? d : x)); setDebtPaymentOpen(null); pushToast(isAr ? "تم تسجيل الدفعة ✓" : "Payment recorded ✓", "success"); })
                                .catch(() => pushToast(isAr ? "خطأ" : "Error", "error"))}
                              className="primary-button disabled:opacity-40"
                            >
                              {isAr ? "تسجيل دفعة" : "Record"}
                            </button>
                          </div>
                          {/* Payment history */}
                          {(debt.installments ?? []).length > 0 && (
                            <div className="mt-3 space-y-1">
                              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{isAr ? "سجل المدفوعات" : "Payment history"}</div>
                              {(debt.installments as DebtInstallment[]).map((inst) => (
                                <div key={inst._id} className="flex items-center gap-3 text-xs text-slate-600">
                                  <span className="font-bold text-emerald-700">{formatCurrency(inst.amount, language)}</span>
                                  <span>{new Date(inst.date).toLocaleDateString("ar-DZ")}</span>
                                  {inst.notes && <span className="text-slate-400">{inst.notes}</span>}
                                </div>
                              ))}
                            </div>
                          )}
                        </td>
                      </tr>
                    )}
                    {/* Show payment history inline when collapsed too (if any) */}
                    {debtPaymentOpen !== debt._id && (debt.installments ?? []).length > 0 && (
                      <tr className="bg-slate-50/50">
                        <td colSpan={7} className="px-4 py-1.5">
                          <div className="flex flex-wrap gap-3 text-xs text-slate-400">
                            <span className="font-semibold">{isAr ? "مدفوعات:" : "Paid:"}</span>
                            {(debt.installments as DebtInstallment[]).map((inst) => (
                              <span key={inst._id}>{formatCurrency(inst.amount, language)} — {new Date(inst.date).toLocaleDateString("ar-DZ")}</span>
                            ))}
                          </div>
                        </td>
                      </tr>
                    )}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ── STOCK PURCHASES ── */}
        {financeSubTab === "stock-purchases" && (
          <div className="space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                const qty = Number(fd.get("quantity"));
                const unit = Number(fd.get("unitCost"));
                const payload = {
                  description: fd.get("description") as string,
                  supplier: fd.get("supplier") as string || undefined,
                  quantity: qty,
                  unitCost: unit,
                  totalCost: qty * unit,
                  date: fd.get("date") as string || undefined,
                  notes: fd.get("notes") as string || undefined,
                  fundedByRevenue: fd.get("fundedByRevenue") === "on",
                };
                void adminService.createStockPurchase(token, payload)
                  .then((doc) => { setStockPurchases((prev) => [doc, ...prev]); (e.target as HTMLFormElement).reset(); pushToast(isAr ? "تمت الإضافة ✓" : "Added ✓", "success"); })
                  .catch(() => pushToast(isAr ? "خطأ" : "Error", "error"));
              }}
              className="admin-panel grid gap-3 md:grid-cols-4"
            >
              <input name="description" required placeholder={isAr ? "الوصف (مثال: 10 لابتوب HP)" : "Description (e.g. 10 HP laptops)"} className="field-input md:col-span-2" />
              <input name="supplier" placeholder={isAr ? "المورد (اختياري)" : "Supplier (optional)"} className="field-input" />
              <input name="date" type="date" className="field-input" defaultValue={new Date().toISOString().split("T")[0]} />
              <input name="quantity" type="number" min="1" required placeholder={isAr ? "الكمية" : "Quantity"} className="field-input" />
              <input name="unitCost" type="number" min="0" step="1" required placeholder={isAr ? "سعر الوحدة (دج)" : "Unit cost (DZD)"} className="field-input" />
              <input name="notes" placeholder={isAr ? "ملاحظات" : "Notes"} className="field-input" />
              <label className="flex items-center gap-2 text-sm text-slate-600 md:col-span-2">
                <input type="checkbox" name="fundedByRevenue" className="h-4 w-4 rounded border-slate-300" />
                <span>{isAr ? "اشتريت بالعوائد (لا يُحسب كرأس مال جديد)" : "Funded from revenue (not new capital)"}</span>
              </label>
              <button type="submit" className="primary-button">{isAr ? "إضافة مشترى" : "Add Purchase"}</button>
            </form>
            <div className="overflow-x-auto rounded-2xl border border-slate-100">
              <table className="min-w-full text-sm">
                <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-4 py-3 text-start">{isAr ? "الوصف" : "Description"}</th>
                    <th className="px-4 py-3 text-start">{isAr ? "المورد" : "Supplier"}</th>
                    <th className="px-4 py-3 text-start">{isAr ? "الكمية" : "Qty"}</th>
                    <th className="px-4 py-3 text-start">{isAr ? "سعر الوحدة" : "Unit Cost"}</th>
                    <th className="px-4 py-3 text-start">{isAr ? "الإجمالي" : "Total"}</th>
                    <th className="px-4 py-3 text-start">{isAr ? "التاريخ" : "Date"}</th>
                    <th className="px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {stockPurchases.length === 0 && (
                    <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-400">{isAr ? "لا توجد مشتريات مسجلة" : "No purchases recorded"}</td></tr>
                  )}
                  {stockPurchases.map((sp) => (
                    <tr key={sp._id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium">
                        <div>{sp.description}</div>
                        {sp.fundedByRevenue && <span className="inline-block mt-0.5 rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-bold text-teal-700">{isAr ? "من العوائد" : "From revenue"}</span>}
                      </td>
                      <td className="px-4 py-3 text-slate-500">{sp.supplier || "—"}</td>
                      <td className="px-4 py-3 font-bold text-slate-700">{sp.quantity}</td>
                      <td className="px-4 py-3">{formatCurrency(sp.unitCost, language)}</td>
                      <td className="px-4 py-3 font-black text-violet-700">{formatCurrency(sp.totalCost, language)}</td>
                      <td className="px-4 py-3 text-slate-500 text-xs">{new Date(sp.date).toLocaleDateString("ar-DZ")}</td>
                      <td className="px-4 py-3">
                        <button onClick={() => void adminService.deleteStockPurchase(token, sp._id).then(() => setStockPurchases((prev) => prev.filter((x) => x._id !== sp._id))).catch(() => undefined)} className="text-xs text-rose-500 hover:text-rose-700">
                          {isAr ? "حذف" : "Delete"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
                {stockPurchases.length > 0 && (
                  <tfoot>
                    <tr className="bg-violet-50">
                      <td colSpan={4} className="px-4 py-2 text-xs font-bold text-slate-500">{isAr ? "الإجمالي" : "Total"}</td>
                      <td className="px-4 py-2 font-black text-violet-700">{formatCurrency(totalStockCost, language)}</td>
                      <td colSpan={2}></td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        )}

        {/* ── STORE SALES ── */}
        {financeSubTab === "store-sales" && (
          <div className="space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                const qty = Number(fd.get("quantity"));
                const price = Number(fd.get("salePrice"));
                const payload = {
                  productName: fd.get("productName") as string,
                  quantity: qty,
                  salePrice: price,
                  total: qty * price,
                  notes: fd.get("notes") as string || undefined,
                  date: fd.get("date") as string || undefined,
                };
                void adminService.createStoreSale(token, payload)
                  .then((doc) => { setStoreSales((prev) => [doc, ...prev]); (e.target as HTMLFormElement).reset(); pushToast(isAr ? "تمت الإضافة ✓" : "Added ✓", "success"); })
                  .catch(() => pushToast(isAr ? "خطأ" : "Error", "error"));
              }}
              className="admin-panel grid gap-3 md:grid-cols-4"
            >
              <input name="productName" required placeholder={isAr ? "اسم المنتج" : "Product name"} className="field-input md:col-span-2" />
              <input name="quantity" type="number" min="1" required defaultValue="1" placeholder={isAr ? "الكمية" : "Quantity"} className="field-input" />
              <input name="salePrice" type="number" min="0" step="1" required placeholder={isAr ? "سعر البيع (دج)" : "Sale price (DZD)"} className="field-input" />
              <input name="date" type="date" className="field-input" defaultValue={new Date().toISOString().split("T")[0]} />
              <input name="notes" placeholder={isAr ? "ملاحظات (اختياري)" : "Notes (optional)"} className="field-input md:col-span-2" />
              <button type="submit" className="primary-button">{isAr ? "تسجيل بيع" : "Record Sale"}</button>
            </form>
            <div className="overflow-x-auto rounded-2xl border border-slate-100">
              <table className="min-w-full text-sm">
                <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-4 py-3 text-start">{isAr ? "المنتج" : "Product"}</th>
                    <th className="px-4 py-3 text-start">{isAr ? "الكمية" : "Qty"}</th>
                    <th className="px-4 py-3 text-start">{isAr ? "سعر الوحدة" : "Unit Price"}</th>
                    <th className="px-4 py-3 text-start">{isAr ? "الإجمالي" : "Total"}</th>
                    <th className="px-4 py-3 text-start">{isAr ? "التاريخ" : "Date"}</th>
                    <th className="px-4 py-3 text-start">{isAr ? "ملاحظات" : "Notes"}</th>
                    <th className="px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {storeSales.length === 0 && (
                    <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-400">{isAr ? "لا توجد مبيعات مسجلة" : "No store sales recorded"}</td></tr>
                  )}
                  {storeSales.map((sl) => (
                    <tr key={sl._id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium">{sl.productName}</td>
                      <td className="px-4 py-3 font-bold">{sl.quantity}</td>
                      <td className="px-4 py-3">{formatCurrency(sl.salePrice, language)}</td>
                      <td className="px-4 py-3 font-black text-teal-700">{formatCurrency(sl.total, language)}</td>
                      <td className="px-4 py-3 text-slate-500 text-xs">{new Date(sl.date).toLocaleDateString("ar-DZ")}</td>
                      <td className="px-4 py-3 text-slate-500 text-xs">{sl.notes || "—"}</td>
                      <td className="px-4 py-3">
                        <button onClick={() => void adminService.deleteStoreSale(token, sl._id).then(() => setStoreSales((prev) => prev.filter((x) => x._id !== sl._id))).catch(() => undefined)} className="text-xs text-rose-500 hover:text-rose-700">
                          {isAr ? "حذف" : "Delete"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
                {storeSales.length > 0 && (
                  <tfoot>
                    <tr className="bg-teal-50">
                      <td colSpan={3} className="px-4 py-2 text-xs font-bold text-slate-500">{isAr ? "الإجمالي" : "Total"}</td>
                      <td className="px-4 py-2 font-black text-teal-700">{formatCurrency(totalStoreSalesTotal, language)}</td>
                      <td colSpan={3}></td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        )}
      </div>
    );
  };

  const currentViewMeta: Record<string, { icon: typeof BarChart3; title: string; description: string }> = {
    dashboard: {
      icon: Sparkles,
      title: translate(language, "dashboard"),
      description: translate(language, "authAdminDescription"),
    },
    products: {
      icon: Package,
      title: translate(language, "products"),
      description: translate(language, "adminProductsTitle"),
    },
    categories: {
      icon: Tag,
      title: translate(language, "categories"),
      description: translate(language, "adminCategoriesTitle"),
    },
    brands: {
      icon: Building2,
      title: translate(language, "adminBrandsTitle"),
      description: translate(language, "adminBrand"),
    },
    orders: {
      icon: Phone,
      title: translate(language, "adminOrdersTitle"),
      description: translate(language, "adminOrdersDescription"),
    },
    shipping: {
      icon: MapPin,
      title: translate(language, "shippingFees"),
      description: translate(language, "checkoutShippingFeeError"),
    },
    "promo-codes": {
      icon: TicketPercent,
      title: translate(language, "promoCodes"),
      description: translate(language, "adminPromoCreateDescription"),
    },
    affiliates: {
      icon: Users,
      title: translate(language, "affiliates"),
      description: translate(language, "authAffiliateDescription"),
    },
    commissions: {
      icon: Wallet,
      title: translate(language, "commissions"),
      description: translate(language, "affiliateCommissionRule"),
    },
    withdrawals: {
      icon: Wallet,
      title: translate(language, "adminWithdrawalsTitle"),
      description: translate(language, "adminWithdrawalsDescription"),
    },
    "coupon-requests": {
      icon: Gift,
      title: translate(language, "adminCouponRequestsTitle"),
      description: translate(language, "adminCouponRequestsDescription"),
    },
    settings: {
      icon: Shield,
      title: translate(language, "settings"),
      description: translate(language, "authAdminDescription"),
    },
    admins: {
      icon: Crown,
      title: translate(language, "adminAdminsTitle"),
      description: translate(language, "adminAdminsDescription"),
    },
    analytics: {
      icon: BarChart3,
      title: translate(language, "analyticsTitle"),
      description: translate(language, "analyticsVisitorsByDay"),
    },
    customers: {
      icon: Users,
      title: "العملاء",
      description: "قاعدة بيانات العملاء مجمّعة من الطلبات",
    },
  };

  const activeViewMeta = currentViewMeta[tab] || currentViewMeta.dashboard;

  const currentView =
    tab === "products"
      ? renderProducts()
      : tab === "categories"
        ? renderCategories()
        : tab === "brands"
          ? renderBrands()
          : tab === "orders"
            ? renderOrders()
            : tab === "shipping"
              ? renderShipping()
              : tab === "promo-codes"
                ? renderPromos()
                : tab === "affiliates"
                  ? renderAffiliates()
                  : tab === "commissions"
                    ? renderCommissions()
                    : tab === "withdrawals"
                      ? renderWithdrawals()
                      : tab === "coupon-requests"
                        ? renderCouponRequests()
                        : tab === "settings"
                          ? renderSettings()
                          : tab === "admins"
                            ? renderAdmins()
                            : tab === "analytics"
                              ? renderAnalytics()
                              : tab === "customers"
                                ? renderCustomers()
                                : tab === "blacklist"
                                  ? renderBlacklist()
                                  : tab === "finance"
                                    ? renderFinance()
                                    : renderDashboard();

  return (
    <DashboardShell
      title={translate(language, "dashboard")}
      description={translate(language, "authAdminDescription")}
      links={links}
      onLogout={() => setAdminSession(null)}
    >
      <Seo title={translate(language, "dashboard")} noindex />
      <section className="admin-page-header">
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          {/* Title block */}
          <div className="flex items-center gap-4">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/10 text-amber-300 ring-1 ring-white/12">
              <activeViewMeta.icon className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-white">{activeViewMeta.title}</h1>
              <p className="mt-0.5 text-[13px] leading-snug text-slate-400">{activeViewMeta.description}</p>
            </div>
          </div>
          {/* Right side: quick stats + actions */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/6 px-3 py-2 backdrop-blur-sm">
              <span className="text-[11px] text-slate-400">{translate(language, "orders")}</span>
              <span className="text-sm font-bold text-white">{orders.length}</span>
            </div>
            <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/6 px-3 py-2 backdrop-blur-sm">
              <span className="text-[11px] text-slate-400">{translate(language, "dashboardPending")}</span>
              <span className="text-sm font-bold text-amber-300">
                {orders.filter((o) => o.status === "AWAITING_CALL_CONFIRMATION" || o.status === "PENDING_AI_CONFIRMATION").length}
              </span>
            </div>
            <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/6 px-3 py-2 backdrop-blur-sm">
              <span className="text-[11px] text-slate-400">{translate(language, "products")}</span>
              <span className="text-sm font-bold text-white">{products.length}</span>
            </div>
            {tab === "products" && (
              <button
                type="button"
                onClick={() => {
                  setShowAddProductForm(true);
                  setEditingProductId(null);
                  setProductForm(defaultProductForm);
                  setVariantDrafts([{ ...defaultVariantDraft }]);
                  setTimeout(() => document.getElementById("product-add-form")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-slate-950 shadow transition hover:bg-slate-100"
              >
                + {translate(language, "adminCreate")}
              </button>
            )}
            {tab === "orders" && (
              <button
                type="button"
                onClick={exportOrdersCSV}
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/20"
              >
                <BarChart3 className="h-4 w-4" /> Export CSV
              </button>
            )}
          </div>
        </div>
      </section>
      {currentView}

      {/* Confirmation modal */}
      {confirmModal ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
          onClick={() => setConfirmModal(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className={`rounded-t-3xl px-6 py-5 ${
              confirmModal.tone === "danger"
                ? "bg-rose-50 border-b border-rose-100"
                : confirmModal.tone === "warning"
                  ? "bg-amber-50 border-b border-amber-100"
                  : "bg-slate-50 border-b border-slate-100"
            }`}>
              <div className="flex items-center gap-3">
                <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl ${
                  confirmModal.tone === "danger"
                    ? "bg-rose-100 text-rose-600"
                    : confirmModal.tone === "warning"
                      ? "bg-amber-100 text-amber-600"
                      : "bg-slate-100 text-slate-600"
                }`}>
                  {confirmModal.tone === "danger"
                    ? <AlertTriangle className="h-5 w-5" />
                    : <Check className="h-5 w-5" />}
                </div>
                <h2 className="text-lg font-semibold text-slate-950">{confirmModal.title}</h2>
              </div>
            </div>
            <div className="px-6 py-5">
              <p className="text-sm leading-6 text-slate-600">{confirmModal.message}</p>
            </div>
            <div className="flex items-center justify-end gap-3 border-t border-slate-100 px-6 py-4">
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                className="ghost-button px-5 py-2.5 text-sm"
              >
                {language === "ar" ? "إلغاء" : language === "fr" ? "Annuler" : "Cancel"}
              </button>
              <button
                type="button"
                onClick={() => { confirmModal.onConfirm(); setConfirmModal(null); }}
                className={`inline-flex items-center gap-2 rounded-2xl px-5 py-2.5 text-sm font-semibold text-white transition ${
                  confirmModal.tone === "danger"
                    ? "bg-rose-600 hover:bg-rose-700"
                    : "bg-slate-900 hover:bg-slate-700"
                }`}
              >
                {confirmModal.confirmLabel ?? (language === "ar" ? "تأكيد" : language === "fr" ? "Confirmer" : "Confirm")}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Cancellation reason modal */}
      {cancelReasonModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4" onClick={() => setCancelReasonModal(null)}>
          <div className="w-full max-w-md rounded-3xl border border-rose-200 bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="rounded-t-3xl bg-rose-50 border-b border-rose-100 px-6 py-5">
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-rose-100 text-rose-600">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <h2 className="text-lg font-semibold text-slate-950">{language === "ar" ? "إلغاء الطلب" : "Cancel Order"} #{cancelReasonModal.orderNumber}</h2>
              </div>
            </div>
            <div className="px-6 py-5 space-y-3">
              <p className="text-sm text-slate-500">{language === "ar" ? "اختر سبب الإلغاء (اختياري)" : "Select cancellation reason (optional)"}</p>
              <div className="grid grid-cols-2 gap-2">
                {(language === "ar"
                  ? ["العميل لا يرد", "العميل ألغى", "سعر مرتفع", "المنتج غير متوفر", "عنوان خاطئ", "طلب مكرر", "لم يتم التأكيد"]
                  : ["No answer", "Customer cancelled", "High price", "Out of stock", "Wrong address", "Duplicate order", "Not confirmed"]
                ).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setCancelReasonInput(cancelReasonInput === r ? "" : r)}
                    className={`rounded-xl border px-3 py-2 text-sm font-semibold text-start transition ${cancelReasonInput === r ? "border-rose-400 bg-rose-50 text-rose-800" : "border-slate-200 bg-slate-50 text-slate-700 hover:border-rose-200"}`}
                  >
                    {r}
                  </button>
                ))}
              </div>
              <input
                type="text"
                placeholder={language === "ar" ? "أو اكتب سبباً مخصصاً..." : "Or type a custom reason..."}
                value={cancelReasonInput}
                onChange={(e) => setCancelReasonInput(e.target.value)}
                className="field-input w-full"
              />
            </div>
            <div className="flex items-center justify-end gap-3 border-t border-slate-100 px-6 py-4">
              <button type="button" onClick={() => setCancelReasonModal(null)} className="ghost-button px-5 py-2.5 text-sm">
                {language === "ar" ? "تراجع" : "Back"}
              </button>
              <button
                type="button"
                onClick={() => {
                  const m = cancelReasonModal;
                  setCancelReasonModal(null);
                  void updateOrderStatusAction(m.orderId, m.status, cancelReasonInput || undefined);
                }}
                className="inline-flex items-center gap-2 rounded-2xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-700"
              >
                {language === "ar" ? "تأكيد الإلغاء" : "Confirm Cancel"}
              </button>
            </div>
          </div>
        </div>
      )}

      {showAiTemplate ? (() => {
        const AI_PROMPT = selectedProductCategoryKind === "software" ? `أريد إضافة Logiciel / برنامج تسيير على متجري.
اسم البرنامج أو الخدمة الخام: [مثال: Logiciel caisse fast food avec ticket cuisine, stock, rapports]

اقرأ المطلوب جيداً ثم استخرج البيانات كمنتج برنامج وليس كحاسوب.
لا تكتب RAM أو CPU إلا إذا كانت فعلاً متطلبات تشغيل.
ركز على: النشاط المناسب، الوظائف، طريقة التنصيب، الدعم، الترخيص، والسعر.

أعطني الجواب بهذا التنسيق بالضبط، كل معلومة في سطرها الخاص:

الاسم بالعربية: [اسم واضح للبيع بالعربية]
الاسم بالفرنسية: [nom clair en français]
الاسم بالإنجليزية: [clear English name]
الفئة: [اختر الفئة المناسبة من الموقع: ${categories.map((category) => getLocalizedText(category.name, "ar")).join(" / ")}]
الماركة: [اختر Microsoft إذا مناسب، أو اكتب اسم المزوّد/البرنامج: ${filteredProductBrands.map((brand) => brand.name).join(" / ")}]
الوصف بالعربية: [جملة قصيرة تشرح فائدة البرنامج لصاحب النشاط]
الوصف بالفرنسية: [description courte et claire]
الوصف بالإنجليزية: [short clear description]
نوع البرنامج: [Caisse / Stock / Restaurant / Fast Food / Gestion magasin / Autre]
النشاط المناسب: [Fast Food / Restaurant / Magasin / Services]
الوظائف: [tickets, stock, rapports, employés, livraison, tables...]
طريقة التنصيب: [Local / Cloud / PC + mobile / لا أعرف]
الدعم: [شرح ومتابعة / installation / formation]
الترخيص: [Achat une fois / abonnement / غير محدد]
مدة الاشتراك: [شهري / سنوي / دائم / فارغ إذا غير معروف]
المتطلبات: [Windows / imprimante ticket / internet / فارغ إذا غير معروف]
تمييز البطاقة: [نعم إذا يستحق الظهور كعرض أو حل مهم، غير ذلك لا]
ملاحظة مهمة: [أي شرط أو نقص يجب أن ينتبه له الزبون، اتركها فارغة إذا لا توجد]`
          : `أريد إضافة منتج PC/لابتوب على متجري.
اسم المنتج الخام: [ضع العنوان أو المواصفات كما عندي، مثال: Acer Aspire 7750G i5-2450M Radeon HD 7670M 1GB 6GB RAM 500GB HDD 17.3]

اقرأ العنوان والمواصفات جيداً ثم استخرج البيانات بدون اختراع.
إذا معلومة غير موجودة اتركها فارغة.
لا تكتب "خفيف" أو "ضعيف" في الاستخدام، اكتب استعمالات واضحة ومطمئنة.
إذا توجد مشكلة مثل batterie faible / lache / moyen / sans batterie / لا تشحن / عيب / كسر / خدش، ضعها في "ملاحظة مهمة" بوضوح.

أعطني الجواب بهذا التنسيق بالضبط، كل معلومة في سطرها الخاص:

الاسم بالعربية: [اسم واضح للبيع بالعربية]
الاسم بالفرنسية: [nom clair en français]
الاسم بالإنجليزية: [clear English name]
الفئة: [اختر الفئة المناسبة من الموقع: ${categories.map((category) => getLocalizedText(category.name, "ar")).join(" / ")}]
الماركة: [اختر الماركة من الموقع إذا موجودة: ${brands.map((brand) => brand.name).join(" / ")}]
الوصف بالعربية: [جملة أو جملتان تشرح الجهاز وفائدته بدون مبالغة]
الوصف بالفرنسية: [description courte et claire]
الوصف بالإنجليزية: [short clear description]
المعالج: [اكتب الموديل الكامل فقط، لا تكتب i5 أو i3 وحدها. مثال Intel Core i5-2450M أو Intel Core i3-3120M أو AMD Ryzen 5 3500U أو Intel Pentium N3700]
المعالج المكافئ: [جملة قصيرة تساعد الزبون، مثال: أداء قريب من i5 قديم / أفضل من Pentium و Celeron / أداء قوي وسريع]
الجيل: [مثال 3ᵉ Gen أو 5ᵉ Gen، اتركه فارغاً إذا غير معروف]
الرام: [مثال 6 GB DDR3 أو 8 GB DDR4]
التخزين: [مثال 500 GB HDD أو 256 GB SSD أو 128 GB SSD + 500 GB HDD]
الشاشة: [مثال 17.3 بوصة HD+ أو 15.6 بوصة HD]
كرت الشاشة: [مثال Intel HD 4000 أو NVIDIA GeForce 920M أو Radeon HD 7670M 1GB]
نظام التشغيل: [مثال Windows 10 أو Windows 11، اتركه فارغاً إذا غير معروف]
البطارية: [Bonne / Good / Faible / Moyen / Lache / لا تشحن، اتركها فارغة إذا غير مكتوبة]
الحالة: [مثال مستعمل — 8/10، اتركها فارغة إذا غير مكتوبة]
مناسب لـ: [الدراسة، العمل، التصفح، يوتيوب، أو التصميم إذا عنده كرت شاشة]
تمييز البطاقة: [نعم إذا السعر قوي أو عليه تخفيض أو يستحق الدفع في البداية، غير ذلك لا]
علامة أوروبية: [نعم إذا مكتوب Produit Européen / European / حاسوب أوروبي / وارد أوروبا، غير ذلك لا]
ملاحظة مهمة: [أي مشكلة أو نقص يجب أن ينتبه له الزبون، اتركها فارغة إذا لا توجد]`;

        const closeAiModal = () => {
          setShowAiTemplate(false);
          setAiStep(1);
          setAiPaste("");
        };

        const fillFromAi = () => {
          const lines = aiPaste.split("\n");
          const get = (keys: string[]) => {
            for (const line of lines) {
              for (const k of keys) {
                const escaped = k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
                const m = line.trim().match(new RegExp(`^${escaped}\\s*[:：]\\s*(.+)`, "i"));
                if (m?.[1]?.trim() && !m[1].includes("[قيمة]") && !m[1].startsWith("[")) return m[1].trim();
              }
            }
            return "";
          };

          const nameAr = get(["الاسم بالعربية"]);
          const nameFr = get(["الاسم بالفرنسية"]);
          const nameEn = get(["الاسم بالإنجليزية"]);
          const categoryName = get(["الفئة", "التصنيف", "Category"]);
          const brandName = get(["الماركة", "العلامة", "Brand"]);
          let descAr = get(["الوصف بالعربية"]);
          const descFr = get(["الوصف بالفرنسية"]);
          const descEn = get(["الوصف بالإنجليزية"]);
          const manasib = get(["مناسب لـ"]);
          const hotDeal = get(["تمييز البطاقة", "عرض حار", "Hot Deal", "Featured"]);
          const europeanMark = get(["علامة أوروبية", "منتج أوروبي", "European", "EU Origin"]);
          const importantNote = get(["ملاحظة مهمة", "تنبيه مهم"]);
          if (manasib) descAr = descAr ? `${descAr}\nمناسب لـ: ${manasib}` : `مناسب لـ: ${manasib}`;

          const normalizeChoice = (value: string) => value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9\u0600-\u06ff]+/g, "");
          const categoryNeedle = normalizeChoice(categoryName);
          const brandNeedle = normalizeChoice(brandName || nameEn || nameFr || nameAr);
          const matchedCategory = categoryNeedle
            ? categories.find((category) => {
              const haystack = normalizeChoice(`${category.slug} ${category.name.ar} ${category.name.fr} ${category.name.en}`);
              return haystack.includes(categoryNeedle) || categoryNeedle.includes(haystack) || (/laptop|pc|ordinateur|حاسوب|لابتوب/i.test(categoryName) && /laptop|pc|ordinateur|حاسوب|لابتوب/i.test(`${category.slug} ${category.name.ar} ${category.name.fr} ${category.name.en}`));
            })
            : undefined;
          const matchedBrand = brandNeedle
            ? brands.find((brand) => {
              const haystack = normalizeChoice(brand.name);
              return haystack && (brandNeedle.includes(haystack) || haystack.includes(brandNeedle));
            })
            : undefined;

          const specKeys = selectedProductCategoryKind === "software"
            ? ["نوع البرنامج", "النشاط المناسب", "الوظائف", "طريقة التنصيب", "الدعم", "الترخيص", "مدة الاشتراك", "المتطلبات"]
            : ["المعالج","المعالج المكافئ","الجيل","الرام","التخزين","الشاشة","كرت الشاشة","نظام التشغيل","البطارية","الحالة"];
          const specs = specKeys.map((key) => ({ key, value: get([key]) })).filter((s) => s.value);
          const isYes = (value: string) => /^(نعم|yes|oui|true|1)\b/i.test(value.trim());

          if (!nameAr && !nameFr && specs.length === 0) {
            pushToast("لم يتم العثور على معلومات — تأكد من تنسيق الجواب", "error");
            return;
          }

          setProductForm((prev) => ({
            ...prev,
            ...(nameAr && { nameAr }),
            ...(nameFr && { nameFr }),
            ...(nameEn && { nameEn }),
            ...(matchedCategory && { categoryId: matchedCategory._id }),
            ...(matchedBrand && { brandId: matchedBrand._id }),
            ...(descAr && { descriptionAr: descAr }),
            ...(descFr && { descriptionFr: descFr }),
            ...(descEn && { descriptionEn: descEn }),
            ...(importantNote && { adminNote: importantNote }),
            ...(hotDeal && { isFeatured: isYes(hotDeal) }),
            ...(europeanMark && { isEuropean: isYes(europeanMark) }),
            ...(specs.length > 0 && { specifications: [...specs, { key: "", value: "" }] }),
          }));

          closeAiModal();
          pushToast("✅ تم ملء النموذج تلقائياً!", "success");
          setTimeout(() => {
            document.getElementById("add-product-form-top")?.scrollIntoView({ behavior: "smooth", block: "start" });
          }, 350);
        };

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-3" onClick={closeAiModal}>
            <div className="flex max-h-[90dvh] w-full max-w-lg flex-col rounded-2xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
              {/* Header */}
              <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-4 py-3">
                <div className="flex items-center gap-2">
                  <span className="text-base">🤖</span>
                  <h2 className="text-sm font-bold text-slate-950">إضافة منتج بالذكاء الاصطناعي</h2>
                </div>
                <button type="button" onClick={closeAiModal} className="ghost-button text-sm">✕</button>
              </div>

              {/* Step indicator */}
              <div className="shrink-0 flex items-center gap-2 border-b border-slate-100 px-4 py-2">
                {[
                  { n: 1, label: "انسخ السؤال" },
                  { n: 2, label: "الصق الجواب" },
                ].map(({ n, label }) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setAiStep(n as 1 | 2)}
                    className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold transition ${aiStep === n ? "bg-slate-950 text-white" : "bg-slate-100 text-slate-500 hover:bg-slate-200"}`}
                  >
                    <span className={`inline-flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-extrabold ${aiStep === n ? "bg-white text-slate-950" : "bg-slate-300 text-slate-600"}`}>{n}</span>
                    {label}
                  </button>
                ))}
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto">
                {aiStep === 1 ? (
                  <div className="space-y-3 p-4">
                    <p className="text-xs text-slate-500">انسخ هذا السؤال وأرسله لـ ChatGPT أو Claude — ثم ارجع للخطوة 2:</p>
                    <div className="relative">
                      <pre className="max-h-72 overflow-y-auto rounded-xl bg-slate-950 p-3 text-[11px] text-emerald-300 leading-[1.7] whitespace-pre-wrap break-words" dir="rtl">{AI_PROMPT}</pre>
                      <button
                        type="button"
                        onClick={() => { void navigator.clipboard.writeText(AI_PROMPT); pushToast("تم النسخ!", "success"); }}
                        className="absolute top-2.5 end-2.5 rounded-lg bg-white/10 px-3 py-1 text-[11px] font-bold text-white hover:bg-white/20 transition"
                      >
                        نسخ
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAiStep(2)}
                      className="w-full rounded-xl bg-teal-600 py-2.5 text-sm font-bold text-white transition hover:bg-teal-500"
                    >
                      حصلت على الجواب؟ ← الخطوة 2
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3 p-4">
                    <p className="text-xs text-slate-500">الصق جواب AI هنا — النموذج سيملأ تلقائياً:</p>
                    <textarea
                      value={aiPaste}
                      onChange={(e) => setAiPaste(e.target.value)}
                      rows={12}
                      dir="rtl"
                      placeholder={"الاسم بالعربية: ...\nالاسم بالفرنسية: ...\nالمعالج: ...\n..."}
                      className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 p-3 text-[12px] text-slate-800 leading-relaxed focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-100"
                    />
                    <button
                      type="button"
                      disabled={!aiPaste.trim()}
                      onClick={fillFromAi}
                      className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white transition hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      ✅ ملء النموذج تلقائياً
                    </button>
                    <button type="button" onClick={() => setAiStep(1)} className="w-full rounded-xl border border-slate-200 py-2 text-xs font-semibold text-slate-500 hover:bg-slate-50 transition">
                      ← رجوع للخطوة 1
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })() : null}
    </DashboardShell>
  );
}
