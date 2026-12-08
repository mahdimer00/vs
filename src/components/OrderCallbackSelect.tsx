import { Clock3 } from "lucide-react";
import { IconField } from "@/components/IconField";
import type { Locale } from "@/types";
import { translate } from "@/utils/i18n";
import { formatOrderCallbackWindow, isOrderCallbackWindow, orderCallbackWindows, type OrderCallbackWindow } from "@/utils/orderCallback";

interface OrderCallbackSelectProps {
  id: string;
  language: Locale;
  value: OrderCallbackWindow | "";
  onChange: (value: OrderCallbackWindow | "") => void;
}

export function OrderCallbackSelect({ id, language, value, onChange }: OrderCallbackSelectProps) {
  return (
    <div className="space-y-1.5 rounded-xl border border-orange-100 bg-orange-50/60 p-3">
      <label htmlFor={id} className="block text-sm font-semibold text-slate-900">
        {translate(language, "checkoutCallbackLabel")}
      </label>
      <IconField icon={Clock3}>
        <select
          id={id}
          name="callbackWindow"
          aria-describedby={`${id}-hint`}
          className="field-select field-input-icon w-full min-h-11 bg-white"
          value={value}
          onChange={(event) => {
            const selected = event.currentTarget.value;
            onChange(isOrderCallbackWindow(selected) ? selected : "");
          }}
        >
          <option value="">{translate(language, "checkoutCallbackAnytime")}</option>
          {orderCallbackWindows.map((window) => (
            <option key={window} value={window}>{`\u2066${formatOrderCallbackWindow(window)}\u2069`}</option>
          ))}
        </select>
      </IconField>
      <p id={`${id}-hint`} className="text-xs text-slate-600">{translate(language, "checkoutCallbackTimezone")}</p>
    </div>
  );
}
