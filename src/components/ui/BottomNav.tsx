import { useLocation, useNavigate } from 'react-router-dom'
import { cn } from '@/lib/utils'

const HomeIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="w-[22px] h-[22px]">
    <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/>
    <polyline points="9 22 9 12 15 12 15 22"/>
  </svg>
)

const GridIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="w-[22px] h-[22px]">
    <rect x="3" y="3" width="7" height="7" rx="1"/>
    <rect x="14" y="3" width="7" height="7" rx="1"/>
    <rect x="3" y="14" width="7" height="7" rx="1"/>
    <rect x="14" y="14" width="7" height="7" rx="1"/>
  </svg>
)

const BoxIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="w-[22px] h-[22px]">
    <path d="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z"/>
  </svg>
)

const SearchIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="w-[22px] h-[22px]">
    <circle cx="11" cy="11" r="8"/>
    <path d="M21 21l-4.35-4.35"/>
  </svg>
)

const tabs = [
  { path: '/home', label: 'Home', icon: HomeIcon },
  { path: '/wardrobe', label: 'Wardrobe', icon: GridIcon },
  { path: null, label: 'Add', icon: null },
  { path: '/outfits', label: 'Outfits', icon: BoxIcon },
  { path: '/advisor', label: 'Advisor', icon: SearchIcon },
]

export default function BottomNav() {
  const location = useLocation()
  const navigate = useNavigate()

  return (
    <nav className="fixed bottom-0 left-0 right-0 h-[72px] bg-bg border-t border-border flex items-center pb-2 z-50">
      {tabs.map((tab, i) => {
        if (!tab.path) {
          return (
            <div key="add" className="flex-1 flex justify-center">
              <button
                onClick={() => navigate('/add')}
                className="w-11 h-11 rounded-full bg-accent flex items-center justify-center text-bg shadow-[0_4px_20px_#C9A96E40]"
              >
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                  <path d="M10 4v12M4 10h12"/>
                </svg>
              </button>
            </div>
          )
        }
        const Icon = tab.icon!
        const active = location.pathname === tab.path
        return (
          <button
            key={i}
            onClick={() => navigate(tab.path!)}
            className={cn('flex-1 flex flex-col items-center gap-1', active ? 'text-accent' : 'text-text2')}
          >
            <Icon />
            <span className="font-body font-medium text-[10px] tracking-wide">{tab.label}</span>
          </button>
        )
      })}
    </nav>
  )
}
