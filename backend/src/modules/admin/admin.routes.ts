import { Router } from "express";
import { z } from "zod";
import { authMiddleware } from "../../middleware/auth.middleware.js";
import { roleMiddleware } from "../../middleware/role.middleware.js";
import { permissionMiddleware } from "../../middleware/permission.middleware.js";
import { asyncHandler } from "../../utils/async-handler.js";
import { AffiliateClickModel, AffiliateModel, CommissionModel, CouponRequestModel, WithdrawalRequestModel } from "../../models/affiliate.model.js";
import { OrderModel, PromoCodeModel } from "../../models/orders.model.js";
import { ProductModel, ProductVariantModel, WebsiteSettingModel } from "../../models/catalog.model.js";
import { UserModel } from "../../models/user.model.js";
import { syncCommissionForOrder } from "../../utils/commission.js";
import { sendAffiliateCommissionUpdateEmail } from "../../utils/email.js";
import { hashPassword } from "../../utils/auth.js";
import { ADMIN_PERMISSIONS } from "../../constants/permissions.js";
import { AppError } from "../../utils/app-error.js";
import { validateObjectId } from "../../middleware/objectId.middleware.js";
import { addSseClient } from "../../utils/sse.js";
import { PhoneBlacklistModel } from "../../models/blacklist.model.js";
import { ExpenseModel, DebtModel, StockPurchaseModel, StoreSaleModel } from "../../models/finance.model.js";

const router = Router();

async function syncProductStockFromVariants(productId: string): Promise<void> {
  const variants = await ProductVariantModel.find({ productId }).select("stock").lean();
  if (variants.length === 0) {
    const product = await ProductModel.findById(productId).select("stock").lean();
    if (product) {
      await ProductModel.findByIdAndUpdate(productId, { isSoldOut: product.stock <= 0 });
    }
    return;
  }

  const totalStock = variants.reduce((sum, variant) => sum + (variant.stock ?? 0), 0);
  await ProductModel.findByIdAndUpdate(productId, {
    stock: totalStock,
    isSoldOut: totalStock <= 0,
  });
}

async function deductStoreSaleStock(productId: string, quantity: number): Promise<void> {
  const variants = await ProductVariantModel.find({ productId, stock: { $gt: 0 } }).sort({ stock: -1 });

  if (variants.length === 0) {
    const product = await ProductModel.findById(productId).select("stock");
    if (!product) throw new AppError("Product not found", 404);
    if ((product.stock ?? 0) < quantity) throw new AppError("Not enough stock for this product", 409);

    product.stock = Math.max(0, (product.stock ?? 0) - quantity);
    product.isSoldOut = product.stock <= 0;
    await product.save();
    return;
  }

  const availableStock = variants.reduce((sum, variant) => sum + (variant.stock ?? 0), 0);
  if (availableStock < quantity) {
    throw new AppError("Not enough stock for this product", 409);
  }

  let remaining = quantity;
  for (const variant of variants) {
    if (remaining <= 0) break;
    const decrement = Math.min(variant.stock ?? 0, remaining);
    if (decrement > 0) {
      await ProductVariantModel.findByIdAndUpdate(variant._id, { $inc: { stock: -decrement } });
      remaining -= decrement;
    }
  }

  await syncProductStockFromVariants(productId);
}

async function restoreStoreSaleStock(productId: string, quantity: number): Promise<void> {
  const variant = await ProductVariantModel.findOne({ productId }).sort({ _id: -1 });
  if (variant) {
    await ProductVariantModel.findByIdAndUpdate(variant._id, { $inc: { stock: quantity } });
    await syncProductStockFromVariants(productId);
    return;
  }

  await ProductModel.findByIdAndUpdate(productId, { $inc: { stock: quantity }, isSoldOut: false });
}

const subAdminCreateSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(8),
  permissions: z.array(z.enum(ADMIN_PERMISSIONS)).default([]),
});

const subAdminUpdateSchema = z.object({
  name: z.string().min(2).optional(),
  password: z.string().min(8).optional(),
  permissions: z.array(z.enum(ADMIN_PERMISSIONS)).optional(),
  isActive: z.boolean().optional(),
});

router.get("/admin/admins", authMiddleware, roleMiddleware(["SUPER_ADMIN"]), asyncHandler(async (_req, res) => {
  return res.json(await UserModel.find({ role: "SUB_ADMIN" }).select("-passwordHash").sort({ createdAt: -1 }).lean());
}));

router.post("/admin/admins", authMiddleware, roleMiddleware(["SUPER_ADMIN"]), asyncHandler(async (req, res) => {
  const input = subAdminCreateSchema.parse(req.body);
  const exists = await UserModel.exists({ email: input.email.toLowerCase() });
  if (exists) {
    throw new AppError("Email already in use", 409);
  }

  const subAdmin = await UserModel.create({
    name: input.name,
    email: input.email.toLowerCase(),
    passwordHash: await hashPassword(input.password),
    role: "SUB_ADMIN",
    permissions: input.permissions,
    isActive: true,
  });

  const { passwordHash, ...rest } = subAdmin.toObject();
  return res.status(201).json(rest);
}));

router.patch("/admin/admins/:id", authMiddleware, roleMiddleware(["SUPER_ADMIN"]), validateObjectId, asyncHandler(async (req, res) => {
  const input = subAdminUpdateSchema.parse(req.body);
  const subAdmin = await UserModel.findOne({ _id: req.params.id, role: "SUB_ADMIN" });
  if (!subAdmin) {
    return res.status(404).json({ message: "Sub-admin not found" });
  }

  if (input.name !== undefined) subAdmin.name = input.name;
  if (input.permissions !== undefined) subAdmin.permissions = input.permissions;
  if (input.isActive !== undefined) subAdmin.isActive = input.isActive;
  if (input.password) subAdmin.passwordHash = await hashPassword(input.password);

  await subAdmin.save();
  const { passwordHash, ...rest } = subAdmin.toObject();
  return res.json(rest);
}));

router.delete("/admin/admins/:id", authMiddleware, roleMiddleware(["SUPER_ADMIN"]), validateObjectId, asyncHandler(async (req, res) => {
  const subAdmin = await UserModel.findOneAndDelete({ _id: req.params.id, role: "SUB_ADMIN" });
  if (!subAdmin) {
    return res.status(404).json({ message: "Sub-admin not found" });
  }
  return res.json({ success: true });
}));

