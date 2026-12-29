import { useEffect, useState } from 'react';
import { Modal } from '../shared/Modal';
import { StockStatusBadge } from '../shared/StockStatusBadge';
import { api } from '../../services/api';
import { formatCurrency, formatDateTime, formatNumber } from '../../utils/formatters';

export function BrandDetailsModal({ brandId, open, onClose }) {
  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !brandId) return;
    setLoading(true);
    api
      .get(`/api/brands/${brandId}`)
      .then((res) => setDetails(res))
      .catch(() => setDetails(null))
      .finally(() => setLoading(false));
  }, [open, brandId]);

  const brand = details?.brand;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={brand ? brand.name : 'Brand Details'}
      subtitle={brand?.description || 'Stock movement and price history'}
      size="lg"
    >
      {loading ? (
        <p className="py-8 text-center text-sm text-stone-500">Loading brand details...</p>
      ) : !brand ? (
        <p className="py-8 text-center text-sm text-stone-500">Brand details not available.</p>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl bg-stone-50 p-3">
              <p className="text-xs text-stone-500">Status</p>
              <div className="mt-1">
                <StockStatusBadge status={brand.stock_status} />
              </div>
            </div>
            <div className="rounded-xl bg-stone-50 p-3">
              <p className="text-xs text-stone-500">Price / Bag</p>
              <p className="mt-1 text-base font-bold text-stone-900 tabular-nums">
                {formatCurrency(brand.price_per_bag)}
              </p>
            </div>
            <div className="rounded-xl bg-stone-50 p-3">
              <p className="text-xs text-stone-500">Available / Sold</p>
              <p className="mt-1 text-base font-bold text-stone-900 tabular-nums">
                {brand.available_quantity} / {brand.sold_quantity}
              </p>
            </div>
            <div className="rounded-xl bg-stone-50 p-3">
              <p className="text-xs text-stone-500">Total Weight</p>
              <p className="mt-1 text-base font-bold text-stone-900 tabular-nums">
                {formatNumber(brand.total_weight, 1)} {brand.weight_unit}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <h4 className="mb-2 text-sm font-bold text-stone-800">Recent Stock Activity</h4>
              <div className="max-h-52 divide-y divide-stone-100 overflow-y-auto rounded-xl border border-stone-200">
                {details.stock_transactions.length === 0 ? (
                  <p className="p-4 text-xs text-stone-500">No stock movements recorded yet.</p>
                ) : (
                  details.stock_transactions.map((tx) => (
                    <div key={tx.id} className="flex items-center justify-between px-3 py-2 text-xs">
                      <div>
                        <p className="font-semibold capitalize text-stone-800">
                          {tx.transaction_type}
                        </p>
                        <p className="text-stone-500">{tx.description}</p>
                      </div>
                      <span className="font-bold text-stone-900 tabular-nums">
                        {tx.transaction_type === 'sale' ? `-${tx.quantity}` : `+${tx.quantity}`}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div>
              <h4 className="mb-2 text-sm font-bold text-stone-800">Price History</h4>
              <div className="max-h-52 divide-y divide-stone-100 overflow-y-auto rounded-xl border border-stone-200">
                {details.price_history.length === 0 ? (
                  <p className="p-4 text-xs text-stone-500">No price changes recorded yet.</p>
                ) : (
                  details.price_history.map((ph) => (
                    <div key={ph.id} className="flex items-center justify-between px-3 py-2 text-xs">
                      <span className="text-stone-500">{formatDateTime(ph.changed_at)}</span>
                      <span className="font-semibold text-stone-900 tabular-nums">
                        {formatCurrency(ph.old_price)} → {formatCurrency(ph.new_price)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
