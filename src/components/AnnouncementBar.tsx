import { Banknote, Eye, Truck } from "lucide-react";
import { useEffect, useState } from "react";

const MESSAGES = [
  { icon: Banknote, ar: "الدفع عند الاستلام", fr: "Paiement à la livraison", en: "Pay on delivery" },
  { icon: Eye, ar: "معاينة الجهاز قبل الدفع", fr: "Inspection avant paiement", en: "Inspect before you pay" },
  { icon: Truck, ar: "توصيل إلى 58 ولاية خلال 2–5 أيام عمل", fr: "58 wilayas · 2–5 jours ouvrables", en: "58 wilayas · 2–5 business days" },
];

export function AnnouncementBar({ language }: { language: string }) {
  const [idx, setIdx] = useState(0);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = setInterval(() => {
      setVisible(false);
      setTimeout(() => {
        setIdx((i) => (i + 1) % MESSAGES.length);
        setVisible(true);
      }, 300);
    }, 4000);
    return () => clearInterval(timer);
  }, []);

  const msg = MESSAGES[idx];
  const Icon = msg.icon;
  const text = language === "fr" ? msg.fr : language === "en" ? msg.en : msg.ar;

  return (
    <div className="bg-slate-950 py-1 text-center text-xs font-semibold text-white">
      <div
        className="mx-auto flex max-w-7xl items-center justify-center gap-2 px-4 transition-opacity duration-300"
        style={{ opacity: visible ? 1 : 0 }}
      >
        <Icon className="h-3.5 w-3.5 shrink-0 text-teal-400" />
        <span className="text-slate-200">{text}</span>
      </div>
    </div>
  );
}
