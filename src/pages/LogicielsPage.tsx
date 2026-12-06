import { BarChart3, CalendarClock, Check, CheckCircle2, ClipboardList, Cloud, Database, FileText, LockKeyhole, MessageCircle, MonitorSmartphone, PackageCheck, Printer, ReceiptText, Send, Settings, ShieldCheck, Store, Utensils, UsersRound } from "lucide-react";
import { useMemo, useState } from "react";
import { Seo } from "@/components/Seo";
import { useApp } from "@/hooks/useApp";
import { softwareService } from "@/services/software.service";

const moduleOptions = [
  "Caisse",
  "Tickets cuisine",
  "Menu et prix",
  "Stock",
  "Livraison",
  "Tables",
  "Employes",
  "Rapports",
  "Sauvegarde",
];

const activityOptions = ["Fast Food", "Restaurant", "Cafe", "Pizzeria", "Boulangerie", "Magasin", "Services", "Autre"];

const workflowSteps = [
  { icon: ClipboardList, title: "1. Commander", text: "اختيار المنتجات بسرعة: tacos, pizza, burger, boissons..." },
  { icon: Printer, title: "2. Imprimer", text: "طباعة ticket للزبون أو للمطبخ حسب طريقة عملك." },
  { icon: BarChart3, title: "3. Suivre", text: "معرفة مبيعات اليوم، أكثر منتج مطلوب، والربح التقريبي." },
];

const modules = [
  { icon: ReceiptText, title: "Caisse", text: "بيع سريع، remise، annulation، طرق دفع، وticket واضح." },
  { icon: Utensils, title: "Cuisine", text: "إرسال الطلبات للمطبخ أو طباعة ticket تحضير." },
  { icon: PackageCheck, title: "Stock", text: "متابعة المواد والمنتجات الناقصة حسب احتياج النشاط." },
  { icon: UsersRound, title: "Employes", text: "حسابات للعمال وصلاحيات حتى لا يضيع التحكم." },
  { icon: Database, title: "Sauvegarde", text: "تنظيم البيانات حتى لا تضيع المبيعات والمنتجات." },
  { icon: FileText, title: "Rapports", text: "تقارير يومية وشهرية تساعد صاحب المشروع يفهم الخدمة." },
];

const businessTypes = [
  { icon: Utensils, title: "Fast Food", text: "كاشير سريع للطلبات المتكررة والوجبات.", active: true },
  { icon: Store, title: "Magasin", text: "مبيعات، مخزون، فواتير وزبائن.", active: false },
  { icon: CalendarClock, title: "Services", text: "مواعيد، دفعات، عملاء وتقارير.", active: false },
];