router.get("/admin/stats", authMiddleware, permissionMiddleware("dashboard"), asyncHandler(async (_req, res) => {
  const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
  const weekStart = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const abandonedThreshold = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
  const lastMonthStart = new Date(monthStart); lastMonthStart.setMonth(lastMonthStart.getMonth() - 1);

  const [orders, promos, affiliates, products, expenses, debts, stockPurchases, storeSales] = await Promise.all([
    OrderModel.find()
      .select("orderNumber status total createdAt customer.fullName customer.phone customer.wilaya items.productId items.quantity items.unitPrice items.lineTotal items.productName cancellationReason")
      .populate("customer.wilaya", "name code")
      .lean(),
    PromoCodeModel.find().select("code usedCount").lean(),
    AffiliateModel.find().select("name balancePaid balanceApproved").lean(),
    ProductModel.find().select("name slug images status isSoldOut stock purchasePrice basePrice discountPrice excludeFromProfits").lean(),
    ExpenseModel.find().select("amount").lean(),
    DebtModel.find({ isPaid: false }).select("type amount remainingAmount").lean(),
    StockPurchaseModel.find().select("totalCost fundedByRevenue").lean(),
    StoreSaleModel.find().select("total productId salePrice quantity date createdAt").lean(),
  ]);

  const deliveredStatuses = new Set(["DELIVERED", "PICKED_UP"]);
  const cancelledStatuses = new Set(["CANCELLED", "RETURNED", "FAILED"]);
  const inTransitOrders = orders.filter((o) => o.status === "SHIPPED");
  const inTransitAmount = inTransitOrders.reduce((s, o) => s + o.total, 0);

  // Inventory stats — computed from product catalog
  const activeProducts = products.filter((p) => p.status !== "ARCHIVED");
  const profitProducts = activeProducts.filter((p) => !p.excludeFromProfits);
  const totalAvailableUnits = activeProducts.reduce((sum, p) => sum + (p.isSoldOut ? 0 : Math.max(0, p.stock ?? 0)), 0);
  const totalSoldUnits = orders
    .filter((o) => deliveredStatuses.has(o.status))
    .reduce((sum, o) => sum + o.items.reduce((s, item) => s + (item.quantity ?? 0), 0), 0);
  const inventoryCost = profitProducts
    .filter((p) => !p.isSoldOut && p.purchasePrice != null && (p.purchasePrice as number) > 0 && (p.stock ?? 0) > 0)
    .reduce((sum, p) => sum + (p.purchasePrice as number) * (p.stock ?? 0), 0);
  const potentialRevenue = profitProducts
    .filter((p) => !p.isSoldOut && (p.stock ?? 0) > 0)
    .reduce((sum, p) => sum + ((p.discountPrice as number | undefined) ?? (p.basePrice as number)) * (p.stock ?? 0), 0);
  const potentialProfit = potentialRevenue - inventoryCost;
  // Finance summary
  const totalExpenses = expenses.reduce((s, e) => s + (e.amount as number), 0);
  const totalDebtOwed = debts.filter((d) => d.type === "BORROWED").reduce((s, d) => s + ((d.remainingAmount as number | undefined) ?? (d.amount as number)), 0);
  const totalDebtReceivable = debts.filter((d) => d.type === "LENT").reduce((s, d) => s + ((d.remainingAmount as number | undefined) ?? (d.amount as number)), 0);
  const totalStockPurchaseCost = stockPurchases.reduce((s, p) => s + (p.totalCost as number), 0);
  const totalStoreSalesRevenue = storeSales.reduce((s, sl) => s + (sl.total as number), 0);

  const deliveredOrders = orders.filter((o) => deliveredStatuses.has(o.status));
  const todayOrders = orders.filter((o) => new Date(o.createdAt as Date) >= todayStart);
  const weekOrders = orders.filter((o) => new Date(o.createdAt as Date) >= weekStart);
  const monthOrders = orders.filter((o) => new Date(o.createdAt as Date) >= monthStart);
  const lastMonthOrders = orders.filter((o) => {
    const d = new Date(o.createdAt as Date);
    return d >= lastMonthStart && d < monthStart;
  });
  const abandonedOrders = orders.filter((o) =>
    o.status === "AWAITING_CALL_CONFIRMATION" && new Date(o.createdAt as Date) < abandonedThreshold
  );

  // Monthly revenue
  const monthRevenue = monthOrders.filter((o) => deliveredStatuses.has(o.status)).reduce((s, o) => s + o.total, 0);
  const lastMonthRevenue = lastMonthOrders.filter((o) => deliveredStatuses.has(o.status)).reduce((s, o) => s + o.total, 0);

  // Delivery / return rates (based on closed orders only)
  const closedOrders = orders.filter((o) => deliveredStatuses.has(o.status) || cancelledStatuses.has(o.status));
  const deliveryRate = closedOrders.length > 0 ? Math.round((deliveredOrders.length / closedOrders.length) * 100) : 0;
  const returnRate = closedOrders.length > 0 ? Math.round((orders.filter((o) => cancelledStatuses.has(o.status)).length / closedOrders.length) * 100) : 0;

  // Net capital & profit
  const onlineRevenue = deliveredOrders.reduce((s, o) => s + o.total, 0);
  const newCapitalInvested = stockPurchases.filter((sp) => !sp.fundedByRevenue).reduce((s, sp) => s + (sp.totalCost as number), 0);
  const netCapital = inventoryCost + inTransitAmount + totalStoreSalesRevenue + onlineRevenue - totalExpenses - totalDebtOwed + totalDebtReceivable;
  const netProfit = newCapitalInvested > 0 ? netCapital - newCapitalInvested : 0;
  const capitalGrowthPct = newCapitalInvested > 0 ? Math.round(((netCapital - newCapitalInvested) / newCapitalInvested) * 100) : 0;

  // Cost map for profit calculations
  const costMap = new Map(
    products
      .filter((p) => p.purchasePrice != null && (p.purchasePrice as number) > 0)
      .map((p) => [String(p._id), p.purchasePrice as number]),
  );
  const calcProfit = (orderList: typeof orders) =>
    orderList
      .filter((o) => deliveredStatuses.has(o.status))
      .reduce((sum, o) =>
        sum + o.items.reduce((s, item) => {
          const cost = costMap.get(String(item.productId));
          return s + (cost != null ? (item.unitPrice - cost) * (item.quantity ?? 1) : 0);
        }, 0),
      0);

  // Store sales profit — uses productId → costMap when available
  const calcStoreSalesProfit = (salesList: typeof storeSales) =>
    salesList
      .filter((sl) => sl.productId != null)
      .reduce((sum, sl) => {
        const cost = costMap.get(String(sl.productId));
        return sum + (cost != null ? ((sl.salePrice as number) - cost) * (sl.quantity as number) : 0);
      }, 0);

  const storeSalesForPeriod = (from: Date, to?: Date) =>
    storeSales.filter((sl) => {
      const d = new Date((sl.date ?? sl.createdAt) as Date);
      return d >= from && (to == null || d < to);
    });

  const todayStoreSalesProfit = calcStoreSalesProfit(storeSalesForPeriod(todayStart));
  const weekStoreSalesProfit  = calcStoreSalesProfit(storeSalesForPeriod(weekStart));
  const monthStoreSalesProfit = calcStoreSalesProfit(storeSalesForPeriod(monthStart));
  const lastMonthStoreSalesProfit = calcStoreSalesProfit(storeSalesForPeriod(lastMonthStart, monthStart));
  const totalStoreSalesProfit = calcStoreSalesProfit(storeSales);

  const todayProfit = calcProfit(todayOrders) + todayStoreSalesProfit;
  const weekProfit  = calcProfit(weekOrders)  + weekStoreSalesProfit;
  const monthProfit = calcProfit(monthOrders) + monthStoreSalesProfit;
  const lastMonthProfit = calcProfit(lastMonthOrders) + lastMonthStoreSalesProfit;

  // In-transit cost & expected profit (SHIPPED orders not yet delivered)
  const inTransitCost = inTransitOrders.reduce((sum, o) =>
    sum + o.items.reduce((s, item) => {
      const cost = costMap.get(String(item.productId));
      return s + (cost != null ? cost * (item.quantity ?? 1) : 0);
    }, 0), 0);
  const inTransitProfit = inTransitOrders.reduce((sum, o) =>
    sum + o.items.reduce((s, item) => {
      const cost = costMap.get(String(item.productId));
      return s + (cost != null ? (item.unitPrice - cost) * (item.quantity ?? 1) : 0);
    }, 0), 0);

  // Monthly revenue + profit series (last 6 months) — includes store sales
  const monthlyRevenueSeries: Array<{ label: string; revenue: number; orders: number; profit: number }> = [];
  for (let i = 5; i >= 0; i--) {
    const mStart = new Date(); mStart.setDate(1); mStart.setHours(0, 0, 0, 0); mStart.setMonth(mStart.getMonth() - i);
    const mEnd = new Date(mStart); mEnd.setMonth(mEnd.getMonth() + 1);
    const mDelivered = orders.filter((o) => {
      const d = new Date(o.createdAt as Date);
      return d >= mStart && d < mEnd && deliveredStatuses.has(o.status);
    });
    const mStoreSales = storeSalesForPeriod(mStart, mEnd);
    const mStoreSalesRevenue = mStoreSales.reduce((s, sl) => s + (sl.total as number), 0);
    monthlyRevenueSeries.push({
      label: mStart.toLocaleString("ar-DZ", { month: "short" }),
      revenue: mDelivered.reduce((s, o) => s + o.total, 0) + mStoreSalesRevenue,
      orders: mDelivered.length + mStoreSales.length,
      profit: calcProfit(mDelivered) + calcStoreSalesProfit(mStoreSales),
    });
  }

  // Dead stock: active products with stock > 0 but no delivered orders ever
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const recentDeliveredPids = new Set<string>();
  for (const order of orders) {
    if (!deliveredStatuses.has(order.status)) continue;
    if (new Date(order.createdAt as Date) < thirtyDaysAgo) continue;
    for (const item of order.items) {
      recentDeliveredPids.add(String(item.productId));
    }
  }
  const deadStockProducts = products
    .filter((p) => p.status === "ACTIVE" && (p.stock ?? 0) > 0 && !p.isSoldOut && !recentDeliveredPids.has(String(p._id)))
    .map((p) => ({ _id: p._id, name: p.name, slug: p.slug, stock: p.stock, images: p.images }))
    .sort((a, b) => (b.stock ?? 0) - (a.stock ?? 0))
    .slice(0, 20);

  // Cancellation reason breakdown
  const cancellationReasonBreakdown: Record<string, number> = {};
  for (const order of orders) {
    if (!cancelledStatuses.has(order.status)) continue;
    const reason = (order as typeof order & { cancellationReason?: string }).cancellationReason || "غير محدد";
    cancellationReasonBreakdown[reason] = (cancellationReasonBreakdown[reason] ?? 0) + 1;
  }

  // Wilaya performance (from all orders)
  const wilayaMap = new Map<string, { name: string; total: number; delivered: number; cancelled: number; revenue: number }>();
  for (const order of orders) {
    const wilaya = order.customer?.wilaya;
    if (!wilaya || typeof wilaya === "string") continue;
    const w = wilaya as { name?: { ar?: string }; code?: string };
    const wilayaName = w.name?.ar || String(wilaya);
    const key = wilayaName;
    const entry = wilayaMap.get(key) ?? { name: wilayaName, total: 0, delivered: 0, cancelled: 0, revenue: 0 };
    entry.total++;
    if (deliveredStatuses.has(order.status)) { entry.delivered++; entry.revenue += order.total; }
    if (cancelledStatuses.has(order.status)) entry.cancelled++;
    wilayaMap.set(key, entry);
  }
  const wilayaPerformance = [...wilayaMap.values()]
    .sort((a, b) => b.total - a.total)
    .slice(0, 20)
    .map((w) => ({
      ...w,
      deliveryRate: w.total > 0 ? Math.round((w.delivered / w.total) * 100) : 0,
      cancelRate: w.total > 0 ? Math.round((w.cancelled / w.total) * 100) : 0,
    }));

  // Top products by actual order count (not just slice)
  const productOrderCount = new Map<string, number>();
  const productProfitMap = new Map<string, { profit: number; revenue: number; count: number; name: unknown }>();
  for (const order of deliveredOrders) {
    for (const item of order.items) {
      const pid = String(item.productId);
      productOrderCount.set(pid, (productOrderCount.get(pid) ?? 0) + (item.quantity ?? 1));
      const cost = costMap.get(pid);
      const itemProfit = cost != null ? (item.unitPrice - cost) * (item.quantity ?? 1) : 0;
      const ex = productProfitMap.get(pid) ?? { profit: 0, revenue: 0, count: 0, name: item.productName };
      productProfitMap.set(pid, {
        profit: ex.profit + itemProfit,
        revenue: ex.revenue + (item.lineTotal ?? 0),
        count: ex.count + (item.quantity ?? 1),
        name: ex.name,
      });
    }
  }
  const topProductsSorted = products
    .map((p) => ({ ...p, orderCount: productOrderCount.get(String(p._id)) ?? 0 }))
    .filter((p) => p.orderCount > 0)
    .sort((a, b) => b.orderCount - a.orderCount)
    .slice(0, 5);

  const topProfitProducts = [...productProfitMap.entries()]
    .map(([productId, d]) => ({ productId, name: d.name, profit: d.profit, revenue: d.revenue, count: d.count }))
    .filter((p) => p.profit > 0)
    .sort((a, b) => b.profit - a.profit)
    .slice(0, 5);

  return res.json({
    totalOrders: orders.length,
    pendingOrders: orders.filter((o) => o.status === "PENDING_AI_CONFIRMATION" || o.status === "AWAITING_CALL_CONFIRMATION").length,
    awaitingCallOrders: orders.filter((o) => o.status === "AWAITING_CALL_CONFIRMATION").length,
    deliveredOrders: deliveredOrders.length,
    cancelledOrders: orders.filter((o) => cancelledStatuses.has(o.status)).length,
    revenue: deliveredOrders.reduce((sum, o) => sum + o.total, 0),
    // Today
    todayOrders: todayOrders.length,
    todayRevenue: todayOrders.filter((o) => deliveredStatuses.has(o.status)).reduce((sum, o) => sum + o.total, 0),
    todayProfit,
    // This week
    weekOrders: weekOrders.length,
    weekRevenue: weekOrders.filter((o) => deliveredStatuses.has(o.status)).reduce((sum, o) => sum + o.total, 0),
    weekProfit,
    // This month vs last month
    monthOrders: monthOrders.length,
    monthRevenue,
    lastMonthRevenue,
    lastMonthOrders: lastMonthOrders.length,
    monthProfit,
    lastMonthProfit,
    // Delivery & return rates
    deliveryRate,
    returnRate,
    // Capital & profit
    netCapital,
    netProfit,
    newCapitalInvested,
    capitalGrowthPct,
    totalGrossProfit: calcProfit(deliveredOrders) + totalStoreSalesProfit,
    // Monthly revenue chart (last 6 months)
    monthlyRevenueSeries,
    // Abandoned (waiting for call > 24h)
    abandonedOrders: abandonedOrders.length,
    abandonedOrderDetails: abandonedOrders.slice(0, 5).map((o) => ({
      _id: o._id, orderNumber: o.orderNumber,
      customerName: o.customer?.fullName, phone: o.customer?.phone,
      total: o.total, hoursAgo: Math.round((Date.now() - new Date(o.createdAt as Date).getTime()) / 3600000),
    })),
    // Real top products by order count and by profit
    topProducts: topProductsSorted,
    topProfitProducts,
    affiliateSales: affiliates.map((a) => ({ affiliate: a.name, total: a.balancePaid + a.balanceApproved })),
    promoUsage: promos.map((p) => ({ code: p.code, count: p.usedCount })),
    lowStockProducts: products.filter((p) => p.stock > 0 && p.stock <= 5 && !p.isSoldOut),
    outOfStockProducts: products.filter((p) => p.isSoldOut || p.stock === 0).length,
    // Inventory analytics
    totalAvailableUnits,
    totalSoldUnits,
    inventoryCost,
    potentialRevenue,
    potentialProfit,
    // Finance summary
    totalExpenses,
    totalDebtOwed,
    totalDebtReceivable,
    totalStockPurchaseCost,
    totalStoreSalesRevenue,
    // In-transit (shipped but not yet delivered)
    inTransitOrders: inTransitOrders.length,
    inTransitAmount,
    inTransitCost,
    inTransitProfit,
    // Dead stock alert
    deadStockProducts,
    // Cancellation reason breakdown
    cancellationReasonBreakdown,
    // Wilaya performance
    wilayaPerformance,
  });
}));

