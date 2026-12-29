import { Menu, LogOut, UserCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { GlobalSearch } from './GlobalSearch';
import { NotificationBell } from './NotificationBell';
import { useAuth } from '../../contexts/AuthContext';

export function TopNavbar({ onOpenSidebar }) {
  const { user, profile, signOut } = useAuth();

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-stone-200 bg-white/95 px-4 py-3 backdrop-blur-sm sm:px-6 no-print">
      <div className="flex flex-1 items-center gap-3">
        <button
          type="button"
          onClick={onOpenSidebar}
          className="rounded-xl border border-stone-200 p-2 text-stone-600 hover:bg-stone-50 lg:hidden"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <GlobalSearch />
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        <NotificationBell />

        <Link
          to="/settings"
          className="hidden items-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-sm hover:bg-stone-100 sm:flex"
        >
          <UserCircle className="h-4 w-4 text-brand-700" />
          <span className="max-w-[140px] truncate font-semibold text-stone-800">
            {profile?.full_name || user?.email?.split('@')[0] || 'Shopkeeper'}
          </span>
        </Link>

        <button
          type="button"
          onClick={signOut}
          className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-red-50 hover:border-red-200 hover:text-red-700"
          title="Log out"
        >
          <LogOut className="h-4 w-4" />
          <span className="hidden sm:inline">Logout</span>
        </button>
      </div>
    </header>
  );
}
