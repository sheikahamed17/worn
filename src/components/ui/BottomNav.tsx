import { useLocation, useNavigate } from 'react-router-dom'
import { cn } from '@/lib/utils'
import { PlusIcon } from './icons'

const tabs = [
  { path: '/home', label: 'Home' },
  { path: '/wardrobe', label: 'Wardrobe' },
  { path: '/outfits', label: 'Outfits' },
  { path: '/advisor', label: 'Advisor' },
]

/** A tab is current for its own screens too: an item belongs to Wardrobe, the wishlist to Advisor. */
function isCurrent(tab: string, pathname: string): boolean {
  if (pathname === tab || pathname.startsWith(`${tab}/`)) return true
  if (tab === '/wardrobe') return pathname.startsWith('/item/') || pathname === '/health'
  if (tab === '/advisor') return pathname === '/wishlist'
  return false
}

export default function BottomNav() {
  const { pathname } = useLocation()
  const navigate = useNavigate()

  const tab = ({ path, label }: (typeof tabs)[number], className: string, activeClass: string) => {
    const active = isCurrent(path, pathname)
    return (
      <button
        key={path}
        onClick={() => navigate(path)}
        aria-current={active ? 'page' : undefined}
        className={cn(className, active ? activeClass : 'text-ink2')}
      >
        {label}
      </button>
    )
  }

  return (
    <>
      {/* Phone: bottom bar. Words only, with Add as the one red square. */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 h-[68px] bg-paper border-t-2 border-ink flex items-center z-30">
        {tabs.slice(0, 2).map((t) => tab(t, 'flex-1 h-full caps text-[12px] tracking-[0.05em]', 'text-ink font-bold'))}
        <div className="flex-1 flex justify-center">
          <button
            onClick={() => navigate('/add')}
            aria-label="Add item"
            className="w-[46px] h-[46px] bg-red text-paper flex items-center justify-center"
          >
            <PlusIcon className="w-6 h-6" />
          </button>
        </div>
        {tabs.slice(2).map((t) => tab(t, 'flex-1 h-full caps text-[12px] tracking-[0.05em]', 'text-ink font-bold'))}
      </nav>

      {/* Desktop: left rail */}
      <nav className="hidden lg:flex fixed left-0 top-0 bottom-0 w-[240px] bg-paper border-r-2 border-ink flex-col z-30">
        <div className="px-6 pt-8 pb-6 border-b-2 border-ink">
          <p className="font-display font-bold text-[34px] leading-none tracking-[-0.01em]">Worn</p>
          <p className="text-[15px] text-ink2 mt-2">Your wardrobe, remembered.</p>
        </div>
        <div className="flex-1 px-6 py-4 flex flex-col">
          {tabs.map((t) =>
            tab(t, 'h-12 text-left caps text-[16px] border-b border-ink', 'text-ink font-bold')
          )}
        </div>
        <div className="p-6">
          <button onClick={() => navigate('/add')} className="btn btn-red w-full">
            <PlusIcon />
            Add item
          </button>
        </div>
      </nav>
    </>
  )
}
