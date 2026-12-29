import { CheckCircle2, Smartphone } from 'lucide-react';

function AppBadge({ id }) {
  switch (id) {
    case 'gpay':
      return (
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 font-extrabold text-blue-700 border border-blue-200">
          G
        </div>
      );
    case 'phonepe':
      return (
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-50 font-extrabold text-purple-700 border border-purple-200">
          Pe
        </div>
      );
    case 'paytm':
      return (
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 font-extrabold text-sky-700 border border-sky-200">
          Py
        </div>
      );
    case 'bhim':
      return (
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 font-extrabold text-orange-700 border border-orange-200">
          BH
        </div>
      );
    default:
      return (
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-stone-100 text-stone-700 border border-stone-200">
          <Smartphone className="h-5 w-5" />
        </div>
      );
  }
}

export function PaymentAppSelector({ apps = [], selectedApp, onSelect }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {apps.map((app) => {
        const isSelected = selectedApp === app.name;
        return (
          <button
            key={app.id}
            type="button"
            onClick={() => onSelect(app.name)}
            className={`flex items-center gap-3 rounded-2xl border p-3.5 text-left transition-all ${
              isSelected
                ? 'border-brand-700 bg-brand-50 ring-2 ring-brand-600/20'
                : 'border-stone-200 bg-white hover:border-stone-300 hover:bg-stone-50'
            }`}
          >
            <AppBadge id={app.id} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-stone-900">{app.name}</p>
              <p className="truncate text-xs text-stone-500">{app.description}</p>
            </div>
            {isSelected && <CheckCircle2 className="h-5 w-5 shrink-0 text-brand-700" />}
          </button>
        );
      })}
    </div>
  );
}
