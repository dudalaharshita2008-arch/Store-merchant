import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from '../components/shared/Sidebar';
import { TopNavbar } from '../components/shared/TopNavbar';
import { useAuth } from '../contexts/AuthContext';

export function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { profile } = useAuth();

  return (
    <div className="flex min-h-screen bg-[#F8F7F4]">
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        shopName={profile?.shop_name}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopNavbar onOpenSidebar={() => setSidebarOpen(true)} />
        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