// WhatsApp Baileys status for dashboard widget
router.get("/admin/wa-status", authMiddleware, permissionMiddleware("dashboard"), asyncHandler(async (_req, res) => {
  try {
    const waUrl = process.env.BAILEYS_API_URL ?? "http://172.18.0.1:3010";
    const waKey = process.env.BAILEYS_API_KEY ?? "";
    const response = await fetch(`${waUrl}/health`, {
      headers: waKey ? { "X-Api-Key": waKey } : {},
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) return res.json({ connected: false, error: "unreachable" });
    const data = await response.json() as Record<string, unknown>;
    return res.json({ connected: data.connected, warmingUp: data.warmingUp, pendingOtps: data.pendingOtps });
  } catch {
    return res.json({ connected: false, error: "offline" });
  }
}));

router.get("/admin/affiliates", authMiddleware, permissionMiddleware("affiliates"), asyncHandler(async (_req, res) => {
  const [affiliates, visitorAggregation] = await Promise.all([
    AffiliateModel.find().select("-passwordHash").lean(),
    AffiliateClickModel.aggregate([
      {
        $addFields: {
          visitorKey: {
            $ifNull: [
              "$visitorId",
              {
                $cond: [
                  { $and: [{ $ne: ["$ip", null] }, { $ne: ["$ip", ""] }] },
                  { $concat: ["ip:", "$ip"] },
                  { $concat: ["anon:", { $toString: "$_id" }] },
                ],
              },
            ],
          },
        },
      },
      { $group: { _id: { affiliate: "$affiliate", visitorKey: "$visitorKey" } } },
      { $group: { _id: "$_id.affiliate", visitorsCount: { $sum: 1 } } },
    ]),
  ]);

  const visitorsByAffiliate = new Map(
    visitorAggregation.map((entry: { _id: string; visitorsCount: number }) => [String(entry._id), entry.visitorsCount]),
  );

  return res.json(
    affiliates.map((affiliate) => ({
      ...affiliate,
      visitorsCount: visitorsByAffiliate.get(String(affiliate._id)) ?? 0,
    })),
  );
}));
const affiliateUpdateSchema = z.object({
  status: z.enum(["PENDING", "ACTIVE", "BLOCKED"]).optional(),
  commissionRate: z.number().min(1).max(3).optional(),
  level: z.enum(["BRONZE", "SILVER", "GOLD", "PLATINUM"]).optional(),
  name: z.string().min(2).optional(),
  phone: z.string().optional(),
});

router.patch("/admin/affiliates/:id", authMiddleware, permissionMiddleware("affiliates"), asyncHandler(async (req, res) => {
  const input = affiliateUpdateSchema.parse(req.body);
  const affiliate = await AffiliateModel.findByIdAndUpdate(req.params.id, input, { new: true });
  if (!affiliate) {
    return res.status(404).json({ message: "Affiliate not found" });
  }
  return res.json(affiliate);
}));

router.post("/admin/affiliates/notify-commission-update", authMiddleware, roleMiddleware(["SUPER_ADMIN", "ADMIN"]), asyncHandler(async (_req, res) => {
  const settings = await WebsiteSettingModel.findOne().lean();
  const tiers = (settings?.commissionTiers as Array<{ maxPrice: number | null; amount: number }> | undefined) ?? [
    { maxPrice: 20000, amount: 500 },
    { maxPrice: 28500, amount: 750 },
    { maxPrice: 35000, amount: 1000 },
    { maxPrice: 45000, amount: 1250 },
    { maxPrice: 55000, amount: 1500 },
    { maxPrice: null, amount: 2000 },
  ];

  const affiliates = await AffiliateModel.find({ status: "ACTIVE" }).select("name email").lean();
  let sent = 0;
  let failed = 0;

  for (const affiliate of affiliates) {
    try {
      await sendAffiliateCommissionUpdateEmail(affiliate.email, { name: affiliate.name }, tiers);
      sent++;
    } catch {
      failed++;
    }
  }

  return res.json({ sent, failed, total: affiliates.length });
}));

router.get("/admin/commissions", authMiddleware, permissionMiddleware("commissions"), asyncHandler(async (_req, res) => {
  return res.json(
    await CommissionModel.find()
      .populate("affiliate", "-passwordHash")
      .populate({ path: "order", select: "-confirmationTokenHash" })
      .lean(),
  );
}));
router.patch("/admin/commissions/:id/approve", authMiddleware, permissionMiddleware("commissions"), asyncHandler(async (req, res) => {
  const commission = await CommissionModel.findById(String(req.params.id)).populate("affiliate", "-passwordHash");
  if (!commission) return res.status(404).json({ message: "Commission not found" });
  if (commission.status !== "PENDING") return res.status(400).json({ message: "Only PENDING commissions can be approved" });
  commission.status = "APPROVED";
  commission.approvedAt = new Date();
  await commission.save();
  const affiliate = await AffiliateModel.findById(commission.affiliate);
  if (affiliate) {
    affiliate.balanceApproved += commission.amount;
    await affiliate.save();
  }
  return res.json(commission);
}));

router.patch("/admin/commissions/:id/pay", authMiddleware, permissionMiddleware("commissions"), asyncHandler(async (req, res) => {
  const commission = await CommissionModel.findById(String(req.params.id)).populate("affiliate", "-passwordHash");
  if (!commission) {
    return res.status(404).json({ message: "Commission not found" });
  }
  commission.status = "PAID";
  commission.paidAt = new Date();
  await commission.save();
  const affiliate = await AffiliateModel.findById(commission.affiliate);
  if (affiliate) {
    affiliate.balanceApproved = Math.max(0, affiliate.balanceApproved - commission.amount);
    affiliate.balancePaid += commission.amount;
    await affiliate.save();
  }
  return res.json(commission);
}));

const websiteSettingsSchema = z.object({
  storeName: z.string().min(1).max(100).optional(),
  logo: z.string().url().max(2048).optional().or(z.literal("")),
  phone: z.string().max(20).optional(),
  whatsapp: z.string().max(20).optional(),
  email: z.string().email().max(255).optional(),
  address: z.string().max(300).optional(),
  mapUrl: z.string().max(2048).optional(),
  socialLinks: z.record(z.string().max(50), z.string().max(2048)).optional(),
  defaultLanguage: z.enum(["ar", "fr", "en"]).optional(),
  currency: z.string().max(10).optional(),
  aiEnabled: z.boolean().optional(),
  maintenanceMode: z.boolean().optional(),
  promoCodeEnabled: z.boolean().optional(),
  directOrderMode: z.boolean().optional(),
  whatsappFloat: z.boolean().optional(),
  otpEnabled: z.boolean().optional(),
  otpWhatsappEnabled: z.boolean().optional(),
  otpEmailEnabled: z.boolean().optional(),
  couponCampaignEnabled: z.boolean().optional(),
  couponDiscountType: z.enum(["PERCENTAGE", "FIXED"]).optional(),
  couponDiscountValue: z.number().min(0).max(100000).optional(),
  couponExpiryDays: z.number().int().min(1).max(365).optional(),
  couponMinOrder: z.number().min(0).optional(),
  couponConditionText: z.string().max(500).optional(),
  couponSocialLinks: z.record(z.string().max(50), z.string().max(2048)).optional(),
  affiliateLevels: z.record(
    z.string().max(20),
    z.object({ commissionRate: z.number().min(0).max(100), referralBonus: z.number().min(0) }),
  ).optional(),
  commissionTiers: z.array(
    z.object({ maxPrice: z.number().min(0).nullable(), amount: z.number().min(0) }),
  ).min(1).max(10).optional(),
});

router.get("/admin/settings", authMiddleware, permissionMiddleware("settings"), asyncHandler(async (_req, res) => {
  const settings = await WebsiteSettingModel.findOne();
  return res.json(settings);
}));
router.patch("/admin/settings", authMiddleware, permissionMiddleware("settings"), asyncHandler(async (req, res) => {
  const input = websiteSettingsSchema.parse(req.body);
  const settings = await WebsiteSettingModel.findOneAndUpdate({}, { $set: input }, { new: true, upsert: true });
  return res.json(settings);
}));

router.get("/admin/withdrawals", authMiddleware, permissionMiddleware("withdrawals"), asyncHandler(async (_req, res) => {
  return res.json(await WithdrawalRequestModel.find().populate("affiliate", "-passwordHash").sort({ createdAt: -1 }).lean());
}));

router.patch("/admin/withdrawals/:id", authMiddleware, permissionMiddleware("withdrawals"), asyncHandler(async (req, res) => {
  const input = z
    .object({
      status: z.enum(["PENDING", "APPROVED", "REJECTED", "PAID"]),
      voucherCode: z.string().trim().min(1).optional(),
      voucherPin: z.string().trim().min(1).optional(),
    })
    .parse(req.body);
  const withdrawal = await WithdrawalRequestModel.findById(req.params.id);
  if (!withdrawal) {
    return res.status(404).json({ message: "Withdrawal request not found" });
  }

  if (input.status === "PAID" && withdrawal.status !== "PAID") {
    const affiliate = await AffiliateModel.findById(withdrawal.affiliate);
    if (affiliate) {
      affiliate.balanceApproved = Math.max(0, affiliate.balanceApproved - withdrawal.amount);
      affiliate.balancePaid += withdrawal.amount;
      await affiliate.save();
    }
  }

  if (input.voucherCode || input.voucherPin) {
    withdrawal.voucherCode = input.voucherCode ?? withdrawal.voucherCode;
    withdrawal.voucherPin = input.voucherPin ?? withdrawal.voucherPin;
    withdrawal.voucherExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  }

  withdrawal.status = input.status;
  await withdrawal.save();
  return res.json(await WithdrawalRequestModel.findById(withdrawal._id).populate("affiliate", "-passwordHash").lean());
}));

router.post("/admin/orders/:id/resync-commission", authMiddleware, permissionMiddleware("orders"), asyncHandler(async (req, res) => {
  return res.json(await syncCommissionForOrder(String(req.params.id), "admin"));
}));

router.get("/admin/notifications", authMiddleware, permissionMiddleware("dashboard", "affiliates", "withdrawals", "coupon-requests"), asyncHandler(async (_req, res) => {
  const [pendingAffiliates, pendingWithdrawals, pendingCouponRequests] = await Promise.all([
    AffiliateModel.countDocuments({ status: "PENDING" }),
    WithdrawalRequestModel.countDocuments({ status: "PENDING" }),
    CouponRequestModel.countDocuments({ status: "PENDING" }),
  ]);

  return res.json({ pendingAffiliates, pendingWithdrawals, pendingCouponRequests });
}));

router.get("/admin/coupon-requests", authMiddleware, permissionMiddleware("coupon-requests"), asyncHandler(async (_req, res) => {
  return res.json(await CouponRequestModel.find().populate("affiliate", "-passwordHash").populate("promoCode").sort({ createdAt: -1 }).lean());
}));

router.patch("/admin/coupon-requests/:id", authMiddleware, permissionMiddleware("coupon-requests"), asyncHandler(async (req, res) => {
  const input = z
    .object({
      status: z.enum(["PENDING", "APPROVED", "REJECTED"]),
      adminNote: z.string().trim().max(500).optional(),
      code: z.string().trim().min(3).max(20).optional(),
    })
    .parse(req.body);

  const couponRequest = await CouponRequestModel.findById(req.params.id).populate("affiliate");
  if (!couponRequest) {
    return res.status(404).json({ message: "Coupon request not found" });
  }

  if (input.status === "APPROVED" && couponRequest.status !== "APPROVED") {
    const affiliate = couponRequest.affiliate as unknown as { _id: string; referralCode: string };
    const code = (input.code || couponRequest.desiredCode || `${affiliate.referralCode}${Math.floor(100 + Math.random() * 900)}`).toUpperCase();

    const exists = await PromoCodeModel.exists({ code });
    if (exists) {
      return res.status(409).json({ message: "Promo code already exists, choose another code" });
    }

    const promoCode = await PromoCodeModel.create({
      code,
      type: couponRequest.type,
      value: couponRequest.value,
      affiliate: affiliate._id,
      isActive: true,
      usedCount: 0,
      productRestrictions: [],
      categoryRestrictions: [],
      oneUsePerPhone: true,
    });

    couponRequest.promoCode = promoCode._id;
  }

  couponRequest.status = input.status;
  couponRequest.adminNote = input.adminNote ?? couponRequest.adminNote;
  await couponRequest.save();

  return res.json(await CouponRequestModel.findById(couponRequest._id).populate("affiliate", "-passwordHash").populate("promoCode").lean());
}));

// Server-Sent Events stream — admin dashboard listens for real-time order updates
// Token passed as query param because EventSource cannot set custom headers
router.get(
  "/admin/events",
  (req: import("express").Request, res: import("express").Response, next: import("express").NextFunction) => {
    // Accept token from query param for SSE (EventSource can't set headers)
    if (req.query.token && !req.headers.authorization) {
      req.headers.authorization = `Bearer ${String(req.query.token)}`;
    }
    next();
  },
  authMiddleware,
  permissionMiddleware("orders"),
  (req, res) => {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no"); // disable nginx buffering
    res.flushHeaders();
    res.write(": connected\n\n");
    addSseClient(res);
    // Heartbeat every 25s to keep connection alive through proxies
    const hb = setInterval(() => { try { res.write(": ping\n\n"); } catch { clearInterval(hb); } }, 25_000);
    req.on("close", () => clearInterval(hb));
  },
);

// ── Phone Blacklist ──────────────────────────────────────────────────────────
router.get("/admin/blacklist", authMiddleware, permissionMiddleware("orders"), asyncHandler(async (_req, res) => {
  return res.json(await PhoneBlacklistModel.find().sort({ createdAt: -1 }).lean());
}));

router.post("/admin/blacklist", authMiddleware, permissionMiddleware("orders"), asyncHandler(async (req, res) => {
  const input = z.object({
    phone: z.string().regex(/^(05|06|07)\d{8}$/, "رقم الهاتف يجب أن يبدأ بـ 05 أو 06 أو 07"),
    reason: z.string().max(200).optional(),
  }).parse(req.body);
  const existing = await PhoneBlacklistModel.findOne({ phone: input.phone });
  if (existing) return res.status(409).json({ message: "هذا الرقم محظور مسبقاً" });
  const entry = await PhoneBlacklistModel.create({ phone: input.phone, reason: input.reason || "" });
  return res.status(201).json(entry);
}));

router.delete("/admin/blacklist/:phone", authMiddleware, permissionMiddleware("orders"), asyncHandler(async (req, res) => {
  await PhoneBlacklistModel.deleteOne({ phone: req.params.phone });
  return res.json({ success: true });
}));

// ─── FINANCE: Expenses ────────────────────────────────────────────────────────

const expenseSchema = z.object({
  category: z.enum(["ADVERTISING", "SHIPPING", "RENT", "SALARY", "REPAIRS", "OTHER"]),
  description: z.string().min(1),
  amount: z.number().nonnegative(),
  date: z.string().optional(),
  notes: z.string().optional(),
});

router.get("/admin/expenses", authMiddleware, permissionMiddleware("dashboard"), asyncHandler(async (_req, res) => {
  return res.json(await ExpenseModel.find().sort({ date: -1 }).lean());
}));

router.post("/admin/expenses", authMiddleware, permissionMiddleware("dashboard"), asyncHandler(async (req, res) => {
  const input = expenseSchema.parse(req.body);
  const doc = await ExpenseModel.create({ ...input, date: input.date ? new Date(input.date) : new Date() });
  return res.status(201).json(doc);
}));

router.patch("/admin/expenses/:id", authMiddleware, permissionMiddleware("dashboard"), validateObjectId, asyncHandler(async (req, res) => {
  const input = expenseSchema.partial().parse(req.body);
  const doc = await ExpenseModel.findByIdAndUpdate(req.params.id, input, { new: true });
  if (!doc) return res.status(404).json({ message: "Not found" });
  return res.json(doc);
}));

router.delete("/admin/expenses/:id", authMiddleware, permissionMiddleware("dashboard"), validateObjectId, asyncHandler(async (req, res) => {
  await ExpenseModel.findByIdAndDelete(req.params.id);
  return res.json({ success: true });
}));

// ─── FINANCE: Debts ───────────────────────────────────────────────────────────

const debtCreateSchema = z.object({
  type: z.enum(["BORROWED", "LENT"]),
  personName: z.string().min(1),
  description: z.string().min(1),
  amount: z.number().nonnegative(),
  remainingAmount: z.number().nonnegative().optional(),
  isPaid: z.boolean().default(false),
  dueDate: z.string().optional(),
  notes: z.string().optional(),
});

router.get("/admin/debts", authMiddleware, permissionMiddleware("dashboard"), asyncHandler(async (_req, res) => {
  return res.json(await DebtModel.find().sort({ createdAt: -1 }).lean());
}));

router.post("/admin/debts", authMiddleware, permissionMiddleware("dashboard"), asyncHandler(async (req, res) => {
  const input = debtCreateSchema.parse(req.body);
  const doc = await DebtModel.create({
    ...input,
    remainingAmount: input.remainingAmount ?? input.amount,
    dueDate: input.dueDate ? new Date(input.dueDate) : undefined,
  });
  return res.status(201).json(doc);
}));

router.patch("/admin/debts/:id", authMiddleware, permissionMiddleware("dashboard"), validateObjectId, asyncHandler(async (req, res) => {
  const input = debtCreateSchema.partial().parse(req.body);
  const doc = await DebtModel.findByIdAndUpdate(req.params.id, input, { new: true });
  if (!doc) return res.status(404).json({ message: "Not found" });
  return res.json(doc);
}));

router.delete("/admin/debts/:id", authMiddleware, permissionMiddleware("dashboard"), validateObjectId, asyncHandler(async (req, res) => {
  await DebtModel.findByIdAndDelete(req.params.id);
  return res.json({ success: true });
}));

// Record a partial payment (installment) on a debt
router.post("/admin/debts/:id/payments", authMiddleware, permissionMiddleware("dashboard"), validateObjectId, asyncHandler(async (req, res) => {
  const input = z.object({
    amount: z.number().positive(),
    date: z.string().optional(),
    notes: z.string().optional(),
  }).parse(req.body);

  const debt = await DebtModel.findById(req.params.id);
  if (!debt) return res.status(404).json({ message: "Debt not found" });

  const payment = { amount: input.amount, date: input.date ? new Date(input.date) : new Date(), notes: input.notes };
  (debt.installments as unknown[]).push(payment);
  const currentRemaining = (debt.remainingAmount as number | undefined) ?? (debt.amount as number);
  debt.remainingAmount = Math.max(0, currentRemaining - input.amount);
  if ((debt.remainingAmount as number) <= 0) debt.isPaid = true;

  await debt.save();
  return res.json(debt);
}));

// ─── FINANCE: Stock Purchases ─────────────────────────────────────────────────

const stockPurchaseCreateSchema = z.object({
  description: z.string().min(1),
  supplier: z.string().optional(),
  quantity: z.number().int().positive(),
  unitCost: z.number().nonnegative(),
  totalCost: z.number().nonnegative(),
  date: z.string().optional(),
  notes: z.string().optional(),
  productId: z.string().optional(),
  fundedByRevenue: z.boolean().default(false),
});

router.get("/admin/stock-purchases", authMiddleware, permissionMiddleware("dashboard"), asyncHandler(async (_req, res) => {
  return res.json(await StockPurchaseModel.find().sort({ date: -1 }).populate("productId", "name").lean());
}));

router.post("/admin/stock-purchases", authMiddleware, permissionMiddleware("dashboard"), asyncHandler(async (req, res) => {
  const input = stockPurchaseCreateSchema.parse(req.body);
  const doc = await StockPurchaseModel.create({
    ...input,
    totalCost: input.totalCost || input.quantity * input.unitCost,
    date: input.date ? new Date(input.date) : new Date(),
  });
  return res.status(201).json(doc);
}));

router.patch("/admin/stock-purchases/:id", authMiddleware, permissionMiddleware("dashboard"), validateObjectId, asyncHandler(async (req, res) => {
  const input = stockPurchaseCreateSchema.partial().parse(req.body);
  const doc = await StockPurchaseModel.findByIdAndUpdate(req.params.id, input, { new: true });
  if (!doc) return res.status(404).json({ message: "Not found" });
  return res.json(doc);
}));

router.delete("/admin/stock-purchases/:id", authMiddleware, permissionMiddleware("dashboard"), validateObjectId, asyncHandler(async (req, res) => {
  await StockPurchaseModel.findByIdAndDelete(req.params.id);
  return res.json({ success: true });
}));

// ─── FINANCE: Store Sales ─────────────────────────────────────────────────────

const storeSaleCreateSchema = z.object({
  productName: z.string().min(1),
  quantity: z.number().int().positive().default(1),
  salePrice: z.number().nonnegative(),
  total: z.number().nonnegative(),
  notes: z.string().optional(),
  date: z.string().optional(),
  productId: z.string().optional(),
});

router.get("/admin/store-sales", authMiddleware, permissionMiddleware("dashboard"), asyncHandler(async (_req, res) => {
  return res.json(await StoreSaleModel.find().sort({ date: -1 }).lean());
}));

router.post("/admin/store-sales", authMiddleware, permissionMiddleware("dashboard"), asyncHandler(async (req, res) => {
  const input = storeSaleCreateSchema.parse(req.body);
  const productId = input.productId?.trim();
  let stockDeducted = false;
  if (productId) {
    await deductStoreSaleStock(productId, input.quantity);
    stockDeducted = true;
  }

  let doc;
  try {
    doc = await StoreSaleModel.create({
      ...input,
      productId: productId || undefined,
      total: input.total || input.quantity * input.salePrice,
      date: input.date ? new Date(input.date) : new Date(),
      stockDeducted,
    });
  } catch (error) {
    if (productId && stockDeducted) {
      await restoreStoreSaleStock(productId, input.quantity);
    }
    throw error;
  }

  return res.status(201).json(doc);
}));

router.patch("/admin/store-sales/:id", authMiddleware, permissionMiddleware("dashboard"), validateObjectId, asyncHandler(async (req, res) => {
  const prev = await StoreSaleModel.findById(req.params.id).lean();
  const input = storeSaleCreateSchema.partial().parse(req.body);
  const prevProductId = prev?.productId ? String(prev.productId) : "";
  const nextProductId = input.productId?.trim() ?? prevProductId;
  const prevQuantity = prev?.quantity as number | undefined;
  const nextQuantity = input.quantity ?? prevQuantity ?? 0;

  if (prev?.stockDeducted && prevProductId && (prevProductId !== nextProductId || nextQuantity !== prevQuantity)) {
    await restoreStoreSaleStock(prevProductId, prevQuantity ?? 0);
    if (nextProductId) {
      await deductStoreSaleStock(nextProductId, nextQuantity);
      input.productId = nextProductId;
      (input as typeof input & { stockDeducted: boolean }).stockDeducted = true;
    } else {
      (input as typeof input & { stockDeducted: boolean }).stockDeducted = false;
    }
  } else if (!prev?.stockDeducted && nextProductId && nextQuantity > 0) {
    await deductStoreSaleStock(nextProductId, nextQuantity);
    input.productId = nextProductId;
    (input as typeof input & { stockDeducted: boolean }).stockDeducted = true;
  }

  const doc = await StoreSaleModel.findByIdAndUpdate(req.params.id, input, { new: true });
  if (!doc) return res.status(404).json({ message: "Not found" });

  return res.json(doc);
}));

router.delete("/admin/store-sales/:id", authMiddleware, permissionMiddleware("dashboard"), validateObjectId, asyncHandler(async (req, res) => {
  const sale = await StoreSaleModel.findById(req.params.id).lean();
  await StoreSaleModel.findByIdAndDelete(req.params.id);

  if (sale?.productId && sale.stockDeducted) {
    await restoreStoreSaleStock(String(sale.productId), sale.quantity as number);
  }

  return res.json({ success: true });
}));

// ─── Send daily Telegram report now ──────────────────────────────────────────
router.post("/admin/send-daily-report", authMiddleware, roleMiddleware(["SUPER_ADMIN", "ADMIN"]), asyncHandler(async (_req, res) => {
  const { sendTelegramMessage } = await import("../../utils/telegram.js");
  const now = new Date();
  const dayStart = new Date(now); dayStart.setHours(0, 0, 0, 0);
  const [todayOrders, products, todayExpenses] = await Promise.all([
    OrderModel.find({ createdAt: { $gte: dayStart } }).lean(),
    ProductModel.find().select("name stock purchasePrice").lean(),
    ExpenseModel.find({ date: { $gte: dayStart } }).lean(),
  ]);

  const deliveredStatuses = new Set(["DELIVERED", "PICKED_UP"]);
  const cancelledStatuses = new Set(["CANCELLED", "RETURNED", "FAILED"]);
  const delivered = todayOrders.filter((o) => deliveredStatuses.has(o.status));
  const cancelled = todayOrders.filter((o) => cancelledStatuses.has(o.status));
  const revenue = delivered.reduce((s, o) => s + o.total, 0);
  const costMap = new Map(products.filter((p) => p.purchasePrice).map((p) => [String(p._id), p.purchasePrice as number]));
  const profit = delivered.reduce((sum, o) =>
    sum + o.items.reduce((s, item) => {
      const cost = costMap.get(String(item.productId));
      return s + (cost != null ? (item.unitPrice - cost) * (item.quantity ?? 1) : 0);
    }, 0), 0);
  const todayExpTotal = todayExpenses.reduce((s, e) => s + (e.amount as number), 0);
  const lowStock = products.filter((p) => (p.stock ?? 0) > 0 && (p.stock ?? 0) <= 3);

  const statusAr: Record<string, string> = {
    CONFIRMED: "مؤكد", PROCESSING: "جاري المعالجة", SHIPPED: "مشحون",
    DELIVERED: "مسلّم", PICKED_UP: "استلم", CANCELLED: "ملغي",
    RETURNED: "مرجوع", FAILED: "فاشل",
    PENDING_AI_CONFIRMATION: "في الانتظار", AWAITING_CALL_CONFIRMATION: "ينتظر تأكيد",
  };
  const statusCounts: Record<string, number> = {};
  for (const o of todayOrders) statusCounts[o.status] = (statusCounts[o.status] ?? 0) + 1;
  const statusLines = Object.entries(statusCounts).map(([s, c]) => `  • ${statusAr[s] ?? s}: ${c}`).join("\n");
  const fmt = (n: number) => n.toLocaleString("ar-DZ");

  const lines = [
    `📊 *تقرير اليوم — ${now.toLocaleDateString("ar-DZ")}*`,
    ``,
    `📦 إجمالي الطلبات: *${todayOrders.length}*`,
    statusLines,
    ``,
    `✅ مُسلَّم: *${delivered.length}*  |  ❌ ملغي/مرجوع: *${cancelled.length}*`,
    `💰 إيرادات: *${fmt(revenue)} دج*`,
  ];
  if (profit > 0) lines.push(`📈 ربح إجمالي: *${fmt(profit)} دج*`);
  if (todayExpTotal > 0) lines.push(`🔴 مصاريف اليوم: *${fmt(todayExpTotal)} دج*`);
  if (profit > 0 && todayExpTotal > 0) lines.push(`💎 صافي الربح: *${fmt(profit - todayExpTotal)} دج*`);
  if (lowStock.length > 0) {
    lines.push(`\n⚠️ *مخزون منخفض:*`);
    for (const p of lowStock.slice(0, 5)) lines.push(`  • ${(p.name as { ar?: string })?.ar ?? "?"}: ${p.stock} قطعة`);
  }

  await sendTelegramMessage(lines.join("\n"));
  return res.json({ success: true });
}));

export default router;
