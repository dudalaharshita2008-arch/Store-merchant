export function StockStatusBadge({ status }) {
  const normalized = (status || '').toLowerCase();
  if (normalized === 'out of stock') {
    return (
      <span className="inline-flex items-center rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-700">
        Out of Stock
      </span>
    );
  }
  if (normalized === 'low stock') {
    return (
      <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
        Low Stock
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
      In Stock
    </span>
  );
}

export function PaymentStatusBadge({ status }) {
  const s = (status || '').toLowerCase();
  const map = {
    successful: 'bg-emerald-100 text-emerald-800',
    paid: 'bg-emerald-100 text-emerald-800',
    completed: 'bg-emerald-100 text-emerald-800',
    partial: 'bg-amber-100 text-amber-800',
    pending: 'bg-amber-100 text-amber-800',
    unpaid: 'bg-red-100 text-red-700',
    failed: 'bg-red-100 text-red-700',
    cancelled: 'bg-stone-200 text-stone-700',
    refunded: 'bg-sky-100 text-sky-800',
  };
  const cls = map[s] || 'bg-stone-100 text-stone-700';
  const label = s ? s.charAt(0).toUpperCase() + s.slice(1) : 'Unknown';

  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${cls}`}>
      {label}
    </span>
  );
}
