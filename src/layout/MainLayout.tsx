import { CheckCircle2, CircleAlert } from "lucide-react";
import { Suspense } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { AnnouncementBar } from "@/components/AnnouncementBar";
import { WhatsAppFloat } from "@/components/WhatsAppFloat";
import { EarnMoneyFloat } from "@/components/EarnMoneyFloat";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { LoadingState } from "@/components/LoadingState";
import { useApp } from "@/hooks/useApp";

export function MainLayout() {
  const { toasts, dismissToast, language } = useApp();
  const location = useLocation();
  const isDashboard = location.pathname.startsWith("/gestion") || location.pathname.startsWith("/affiliate");

  const isProductDetail = /^\/products\/[^/]+/.test(location.pathname);
  const isCheckout = location.pathname.startsWith("/checkout");

  return (
    <div className="store-layout min-h-screen overflow-x-clip text-slate-900">
      {!isDashboard ? <AnnouncementBar language={language} /> : null}
      {!isDashboard ? <Header /> : null}
      <main className={`mx-auto min-h-[calc(100vh-160px)] max-w-7xl px-3 sm:px-6 lg:px-8 ${isProductDetail ? "py-2 sm:py-4" : "py-4 sm:py-8"}`}>
        <Suspense fallback={<LoadingState />}>
          <Outlet />
        </Suspense>
      </main>
      {!isDashboard && !isCheckout ? (
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-3 pb-3 sm:px-6 lg:px-8">
          <div className={isProductDetail ? "hidden lg:block" : undefined}><WhatsAppFloat /></div>
          <EarnMoneyFloat />
        </div>
      ) : null}
      {!isDashboard ? <Footer /> : null}
      <div className="store-toasts fixed bottom-4 end-4 z-50 max-w-[calc(100vw-2rem)] space-y-3">
        {toasts.map((toast) => (
          <button
            key={toast.id}
            onClick={() => dismissToast(toast.id)}
            className={`flex items-center gap-3 rounded-[1.5rem] px-4 py-3 text-sm font-medium text-white shadow-xl ${
              toast.tone === "error" ? "bg-rose-600" : "bg-slate-950"
            }`}
          >
            {toast.tone === "error" ? <CircleAlert className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
            <span>{toast.message}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
