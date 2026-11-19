import { Routes, Route, Navigate } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import { Toaster } from 'react-hot-toast'
import { useAuth } from '@/hooks/useAuth'
import { useAppStore } from '@/store/useAppStore'
import BottomNav from '@/components/ui/BottomNav'
import Home from '@/screens/Home'
import Catalog from '@/screens/Catalog'
import AddItem from '@/screens/AddItem'
import ItemDetail from '@/screens/ItemDetail'
import Outfits from '@/screens/Outfits'
import OutfitBuilder from '@/screens/OutfitBuilder'
import OutfitDetail from '@/screens/OutfitDetail'
import Advisor from '@/screens/Advisor'
import Wishlist from '@/screens/Wishlist'
import WardrobeHealth from '@/screens/WardrobeHealth'
import Splash from '@/screens/Splash'
import DemoBanner from '@/components/ui/DemoBanner'

function AuthenticatedApp() {
  return (
    <div className="min-h-screen bg-paper">
      <BottomNav />
      <div className="lg:ml-[240px]">
        <DemoBanner />
        <div className="min-h-screen">
          <AnimatePresence mode="wait">
            <Routes>
              <Route path="/" element={<Navigate to="/home" replace />} />
              <Route path="/home" element={<Home />} />
              <Route path="/wardrobe" element={<Catalog />} />
              <Route path="/add" element={<AddItem />} />
              <Route path="/item/:id" element={<ItemDetail />} />
              <Route path="/outfits" element={<Outfits />} />
              <Route path="/outfits/new" element={<OutfitBuilder />} />
              <Route path="/outfits/:id" element={<OutfitDetail />} />
              <Route path="/advisor" element={<Advisor />} />
              <Route path="/wishlist" element={<Wishlist />} />
              <Route path="/health" element={<WardrobeHealth />} />
              <Route path="*" element={<Navigate to="/home" replace />} />
            </Routes>
          </AnimatePresence>
        </div>
      </div>
    </div>
  )
}

export default function App() {
  const authStatus = useAuth()
  const user = useAppStore((s) => s.user)

  return (
    <>
      {user ? <AuthenticatedApp /> : <Splash status={authStatus} />}
      <Toaster
        position="bottom-center"
        containerClassName="!bottom-20 lg:!bottom-6"
        toastOptions={{
          // Sits above the phone nav. The icon theme only accepts colour values, not classes.
          className: '!bg-ink !text-paper !rounded-none !shadow-none !font-body !text-[16px] !px-4 !py-3',
          success: { iconTheme: { primary: '#FBFBF9', secondary: '#111111' } },
          error: { iconTheme: { primary: '#B3122A', secondary: '#FBFBF9' } },
        }}
      />
    </>
  )
}
