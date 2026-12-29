import { useEffect, useRef, useState } from 'react';
import { Search, Package, Users, ShoppingBag, CreditCard, ArrowLeftRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import { formatCurrency } from '../../utils/formatters';

export function GlobalSearch() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const onClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults(null);
      return undefined;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await api.get(`/api/reports/search?q=${encodeURIComponent(trimmed)}`);
        setResults(res.results);
        setOpen(true);
      } catch {
        setResults(null);
      } finally {
        setLoading(false);
      }
    }, 280);

    return () => clearTimeout(timer);
  }, [query]);

  const go = (path) => {
    setOpen(false);
    setQuery('');
    navigate(path);
  };

  const hasResults =
    results &&
    (results.brands.length > 0 ||
      results.suppliers.length > 0 ||
      results.purchases.length > 0 ||
      results.payments.length > 0 ||
      results.transactions.length > 0);

  return (
    <div ref={containerRef} className="relative w-full max-w-md">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => results && setOpen(true)}
          placeholder="Search rice brands, suppliers, payments..."
          className="w-full rounded-xl border border-stone-200 bg-stone-50 py-2 pl-9 pr-3 text-sm text-stone-800 placeholder:text-stone-400 focus:border-brand-600 focus:bg-white focus:outline-none"
        />
      </div>

      {open && query.trim().length >= 2 && (
        <div className="absolute left-0 right-0 z-40 mt-2 max-h-96 overflow-y-auto rounded-2xl border border-stone-200 bg-white p-2 shadow-xl">
          {loading ? (
            <p className="p-3 text-center text-xs text-stone-500">Searching your store...</p>
          ) : !hasResults ? (
            <p className="p-3 text-center text-xs text-stone-500">No matching records found.</p>
          ) : (
            <div className="space-y-2 text-sm">
              {results.brands.length > 0 && (
                <div>
                  <p className="px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-stone-400">
                    Rice Brands
                  </p>
                  {results.brands.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => go(`/brands?highlight=${b.id}`)}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left hover:bg-stone-50"
                    >
                      <span className="flex items-center gap-2 font-medium text-stone-800">
                        <Package className="h-4 w-4 text-brand-700" />
                        {b.name}
                      </span>
                      <span className="text-xs text-stone-500 tabular-nums">
                        {b.available_quantity} bags · {formatCurrency(b.price_per_bag)}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {results.suppliers.length > 0 && (
                <div>
                  <p className="px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-stone-400">
                    Suppliers
                  </p>
                  {results.suppliers.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => go(`/suppliers?highlight=${s.id}`)}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left hover:bg-stone-50"
                    >
                      <span className="flex items-center gap-2 font-medium text-stone-800">
                        <Users className="h-4 w-4 text-grain-600" />
                        {s.supplier_name}
                      </span>
                      <span className="text-xs text-stone-500">{s.phone}</span>
                    </button>
                  ))}
                </div>
              )}

              {results.purchases.length > 0 && (
                <div>
                  <p className="px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-stone-400">
                    Purchases
                  </p>
                  {results.purchases.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => go('/purchases')}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left hover:bg-stone-50"
                    >
                      <span className="flex items-center gap-2 font-medium text-stone-800">
                        <ShoppingBag className="h-4 w-4 text-stone-500" />
                        {p.suppliers?.supplier_name} · {p.brands?.name}
                      </span>
                      <span className="text-xs text-stone-500 tabular-nums">
                        {formatCurrency(p.total_amount)}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {results.payments.length > 0 && (
                <div>
                  <p className="px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-stone-400">
                    Payments
                  </p>
                  {results.payments.map((pay) => (
                    <button
                      key={pay.id}
                      type="button"
                      onClick={() => go('/payment-history')}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left hover:bg-stone-50"
                    >
                      <span className="flex items-center gap-2 font-medium text-stone-800">
                        <CreditCard className="h-4 w-4 text-emerald-700" />
                        {pay.suppliers?.supplier_name} ({pay.payment_app || pay.payment_method})
                      </span>
                      <span className="text-xs text-stone-500 tabular-nums">
                        {formatCurrency(pay.amount)}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {results.transactions.length > 0 && (
                <div>
                  <p className="px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-stone-400">
                    Transactions
                  </p>
                  {results.transactions.map((tx) => (
                    <button
                      key={tx.id}
                      type="button"
                      onClick={() => go('/transactions')}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left hover:bg-stone-50"
                    >
                      <span className="flex items-center gap-2 truncate font-medium text-stone-800">
                        <ArrowLeftRight className="h-4 w-4 shrink-0 text-stone-500" />
                        <span className="truncate">{tx.description}</span>
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
