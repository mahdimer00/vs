import { apiRequest, apiUpload, apiUploadMultiple } from "@/services/apiClient";

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, "") ?? "";

async function fetchBlob(path: string, token: string): Promise<Blob> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const text = await res.text();
    let msg = "Request failed";
    try { msg = (JSON.parse(text) as { message?: string }).message ?? msg; } catch { /* noop */ }
    throw new Error(msg);
  }
  return res.blob();
}
import type { AdminNotifications, AdminPermission, Affiliate, AnalyticsSummary, Banner, Brand, Category, Commission, CouponRequest, DashboardStats, Order, Product, PromoCode, SubAdmin, WebsiteSetting, Wilaya, WithdrawalRequest } from "@/types";

export const adminService = {
  getStats(token: string) {
    return apiRequest<DashboardStats>("/api/admin/stats", { token });
  },
  getWaStatus(token: string) {
    return apiRequest<{ connected: boolean; warmingUp?: boolean; pendingOtps?: number; error?: string }>("/api/admin/wa-status", { token });
  },
  async getOrders(token: string, skip = 0, limit = 100) {
    const result = await apiRequest<{ orders: Order[]; total: number } | Order[]>(
      `/api/admin/orders?skip=${skip}&limit=${limit}`,
      { token },
    );
    // Handle both old array response and new paginated response
    if (Array.isArray(result)) return { orders: result, total: result.length };
    return result;
  },
  updateOrderStatus(token: string, orderId: string, status: string, cancellationReason?: string) {
    return apiRequest<Order>(`/api/admin/orders/${orderId}/status`, {
      method: "PATCH",
      token,
      body: JSON.stringify({ status, ...(cancellationReason ? { cancellationReason } : {}) }),
    });
  },
  sendDailyReport(token: string) {
    return apiRequest<{ success: boolean }>("/api/admin/send-daily-report", { method: "POST", token });
  },
  updateOrder(token: string, orderId: string, payload: Record<string, unknown>) {
    return apiRequest<Order>(`/api/admin/orders/${orderId}`, {
      method: "PATCH",
      token,
      body: JSON.stringify(payload),
    });
  },
  deleteOrder(token: string, orderId: string) {
    return apiRequest<{ success: boolean }>(`/api/admin/orders/${orderId}`, { method: "DELETE", token });
  },
  getZRStatus(token: string) {
    return apiRequest<{ configured: boolean; webhookUrl: string; webhooks: Array<{ id: string; url: string }> }>("/api/admin/zr/status", { token });
  },
  createZRParcel(token: string, orderId: string) {
    return apiRequest<{ parcelId: string; trackingNumber: string }>(`/api/admin/orders/${orderId}/zr-parcel`, { method: "POST", token });
  },
  registerZRWebhook(token: string, url: string) {
    return apiRequest<{ id: string; url: string }>("/api/admin/zr/webhook", { method: "POST", token, body: JSON.stringify({ url }) });
  },
  getZRParcelHistory(token: string, orderId: string) {
    return apiRequest<Array<{ state: string; stateAr: string; date: string }>>(`/api/admin/orders/${orderId}/zr-history`, { token });
  },
  syncZRParcelStatus(token: string, orderId: string) {
    return apiRequest<{ zrState: string; orderStatus: string }>(`/api/admin/orders/${orderId}/zr-sync`, { method: "POST", token });
  },
  setZRParcelState(token: string, orderId: string, stateId: string) {
    return apiRequest<{ ok: boolean; stateLabel: string }>(`/api/admin/orders/${orderId}/zr-set-state`, { method: "POST", token, body: JSON.stringify({ stateId }) });
  },
  getZRStates(token: string) {
    return apiRequest<Array<{ id: string; name: string; label: string; labelFr: string }>>("/api/admin/zr/states", { token });
  },
  cancelZRParcel(token: string, orderId: string) {
    return apiRequest<{ ok: boolean }>(`/api/admin/orders/${orderId}/zr-cancel`, { method: "POST", token });
  },
  saveOrderNote(token: string, orderId: string, note: string) {
    return apiRequest<{ ok: boolean }>(`/api/admin/orders/${orderId}/note`, { method: "PATCH", token, body: JSON.stringify({ note }) });
  },
  printBulkZRLabels(token: string, orderIds: string[]) {
    return apiRequest<Blob>("/api/admin/zr/bulk-labels", { method: "POST", token, body: JSON.stringify({ orderIds }) });
  },
  sendLabelToTelegram(token: string, orderId: string) {
    return apiRequest<{ success: boolean }>(`/api/admin/orders/${orderId}/label-telegram`, { method: "POST", token });
  },
  downloadLabel(token: string, orderId: string) {
    return fetchBlob(`/api/admin/orders/${orderId}/label`, token);
  },
  uploadImage(token: string, file: File) {
    return apiUpload<{ url: string; filename: string }>("/api/admin/uploads", file, token);
  },
  uploadImages(token: string, files: File[]) {
    return apiUploadMultiple<{ urls: string[] }>("/api/admin/uploads/bulk", files, token);
  },
  getProducts(token: string) {
    return apiRequest<Product[]>("/api/admin/products", { token });
  },
  createProduct(token: string, payload: Record<string, unknown>) {
    return apiRequest<Product>("/api/admin/products", {
      method: "POST",
      token,
      body: JSON.stringify(payload),
    });
  },
  updateProduct(token: string, id: string, payload: Record<string, unknown>) {
    return apiRequest<Product>(`/api/admin/products/${id}`, {
      method: "PATCH",
      token,
      body: JSON.stringify(payload),
    });
  },
  deleteProduct(token: string, id: string) {
    return apiRequest<{ success: boolean }>(`/api/admin/products/${id}`, { method: "DELETE", token });
  },
  getCategories() {
    return apiRequest<Category[]>("/api/categories");
  },
  createCategory(token: string, payload: Partial<Category>) {
    return apiRequest<Category>("/api/admin/categories", {
      method: "POST",
      token,
      body: JSON.stringify(payload),
    });
  },
  updateCategory(token: string, id: string, payload: Partial<Category>) {
    return apiRequest<Category>(`/api/admin/categories/${id}`, {
      method: "PATCH",
      token,
      body: JSON.stringify(payload),
    });
  },
  deleteCategory(token: string, id: string) {
    return apiRequest<{ success: boolean }>(`/api/admin/categories/${id}`, { method: "DELETE", token });
  },
  getBrands() {
    return apiRequest<Brand[]>("/api/brands");
  },
  getBanners(token: string) {
    return apiRequest<Banner[]>("/api/admin/banners", { token });
  },
  createBanner(token: string, payload: Partial<Banner>) {
    return apiRequest<Banner>("/api/admin/banners", {
      method: "POST",
      token,
      body: JSON.stringify(payload),
    });
  },
  updateBanner(token: string, id: string, payload: Partial<Banner>) {
    return apiRequest<Banner>(`/api/admin/banners/${id}`, {
      method: "PATCH",
      token,
      body: JSON.stringify(payload),
    });
  },
  deleteBanner(token: string, id: string) {
    return apiRequest<{ success: boolean }>(`/api/admin/banners/${id}`, { method: "DELETE", token });
  },
  createBrand(token: string, payload: Partial<Brand>) {
    return apiRequest<Brand>("/api/admin/brands", {
      method: "POST",
      token,
      body: JSON.stringify(payload),
    });
  },
  updateBrand(token: string, id: string, payload: Partial<Brand>) {
    return apiRequest<Brand>(`/api/admin/brands/${id}`, {
      method: "PATCH",
      token,
      body: JSON.stringify(payload),
    });
  },
  deleteBrand(token: string, id: string) {
    return apiRequest<{ success: boolean }>(`/api/admin/brands/${id}`, { method: "DELETE", token });
  },
  getPromoCodes(token: string) {
    return apiRequest<PromoCode[]>("/api/admin/promo-codes", { token });
  },
  createPromoCode(token: string, payload: Partial<PromoCode>) {
    return apiRequest<PromoCode>("/api/admin/promo-codes", {
      method: "POST",
      token,
      body: JSON.stringify(payload),
    });
  },
  updatePromoCode(token: string, id: string, payload: Partial<PromoCode>) {
    return apiRequest<PromoCode>(`/api/admin/promo-codes/${id}`, {
      method: "PATCH",
      token,
      body: JSON.stringify(payload),
    });
  },
  deletePromoCode(token: string, id: string) {
    return apiRequest<{ success: boolean }>(`/api/admin/promo-codes/${id}`, { method: "DELETE", token });
  },
  getAffiliates(token: string) {
    return apiRequest<Affiliate[]>("/api/admin/affiliates", { token });
  },
  notifyAffiliatesCommissionUpdate(token: string) {
    return apiRequest<{ sent: number; failed: number; total: number }>("/api/admin/affiliates/notify-commission-update", {
      method: "POST",
      token,
    });
  },
  updateAffiliate(token: string, id: string, payload: Partial<Affiliate>) {
    return apiRequest<Affiliate>(`/api/admin/affiliates/${id}`, {
      method: "PATCH",
      token,
      body: JSON.stringify(payload),
    });
  },
  getCommissions(token: string) {
    return apiRequest<Commission[]>("/api/admin/commissions", { token });
  },
  approveCommission(token: string, id: string) {
    return apiRequest<Commission>(`/api/admin/commissions/${id}/approve`, {
      method: "PATCH",
      token,
    });
  },
  markCommissionPaid(token: string, id: string) {
    return apiRequest<Commission>(`/api/admin/commissions/${id}/pay`, {
      method: "PATCH",
      token,
    });
  },
  getSettings(token: string) {
    return apiRequest<WebsiteSetting>("/api/admin/settings", { token });
  },
  getBlacklist(token: string) {
    return apiRequest<Array<{ _id: string; phone: string; reason: string; createdAt: string }>>("/api/admin/blacklist", { token });
  },
  addToBlacklist(token: string, phone: string, reason?: string) {
    return apiRequest<{ phone: string }>("/api/admin/blacklist", { method: "POST", token, body: JSON.stringify({ phone, reason }) });
  },
  removeFromBlacklist(token: string, phone: string) {
    return apiRequest<{ success: boolean }>(`/api/admin/blacklist/${phone}`, { method: "DELETE", token });
  },
  updateSettings(token: string, payload: Partial<WebsiteSetting>) {
    return apiRequest<WebsiteSetting>("/api/admin/settings", {
      method: "PATCH",
      token,
      body: JSON.stringify(payload),
    });
  },
  getWithdrawals(token: string) {
    return apiRequest<WithdrawalRequest[]>("/api/admin/withdrawals", { token });
  },
  updateWithdrawal(token: string, id: string, status: WithdrawalRequest["status"], voucher?: { voucherCode: string; voucherPin: string }) {
    return apiRequest<WithdrawalRequest>(`/api/admin/withdrawals/${id}`, {
      method: "PATCH",
      token,
      body: JSON.stringify({ status, ...voucher }),
    });
  },
  getWilayas() {
    return apiRequest<Wilaya[]>("/api/shipping/wilayas");
  },
  updateWilaya(token: string, wilayaId: string, payload: Partial<Wilaya>) {
    return apiRequest<Wilaya>(`/api/admin/shipping/${wilayaId}`, {
      method: "PATCH",
      token,
      body: JSON.stringify(payload),
    });
  },
  getNotifications(token: string) {
    return apiRequest<AdminNotifications>("/api/admin/notifications", { token });
  },
  getCouponRequests(token: string) {
    return apiRequest<CouponRequest[]>("/api/admin/coupon-requests", { token });
  },
  updateCouponRequest(token: string, id: string, payload: { status: CouponRequest["status"]; adminNote?: string; code?: string }) {
    return apiRequest<CouponRequest>(`/api/admin/coupon-requests/${id}`, {
      method: "PATCH",
      token,
      body: JSON.stringify(payload),
    });
  },
  getAdmins(token: string) {
    return apiRequest<SubAdmin[]>("/api/admin/admins", { token });
  },
  createAdmin(token: string, payload: { name: string; email: string; password: string; permissions: AdminPermission[] }) {
    return apiRequest<SubAdmin>("/api/admin/admins", {
      method: "POST",
      token,
      body: JSON.stringify(payload),
    });
  },
  updateAdmin(token: string, id: string, payload: { name?: string; password?: string; permissions?: AdminPermission[]; isActive?: boolean }) {
    return apiRequest<SubAdmin>(`/api/admin/admins/${id}`, {
      method: "PATCH",
      token,
      body: JSON.stringify(payload),
    });
  },
  deleteAdmin(token: string, id: string) {
    return apiRequest<{ success: boolean }>(`/api/admin/admins/${id}`, { method: "DELETE", token });
  },
  getAnalytics(token: string, period: string, from?: string, to?: string) {
    return apiRequest<AnalyticsSummary>("/api/admin/analytics", {
      token,
      query: { period, from, to },
    });
  },
  bulkReadyToShip(token: string, orderIds: string[]) {
    return apiRequest<{ succeeded: string[]; failed: string[] }>("/api/admin/orders/zr-bulk-ready", {
      method: "POST",
      token,
      body: JSON.stringify({ orderIds }),
    });
  },
  getCustomers(token: string) {
    return apiRequest<Array<{ _id: string; phone: string; fullName: string; orderCount: number; totalSpent: number; lastOrderDate: string; statuses: string[] }>>("/api/admin/customers", { token });
  },
  // Finance
  getExpenses(token: string) { return apiRequest<import("@/types").Expense[]>("/api/admin/expenses", { token }); },
  createExpense(token: string, payload: Partial<import("@/types").Expense>) {
    return apiRequest<import("@/types").Expense>("/api/admin/expenses", { method: "POST", token, body: JSON.stringify(payload) });
  },
  updateExpense(token: string, id: string, payload: Partial<import("@/types").Expense>) {
    return apiRequest<import("@/types").Expense>(`/api/admin/expenses/${id}`, { method: "PATCH", token, body: JSON.stringify(payload) });
  },
  deleteExpense(token: string, id: string) { return apiRequest<{ success: boolean }>(`/api/admin/expenses/${id}`, { method: "DELETE", token }); },

  getDebts(token: string) { return apiRequest<import("@/types").Debt[]>("/api/admin/debts", { token }); },
  createDebt(token: string, payload: Partial<import("@/types").Debt>) {
    return apiRequest<import("@/types").Debt>("/api/admin/debts", { method: "POST", token, body: JSON.stringify(payload) });
  },
  updateDebt(token: string, id: string, payload: Partial<import("@/types").Debt>) {
    return apiRequest<import("@/types").Debt>(`/api/admin/debts/${id}`, { method: "PATCH", token, body: JSON.stringify(payload) });
  },
  deleteDebt(token: string, id: string) { return apiRequest<{ success: boolean }>(`/api/admin/debts/${id}`, { method: "DELETE", token }); },
  addDebtPayment(token: string, id: string, payload: { amount: number; date?: string; notes?: string }) {
    return apiRequest<import("@/types").Debt>(`/api/admin/debts/${id}/payments`, { method: "POST", token, body: JSON.stringify(payload) });
  },

  getStockPurchases(token: string) { return apiRequest<import("@/types").StockPurchase[]>("/api/admin/stock-purchases", { token }); },
  createStockPurchase(token: string, payload: Partial<import("@/types").StockPurchase>) {
    return apiRequest<import("@/types").StockPurchase>("/api/admin/stock-purchases", { method: "POST", token, body: JSON.stringify(payload) });
  },
  updateStockPurchase(token: string, id: string, payload: Partial<import("@/types").StockPurchase>) {
    return apiRequest<import("@/types").StockPurchase>(`/api/admin/stock-purchases/${id}`, { method: "PATCH", token, body: JSON.stringify(payload) });
  },
  deleteStockPurchase(token: string, id: string) { return apiRequest<{ success: boolean }>(`/api/admin/stock-purchases/${id}`, { method: "DELETE", token }); },

  getStoreSales(token: string) { return apiRequest<import("@/types").StoreSale[]>("/api/admin/store-sales", { token }); },
  createStoreSale(token: string, payload: Partial<import("@/types").StoreSale>) {
    return apiRequest<import("@/types").StoreSale>("/api/admin/store-sales", { method: "POST", token, body: JSON.stringify(payload) });
  },
  updateStoreSale(token: string, id: string, payload: Partial<import("@/types").StoreSale>) {
    return apiRequest<import("@/types").StoreSale>(`/api/admin/store-sales/${id}`, { method: "PATCH", token, body: JSON.stringify(payload) });
  },
  deleteStoreSale(token: string, id: string) { return apiRequest<{ success: boolean }>(`/api/admin/store-sales/${id}`, { method: "DELETE", token }); },
};
