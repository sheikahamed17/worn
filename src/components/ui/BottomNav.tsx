import { useLocation, useNavigate } from 'react-router-dom'
import { cn } from '@/lib/utils'

const HomeIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="w-[22px] h-[22px] flex-shrink-0">
    <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/>
    <polyline points="9 22 9 12 15 12 15 22"/>
  </svg>
)

const GridIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="w-[22px] h-[22px] flex-shrink-0">
    <rect x="3" y="3" width="7" height="7" rx="1"/>
    <rect x="14" y="3" width="7" height="7" rx="1"/>
    <rect x="3" y="14" width="7" height="7" rx="1"/>
    <rect x="14" y="14" width="7" height="7" rx="1"/>
  </svg>
)

const BoxIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="w-[22px] h-[22px] flex-shrink-0">
    <path d="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z"/>
  </svg>
)

const SearchIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="w-[22px] h-[22px] flex-shrink-0">
    <circle cx="11" cy="11" r="8"/>
    <path d="M21 21l-4.35-4.35"/>
  </svg>
)

const PlusIcon = () => (
  <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
    <path d="M10 4v12M4 10h12"/>
  </svg>
)

const navItems = [
  { path: '/home',     label: 'Home',     Icon: HomeIcon },
  { path: '/wardrobe', label: 'Wardrobe', Icon: GridIcon },
  { path: '/outfits',  label: 'Outfits',  Icon: BoxIcon },
  { path: '/advisor',  label: 'Advisor',  Icon: SearchIcon },
]

const mobileTabs = [
  { path: '/home',     label: 'Home',     Icon: HomeIcon },
  { path: '/wardrobe', label: 'Wardrobe', Icon: GridIcon },
  { path: null,        label: 'Add',      Icon: null },
  { path: '/outfits',  label: 'Outfits',  Icon: BoxIcon },
  { path: '/advisor',  label: 'Advisor',  Icon: SearchIcon },
]

export default function BottomNav() {
  const location = useLocation()
  const navigate = useNavigate()

  return (
    <>
      {/* ── Mobile: bottom bar ────────────────────────────────────────── */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 h-[72px] bg-bg border-t border-border flex items-center pb-2 z-50">
        {mobileTabs.map((tab, i) => {
          if (!tab.path) {
            return (
              <div key="add" className="flex-1 flex justify-center">
                <button
                  onClick={() => navigate('/add')}
                  aria-label="Add item"
                  className="w-11 h-11 rounded-full bg-accent flex items-center justify-center text-bg shadow-glow"
                >
                  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                    <path d="M10 4v12M4 10h12"/>
                  </svg>
                </button>
              </div>
            )
          }
          const { Icon } = tab
          const active = location.pathname === tab.path
          return (
            <button
              key={i}
              onClick={() => navigate(tab.path!)}
              aria-current={active ? 'page' : undefined}
              className={cn('flex-1 flex flex-col items-center gap-1', active ? 'text-accent' : 'text-text2')}
            >
              <Icon />
              <span className="font-body font-medium text-[10px] tracking-wide">{tab.label}</span>
            </button>
          )
        })}
      </nav>

      {/* ── Desktop: left sidebar ─────────────────────────────────────── */}
      <nav className="hidden lg:flex fixed left-0 top-0 bottom-0 w-[240px] bg-bg border-r border-border flex-col z-40">
        {/* Brand */}
        <div className="px-6 pt-8 pb-6 border-b border-border">
          <h1 className="font-display font-light text-[26px] text-text1 tracking-[-0.02em] leading-none">Worn</h1>
          <p className="font-body text-[12px] text-text2 mt-1">Your wardrobe, remembered.</p>
        </div>

        {/* Nav items */}
        <div className="flex-1 py-4 px-3 flex flex-col gap-1 overflow-y-auto">
          {navItems.map(({ path, label, Icon }) => {
            const active = location.pathname === path
            return (
              <button
                key={path}
                onClick={() => navigate(path)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex items-center gap-3 px-3 py-2.5 rounded-xl text-left w-full transition-colors',
                  active
                    ? 'bg-accent-bg text-accent'
                    : 'text-text2 hover:bg-surface2 hover:text-text1'
                )}
              >
                <Icon />
                <span className="font-body font-medium text-[14px]">{label}</span>
              </button>
            )
          })}
        </div>

        {/* Add item CTA */}
        <div className="px-4 py-6 border-t border-border">
          <button
            onClick={() => navigate('/add')}
            className={cn(
              'w-full h-11 bg-accent text-bg font-body font-medium text-[14px] rounded-xl',
              'flex items-center justify-center gap-2',
              location.pathname === '/add' ? 'opacity-70' : ''
            )}
          >
            <PlusIcon />
            Add Item
          </button>
        </div>
      </nav>
    </>
  )
}
