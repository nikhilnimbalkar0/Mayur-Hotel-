import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  Hotel,
  LogOut,
  Menu,
  Search,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { DemoBanner } from '@/components/common/DemoBanner';
import { MANAGER_NAV_ITEMS } from '@/components/navigation/managerNav';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useUIStore } from '@/stores/useUIStore';
import { cn } from '@/utils/cn';

const GROUPS = ['Operations', 'Catalog & Stock', 'Finance & People'] as const;

export function ManagerLayout() {
  const navigate = useNavigate();
  const {
    sidebarCollapsed,
    mobileSidebarOpen,
    notifications,
    toggleSidebar,
    setMobileSidebarOpen,
    markAllNotificationsRead,
    addToast,
  } = useUIStore();

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const unreadCount = notifications.filter((n) => !n.read).length;

  const filteredNav = MANAGER_NAV_ITEMS.filter((item) =>
    item.label.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const SidebarContent = ({ mobile = false }: { mobile?: boolean }) => (
    <div className="flex h-full flex-col bg-[#1C1917] text-stone-200">
      {/* Brand header */}
      <div className="flex h-16 items-center justify-between border-b border-stone-800 px-4">
        <Link
          to="/manager/dashboard"
          className="flex items-center gap-2.5 overflow-hidden"
          onClick={() => mobile && setMobileSidebarOpen(false)}
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#9A3412] text-white">
            <Hotel className="h-5 w-5" />
          </div>
          {(!sidebarCollapsed || mobile) && (
            <div className="min-w-0">
              <p className="truncate font-display text-base font-semibold text-white">
                Mayur Hotel
              </p>
              <p className="truncate text-[10px] uppercase tracking-widest text-amber-400/90">
                Admin Console
              </p>
            </div>
          )}
        </Link>
        {mobile && (
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(false)}
            aria-label="Close navigation"
            className="rounded-md p-1 text-stone-400 hover:bg-stone-800 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Navigation groups */}
      <nav aria-label="Manager Navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {GROUPS.map((group) => {
          const items = MANAGER_NAV_ITEMS.filter((i) => i.group === group);
          return (
            <div key={group}>
              {(!sidebarCollapsed || mobile) && (
                <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                  {group}
                </p>
              )}
              <div className="space-y-0.5">
                {items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      onClick={() => mobile && setMobileSidebarOpen(false)}
                      title={sidebarCollapsed && !mobile ? item.label : undefined}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors',
                          isActive
                            ? 'bg-[#9A3412] text-white'
                            : 'text-stone-300 hover:bg-stone-800/80 hover:text-white',
                          sidebarCollapsed && !mobile && 'justify-center px-2'
                        )
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {(!sidebarCollapsed || mobile) && (
                        <span className="truncate">{item.label}</span>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Footer Admin Status */}
      <div className="border-t border-stone-800 p-3">
        <div
          className={cn(
            'flex items-center gap-2.5 rounded-lg border border-stone-700/80 bg-stone-800/60 px-3 py-2 text-xs font-medium text-stone-300',
            sidebarCollapsed && !mobile && 'justify-center px-2'
          )}
          title="Admin-Only Console"
        >
          <ShieldCheck className="h-4 w-4 shrink-0 text-amber-400" />
          {(!sidebarCollapsed || mobile) && <span>Admin-Only Portal</span>}
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#FAF8F5]">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden lg:flex lg:flex-col lg:shrink-0 transition-all duration-200 relative',
          sidebarCollapsed ? 'lg:w-[70px]' : 'lg:w-64'
        )}
      >
        <div className="sticky top-0 h-screen">
          <SidebarContent />
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="absolute -right-3 top-20 z-20 flex h-6 w-6 items-center justify-center rounded-full border border-[#D6D3D1] bg-white text-[#57534E] shadow-xs hover:text-[#1C1917] cursor-pointer"
          >
            {sidebarCollapsed ? (
              <ChevronRight className="h-3.5 w-3.5" />
            ) : (
              <ChevronLeft className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-stone-950/50"
            onClick={() => setMobileSidebarOpen(false)}
          />
          <div className="relative z-10 w-64 max-w-[80vw]">
            <SidebarContent mobile />
          </div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[#E7E5E4] bg-white/95 px-4 backdrop-blur-xs sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Open menu"
              className="rounded-lg p-2 text-[#57534E] hover:bg-[#F3F0EA] lg:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex h-9 w-48 items-center justify-between rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] px-3 text-xs text-[#78716C] hover:border-[#D6D3D1] sm:w-72 cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <Search className="h-3.5 w-3.5" />
                Quick jump to module...
              </span>
              <kbd className="hidden rounded bg-white px-1.5 py-0.5 text-[10px] font-medium text-[#78716C] border border-[#E7E5E4] sm:inline">
                Jump
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            <DemoBanner compact className="hidden sm:inline-flex" />

            {/* Notifications */}
            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild>
                <button
                  type="button"
                  aria-label="Notifications"
                  className="relative rounded-lg border border-[#E7E5E4] bg-white p-2 text-[#57534E] hover:bg-[#FAF8F5] hover:text-[#1C1917] cursor-pointer"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#9A3412] text-[10px] font-semibold text-white">
                      {unreadCount}
                    </span>
                  )}
                </button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  align="end"
                  sideOffset={8}
                  className="z-50 w-80 rounded-xl border border-[#E7E5E4] bg-white p-3 shadow-lg"
                >
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#1C1917]">
                      Demo Notifications
                    </span>
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="text-[11px] font-medium text-[#9A3412] hover:underline cursor-pointer"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {notifications.map((n) => (
                      <div
                        key={n.id}
                        className={cn(
                          'rounded-lg border p-2.5 text-xs',
                          n.read
                            ? 'border-[#E7E5E4] bg-white'
                            : 'border-amber-200 bg-amber-50/50'
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#1C1917]">{n.title}</span>
                          <span className="text-[10px] text-[#78716C]">{n.time}</span>
                        </div>
                        <p className="mt-0.5 text-[#57534E]">{n.message}</p>
                      </div>
                    ))}
                  </div>
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>

            {/* User Profile Menu */}
            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild>
                <button
                  type="button"
                  className="flex items-center gap-2 rounded-lg border border-[#E7E5E4] bg-white px-2.5 py-1.5 text-left hover:bg-[#FAF8F5] cursor-pointer"
                >
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F3F0EA] text-xs font-semibold text-[#9A3412]">
                    RR
                  </div>
                  <div className="hidden md:block">
                    <p className="text-xs font-semibold text-[#1C1917] leading-tight">
                      Rajeshwar Rao
                    </p>
                    <p className="text-[10px] text-[#78716C]">Demo Manager</p>
                  </div>
                </button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  align="end"
                  sideOffset={8}
                  className="z-50 w-52 rounded-xl border border-[#E7E5E4] bg-white p-1.5 shadow-lg text-sm"
                >
                  <div className="px-2.5 py-2 border-b border-[#E7E5E4] mb-1">
                    <p className="text-xs font-semibold text-[#1C1917]">Mayur Hotel &amp; Kitchen</p>
                    <p className="text-[11px] text-[#78716C]">Demo Profile (No Auth)</p>
                  </div>
                  <DropdownMenu.Item
                    onSelect={() => navigate('/manager/settings')}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-[#1C1917] hover:bg-[#F3F0EA] outline-none cursor-pointer"
                  >
                    <User className="h-3.5 w-3.5" />
                    Hotel Settings
                  </DropdownMenu.Item>
                  <DropdownMenu.Item
                    onSelect={() =>
                      addToast({
                        title: 'Demo Mode',
                        description: 'Authentication is disabled in Phase F1.',
                      })
                    }
                    className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-red-700 hover:bg-red-50 outline-none cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign Out (Demo)
                  </DropdownMenu.Item>
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          </div>
        </header>

        {/* Main Content Area */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl space-y-6">
            <DemoBanner />
            <Outlet />
          </div>
        </main>
      </div>

      {/* Quick Search / Jump Modal */}
      <Dialog open={searchOpen} onOpenChange={setSearchOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Quick Jump</DialogTitle>
          </DialogHeader>
          <Input
            autoFocus
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Type a module name (e.g. Kitchen, POS, Billing)..."
          />
          <div className="mt-3 max-h-64 space-y-1 overflow-y-auto">
            {filteredNav.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#78716C]">No matching modules.</p>
            ) : (
              filteredNav.map((item) => {
                const Icon = item.icon;
                return (
                  <Button
                    key={item.path}
                    variant="ghost"
                    className="w-full justify-start"
                    onClick={() => {
                      navigate(item.path);
                      setSearchOpen(false);
                      setSearchQuery('');
                    }}
                  >
                    <Icon className="h-4 w-4 text-[#9A3412]" />
                    <span>{item.label}</span>
                    <span className="ml-auto text-[11px] text-[#78716C]">{item.group}</span>
                  </Button>
                );
              })
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
