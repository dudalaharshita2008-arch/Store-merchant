import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Wheat,
  Boxes,
  Scale,
  Tag,
  Users,
  ShoppingCart,
  Wallet,
  Receipt,
  ArrowLeftRight,
  BarChart3,
  Settings,
  X,
} from 'lucide-react';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/brands', label: 'Rice Brands', icon: Wheat },
  { to: '/stock', label: 'Stock & Sales', icon: Boxes },
  { to: '/weights', label: 'Weights', icon: Scale },
  { to: '/prices', label: 'Prices', icon: Tag },
  { to: '/suppliers', label: 'Suppliers', icon: Users },
  { to: '/purchases', label: 'Purchases', icon: ShoppingCart },
  { to: '/supplier-payments', label: 'Pay Suppliers', icon: Wallet },
  { to: '/payment-history', label: 'Payment History', icon: Receipt },
  { to: '/transactions', label: 'Transactions', icon: ArrowLeftRight },
  { to: '/reports', label: 'Reports', icon: BarChart3 },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function Sidebar({ open, onClose, shopName }) {
  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-40 bg-stone-950/40 lg:hidden no-print"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-stone-200 bg-white transition-transform duration-200 lg:static lg:translate-x-0 no-print ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-stone-100 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-700 text-white shadow-sm">
              <Wheat className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold tracking-tight text-stone-900">
                Store Merchant
              </p>
              <p className="truncate text-xs font-medium text-stone-500">
                {shopName || 'Rice Shop System'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${
                  isActive
                    ? 'bg-brand-50 text-brand-800'
                    : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-stone-100 p-4">
          <div className="rounded-xl bg-grain-50 p-3 text-xs text-grain-700">
            <p className="font-bold">Rice Shop Ledger</p>
            <p className="mt-0.5 text-stone-600">
              Every bag, purchase, and payment stays synced safely.
            </p>
          </div>
        </div>
      </aside>
    </>
  );
}