export function LogicielsPage() {
  const { pushToast, siteSettings } = useApp();
  const [form, setForm] = useState({
    name: "",
    phone: "",
    wilaya: "",
    businessType: "Fast Food",
    currentMethod: "",
    cashiers: "",
    printer: "",
    installType: "",
    budget: "",
    urgency: "",
    notes: "",
  });
  const [selectedModules, setSelectedModules] = useState<string[]>(["Caisse", "Tickets cuisine", "Rapports"]);
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");

  const cleanPhone = form.phone.replace(/\D/g, "");
  const canSubmit = cleanPhone.length >= 9 && status !== "sending";
  const whatsappDigits = siteSettings?.whatsapp?.replace(/\D/g, "") ?? "";
  const normalizedWhatsapp = whatsappDigits.startsWith("213")
    ? whatsappDigits
    : whatsappDigits.startsWith("0")
      ? `213${whatsappDigits.slice(1)}`
      : whatsappDigits;

  const selectedSummary = useMemo(() => selectedModules.join(", "), [selectedModules]);

  const update = (patch: Partial<typeof form>) => {
    setStatus("idle");
    setForm((current) => ({ ...current, ...patch }));
  };

  const toggleModule = (module: string) => {
    setStatus("idle");
    setSelectedModules((current) =>
      current.includes(module)
        ? current.filter((item) => item !== module)
        : [...current, module],
    );
  };

  const resetForm = () => {
    setForm({
      name: "",
      phone: "",
      wilaya: "",
      businessType: "Fast Food",
      currentMethod: "",
      cashiers: "",
      printer: "",
      installType: "",
      budget: "",
      urgency: "",
      notes: "",
    });
    setSelectedModules(["Caisse", "Tickets cuisine", "Rapports"]);
  };

  const submit = async () => {
    if (!canSubmit) {
      pushToast("أدخل رقم الهاتف حتى نتواصل معك", "error");
      return;
    }

    setStatus("sending");
    try {
      await softwareService.requestSoftware({
        name: form.name,
        phone: form.phone.trim(),
        wilaya: form.wilaya,
        businessType: form.businessType,
        softwareNeed: selectedSummary || "Logiciel de gestion",
        devices: form.cashiers,
        printer: form.printer,
        budget: form.budget,
        notes: [
          form.currentMethod ? `طريقة العمل الحالية: ${form.currentMethod}` : "",
          form.installType ? `نوع التنصيب: ${form.installType}` : "",
          form.urgency ? `الوقت المناسب: ${form.urgency}` : "",
          form.notes.trim(),
        ].filter(Boolean).join(" | "),
      });
      setStatus("sent");
      resetForm();
      pushToast("تم إرسال طلب logiciel", "success");
    } catch {
      setStatus("error");
      pushToast("لم يتم إرسال الطلب، حاول مرة أخرى", "error");
    }
  };

  const field = "h-12 w-full rounded-2xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-orange-400 focus:ring-2 focus:ring-orange-100";
  const select = `${field} appearance-none`;

  return (
    <div className="space-y-6">
      <Seo
        title="Logiciels de gestion et caisse"
        description="Logiciels de caisse et gestion pour fast food, restaurants, magasins et services en Algerie: tickets, stock, rapports, installation et support."
        path="/logiciels"
        keywords="logiciel caisse algerie, logiciel fast food, logiciel restaurant, برنامج كاشير, برامج تسيير, gestion magasin"
        jsonLd={{
          "@context": "https://schema.org",
          "@type": "Service",
          name: "Logiciels de gestion Visa Store",
          serviceType: "Logiciel de caisse et gestion",
          areaServed: { "@type": "Country", name: "Algeria" },
          provider: { "@type": "Organization", name: siteSettings?.storeName || "Visa Store" },
        }}
      />

      <section className="overflow-hidden rounded-[2rem] bg-slate-950 text-white shadow-sm">
        <div className="grid gap-0 lg:grid-cols-[0.95fr_1.05fr]">
          <div className="p-6 sm:p-8 lg:p-10">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-black text-orange-200">
              <Settings className="h-3.5 w-3.5" />
              Logiciels de gestion
            </div>
            <h1 className="mt-5 max-w-2xl text-3xl font-black leading-tight sm:text-4xl lg:text-5xl">
              برنامج كاشير وتسيير يخدم نشاطك اليومي
            </h1>
            <p className="mt-4 max-w-xl text-sm font-semibold leading-8 text-slate-200">
              هذه الصفحة للبرامج فقط: caisse, tickets, stock, rapports, employes. نبدأ بـ Fast Food و Restaurant ثم نضيف niches أخرى تدريجياً بدون خلطها مع صفحة الحواسيب.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a href="#software-request" className="inline-flex h-12 items-center justify-center rounded-2xl bg-orange-500 px-5 text-sm font-black text-white transition hover:bg-orange-400">
                اطلب logiciel مناسب
              </a>
              {normalizedWhatsapp ? (
                <a
                  href={`https://wa.me/${normalizedWhatsapp}?text=${encodeURIComponent("مرحبا، أريد logiciel caisse / gestion لنشاطي.")}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-12 items-center gap-2 rounded-2xl border border-white/15 bg-white/10 px-5 text-sm font-black text-white transition hover:bg-white/15"
                >
                  <MessageCircle className="h-4 w-4" />
                  واتساب
                </a>
              ) : null}
            </div>
            <div className="mt-6 grid gap-2 text-sm font-bold text-slate-200 sm:grid-cols-3">
              {["بدون تعقيد", "تنصيب ومتابعة", "مناسب للمحل"].map((item) => (
                <div key={item} className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-3 py-2">
                  <Check className="h-4 w-4 text-orange-300" />
                  {item}
                </div>
              ))}
            </div>
          </div>

          <div className="border-t border-white/10 bg-white/[0.04] p-5 sm:p-6 lg:border-s lg:border-t-0">
            <div className="rounded-[1.5rem] border border-white/10 bg-white p-4 text-slate-950 shadow-xl">
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <div className="text-xs font-black uppercase text-orange-600">Interface caisse</div>
                  <div className="mt-1 text-lg font-black">Commande fast food</div>
                </div>
                <MonitorSmartphone className="h-8 w-8 text-slate-900" />
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2">
                {[
                  ["Tacos", "450 DA"],
                  ["Pizza", "700 DA"],
                  ["Burger", "500 DA"],
                  ["Boisson", "120 DA"],
                ].map(([item, price]) => (
                  <button key={item} type="button" className="rounded-2xl bg-slate-50 px-3 py-4 text-start transition hover:bg-orange-50">
                    <div className="font-black">{item}</div>
                    <div className="mt-1 text-xs font-black text-orange-600">{price}</div>
                  </button>
                ))}
              </div>
              <div className="mt-4 grid gap-2 rounded-2xl bg-slate-950 p-3 text-white">
                <div className="flex items-center justify-between text-sm font-bold">
                  <span>Ticket #128</span>
                  <span>1,770 DA</span>
                </div>
                <div className="flex gap-2">
                  <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-black">Print cuisine</span>
                  <span className="rounded-full bg-orange-500 px-3 py-1 text-xs font-black">Encaisser</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-3 md:grid-cols-3">
        {workflowSteps.map((step) => (
          <div key={step.title} className="rounded-[1.5rem] border border-slate-200 bg-white p-5 shadow-sm">
            <step.icon className="h-5 w-5 text-orange-600" />
            <div className="mt-3 text-lg font-black text-slate-950">{step.title}</div>
            <p className="mt-2 text-sm font-semibold leading-7 text-slate-500">{step.text}</p>
          </div>
        ))}
      </section>

      <section className="rounded-[2rem] border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="text-xs font-black uppercase tracking-[0.24em] text-orange-600">Modules logiciel</div>
            <h2 className="mt-2 text-2xl font-black text-slate-950">ما الذي يمكن أن يحتويه النظام؟</h2>
          </div>
          <div className="rounded-full bg-slate-100 px-3 py-1 text-xs font-black text-slate-500">قابل للتخصيص حسب النشاط</div>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {modules.map((module) => (
            <div key={module.title} className="rounded-[1.25rem] border border-slate-100 bg-slate-50/80 p-4">
              <module.icon className="h-5 w-5 text-orange-600" />
              <div className="mt-3 font-black text-slate-950">{module.title}</div>
              <p className="mt-2 text-sm font-semibold leading-7 text-slate-500">{module.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-3 md:grid-cols-3">
        {businessTypes.map((business) => (
          <div key={business.title} className="rounded-[1.5rem] border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div className="grid h-11 w-11 place-items-center rounded-2xl bg-orange-50 text-orange-600">
                <business.icon className="h-5 w-5" />
              </div>
              <span className={`rounded-full px-3 py-1 text-xs font-black ${business.active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                {business.active ? "متوفر الآن" : "نضيفه حسب الطلب"}
              </span>
            </div>
            <h3 className="mt-4 text-lg font-black text-slate-950">{business.title}</h3>
            <p className="mt-2 text-sm font-semibold leading-7 text-slate-500">{business.text}</p>
          </div>
        ))}
      </section>

      <section className="grid gap-3 md:grid-cols-3">
        {[
          { icon: Cloud, title: "Local أو Cloud", text: "نختار طريقة مناسبة حسب الإنترنت وطبيعة العمل." },
          { icon: LockKeyhole, title: "صلاحيات", text: "حسابات للمالك والعمال لتقليل الأخطاء." },
          { icon: ShieldCheck, title: "شرح ومتابعة", text: "الهدف أن العامل يستعمل النظام بسهولة من أول يوم." },
        ].map((item) => (
          <div key={item.title} className="rounded-[1.5rem] border border-slate-200 bg-white p-5 shadow-sm">
            <item.icon className="h-5 w-5 text-orange-600" />
            <div className="mt-3 font-black text-slate-950">{item.title}</div>
            <p className="mt-2 text-sm font-semibold leading-7 text-slate-500">{item.text}</p>
          </div>
        ))}
      </section>

      <section id="software-request" className="overflow-hidden rounded-[2rem] border border-orange-200 bg-gradient-to-br from-white via-orange-50/60 to-slate-50 shadow-sm">
        <div className="grid gap-0 lg:grid-cols-[0.82fr_1.18fr]">
          <div className="border-b border-orange-100 p-5 sm:p-6 lg:border-b-0 lg:border-e">
            <div className="inline-flex items-center gap-2 rounded-full bg-slate-950 px-3 py-1 text-xs font-black text-white">
              <Send className="h-3.5 w-3.5 text-orange-300" />
              Demande logiciel
            </div>
            <h2 className="mt-4 text-2xl font-black leading-tight text-slate-950 sm:text-3xl">أرسل طريقة عمل نشاطك</h2>
            <p className="mt-2 text-sm font-semibold leading-7 text-slate-600">
              لا تحتاج تعرف اسم البرنامج. اكتب نوع النشاط وكيف تبيع الآن، ونحن نقترح modules المناسبة: caisse, tickets, stock, rapports.
            </p>
            <div className="mt-4 rounded-2xl bg-white/80 p-4 text-sm font-bold leading-7 text-slate-600 ring-1 ring-orange-100">
              هذه ليست صفحة حواسيب. هنا نأخذ طلب logiciel ونرجع لك باقتراح مناسب لطريقة خدمتك.
            </div>
          </div>

          <div className="p-4 sm:p-5">
            {status === "sent" ? (
              <div className="grid min-h-64 place-items-center rounded-[1.5rem] border border-emerald-200 bg-emerald-50 px-5 py-8 text-center">
                <div>
                  <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
                  <div className="mt-3 text-xl font-black text-emerald-950">تم إرسال طلب logiciel</div>
                  <p className="mt-2 text-sm font-semibold leading-7 text-emerald-700">سنراجع النشاط والـ modules المطلوبة ونتواصل معك.</p>
                </div>
              </div>
            ) : (
              <div className="grid gap-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <input className={field} value={form.name} onChange={(event) => update({ name: event.target.value })} placeholder="اسمك أو اسم المحل (اختياري)" />
                  <input className={field} value={form.phone} onChange={(event) => update({ phone: event.target.value })} placeholder="رقم الهاتف / واتساب" inputMode="tel" />
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <input className={field} value={form.wilaya} onChange={(event) => update({ wilaya: event.target.value })} placeholder="الولاية" />
                  <select className={select} value={form.businessType} onChange={(event) => update({ businessType: event.target.value })}>
                    {activityOptions.map((value) => <option key={value} value={value}>{value}</option>)}
                  </select>
                  <select className={select} value={form.currentMethod} onChange={(event) => update({ currentMethod: event.target.value })}>
                    <option value="">كيف تخدم الآن؟</option>
                    {["كراس / papier", "Excel", "برنامج قديم", "بدون نظام", "نفتح محل جديد"].map((value) => <option key={value} value={value}>{value}</option>)}
                  </select>
                </div>

                <div className="rounded-[1.25rem] border border-slate-200 bg-white p-3">
                  <div className="mb-2 text-xs font-black text-slate-500">اختر modules المطلوبة</div>
                  <div className="flex flex-wrap gap-2">
                    {moduleOptions.map((module) => {
                      const selected = selectedModules.includes(module);
                      return (
                        <button
                          key={module}
                          type="button"
                          onClick={() => toggleModule(module)}
                          className={`rounded-full px-3 py-2 text-xs font-black transition ${selected ? "bg-slate-950 text-white" : "bg-slate-100 text-slate-600 hover:bg-orange-100 hover:text-orange-700"}`}
                        >
                          {module}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <select className={select} value={form.cashiers} onChange={(event) => update({ cashiers: event.target.value })}>
                    <option value="">عدد نقاط البيع</option>
                    {["Caisse واحدة", "Caisse + cuisine", "عدة caisses", "لم أحدد بعد"].map((value) => <option key={value} value={value}>{value}</option>)}
                  </select>
                  <select className={select} value={form.printer} onChange={(event) => update({ printer: event.target.value })}>
                    <option value="">طابعة ticket</option>
                    {["عندي طابعة", "أحتاج طابعة", "طابعة للزبون والمطبخ", "لا أعرف"].map((value) => <option key={value} value={value}>{value}</option>)}
                  </select>
                  <select className={select} value={form.installType} onChange={(event) => update({ installType: event.target.value })}>
                    <option value="">طريقة التشغيل</option>
                    {["على حاسوب في المحل", "Cloud / online", "حاسوب + هاتف", "لا أعرف"].map((value) => <option key={value} value={value}>{value}</option>)}
                  </select>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <input className={field} value={form.budget} onChange={(event) => update({ budget: event.target.value })} placeholder="Budget تقريبي إن وجد" inputMode="numeric" />
                  <select className={select} value={form.urgency} onChange={(event) => update({ urgency: event.target.value })}>
                    <option value="">متى تحتاجه؟</option>
                    {["هذا الأسبوع", "هذا الشهر", "بعد فتح المحل", "فقط أريد معلومات"].map((value) => <option key={value} value={value}>{value}</option>)}
                  </select>
                </div>
                <textarea className={`${field} min-h-24 resize-none py-3`} value={form.notes} onChange={(event) => update({ notes: event.target.value })} placeholder="ملاحظات: نوع menu، هل عندك livraison، هل تحتاج stock، عدد العمال، المشاكل الحالية..." />
                {status === "error" ? <p className="text-xs font-bold text-rose-600">حدث خطأ، حاول مرة أخرى.</p> : null}
                <button
                  type="button"
                  onClick={submit}
                  disabled={!canSubmit}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-orange-500 px-5 text-sm font-black text-white shadow-sm transition hover:bg-orange-400 disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                  <Send className="h-4 w-4" />
                  {status === "sending" ? "جار الإرسال..." : "أرسل طلب logiciel"}
                </button>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
