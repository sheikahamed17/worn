import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useAppStore } from '@/store/useAppStore'
import { useWeather } from '@/hooks/useWeather'
import { useSuggestion } from '@/hooks/useSuggestion'
import { useOutfits } from '@/hooks/useOutfits'
import { useLogWear } from '@/hooks/useOutfits'
import BottomSheet from '@/components/ui/BottomSheet'
import OccasionFilter from '@/components/ui/OccasionFilter'
import DailySuggestion, { type SuggestionEmptyReason } from '@/components/features/DailySuggestion'
import RatingPrompt from '@/components/features/RatingPrompt'
import WeatherOverrideSheet from '@/components/features/WeatherOverrideSheet'
import { daysAgo } from '@/lib/utils'
import { getWeatherOverride, setWeatherOverride } from '@/lib/weather'
import { signOut } from '@/hooks/useAuth'
import toast from 'react-hot-toast'
import type { WeatherSnapshot } from '@/types'

const PAGE = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.15 } }

export default function Home() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [showMenu, setShowMenu] = useState(false)
  const [showWeather, setShowWeather] = useState(false)
  const [isManualWeather, setIsManualWeather] = useState(() => getWeatherOverride() !== null)
  const user = useAppStore((s) => s.user)
  const activeOccasion = useAppStore((s) => s.activeOccasion)
  const setActiveOccasion = useAppStore((s) => s.setActiveOccasion)
  const { data: weather, isPending: weatherPending, refetch: refetchWeather } = useWeather()
  const { suggestion, isLoading, attempted, generate, refresh } = useSuggestion()
  const { data: outfits = [], isPending: outfitsPending } = useOutfits()
  const logWear = useLogWear()

  // Same filters useSuggestion applies, so an empty card can name the real reason
  // instead of always asking for outfits the owner may already have.
  const cleanOutfits = outfits.filter((o) => (o.items ?? []).every((i) => i.wash_state !== 'needs_wash'))
  const emptyReason: SuggestionEmptyReason = !outfits.length
    ? 'no-outfits'
    : !cleanOutfits.length
      ? 'all-in-wash'
      : activeOccasion !== 'all' && !cleanOutfits.some((o) => o.occasion_tags.includes(activeOccasion))
        ? 'no-occasion'
        : 'unavailable'
  // Weather can take up to 8s while geolocation decides, and the pick itself runs in an
  // effect after the first paint. Until both have happened there is nothing to judge, so
  // show the skeleton rather than flashing "unavailable". A weather fetch that failed is
  // not pending, so it falls through to the card's Try again instead of spinning forever.
  const suggestionLoading =
    isLoading ||
    outfitsPending ||
    (emptyReason === 'unavailable' && (weatherPending || (!!weather && !attempted)))
  // generate() needs weather, so without it a retry has to fetch the weather first.
  const retrySuggestion = () => (weather ? refresh() : refetchWeather())

  useEffect(() => { generate() }, [generate])

  const firstName = user?.email?.split('@')[0] ?? 'there'
  const hour = new Date().getHours()
  // The small hours are still "evening" to a person who is awake at 00:34.
  const greeting =
    hour < 5 ? 'Good evening' : hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
  const today = new Date()
  const dateStr = today.toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'short' })

  const recentWorn = outfits
    .filter((o) => o.last_worn_at)
    .sort((a, b) => new Date(b.last_worn_at!).getTime() - new Date(a.last_worn_at!).getTime())
    .slice(0, 5)

  async function handleWear() {
    if (!suggestion) return
    try {
      await logWear.mutateAsync({
        outfitId: suggestion.outfit.id,
        occasion: suggestion.occasion,
        weather_temp: weather?.temp,
        weather_desc: weather?.description,
        item_ids: suggestion.outfit.item_ids,
      })
      toast.success('Logged! Enjoy your outfit.')
      refresh()
    } catch {
      toast.error('Failed to log wear')
    }
  }

  function handleWeatherSave(snapshot: WeatherSnapshot | null) {
    setWeatherOverride(snapshot)
    setIsManualWeather(snapshot !== null)
    // The weather query caches for an hour, so it will not notice the override
    // on its own — and the daily suggestion reads weather straight from it.
    queryClient.invalidateQueries({ queryKey: ['weather'] })
    toast.success(snapshot ? 'Weather updated' : 'Back to automatic weather')
  }

  return (
    <>
      <motion.main className="pb-[72px] lg:pb-10" {...PAGE}>
        {/* Header */}
        <div className="px-5 pt-3 pb-4">
          <div className="flex justify-between items-start mb-2.5">
            <div>
              <h1 className="font-display font-light text-[24px] text-text1 tracking-[-0.01em]">
                {greeting}, {firstName.charAt(0).toUpperCase() + firstName.slice(1)}
              </h1>
              <p className="font-body text-[13px] text-text2 mt-0.5">{dateStr}</p>
            </div>
            <button
              onClick={() => setShowMenu(true)}
              aria-label="Account"
              className="tap-target relative w-[38px] h-[38px] rounded-full bg-surface2 border border-border flex items-center justify-center font-body font-medium text-[13px] text-accent flex-shrink-0 active:bg-surface"
            >
              {firstName.charAt(0).toUpperCase()}
            </button>
          </div>
          {weather && (
            <button
              onClick={() => setShowWeather(true)}
              className="tap-target relative inline-flex items-center gap-1.5 bg-surface2 border border-border rounded-full px-3 py-1.5 font-body text-[12px] text-text2 active:bg-surface"
            >
              <svg viewBox="0 0 14 14" fill="currentColor" className="w-3.5 h-3.5 text-warning">
                <circle cx="7" cy="7" r="3"/>
                <path d="M7 1v1.5M7 11.5V13M1 7h1.5M11.5 7H13M2.93 2.93l1.06 1.06M10.01 10.01l1.06 1.06M2.93 11.07l1.06-1.06M10.01 3.99l1.06-1.06" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/>
              </svg>
              {weather.city} · {weather.temp}°C · {weather.description}
              {isManualWeather && <span className="text-accent">· set by you</span>}
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" className="ml-0.5 opacity-60">
                <path d="M6 9l6 6 6-6"/>
              </svg>
            </button>
          )}
        </div>

        {/* Occasion filter */}
        <OccasionFilter value={activeOccasion} onChange={setActiveOccasion} />

        {/* Yesterday's wear, if it still needs a rating. Renders null when there is none. */}
        <RatingPrompt />

        {/* Daily suggestion */}
        <DailySuggestion
          suggestion={suggestion}
          isLoading={suggestionLoading}
          emptyReason={emptyReason}
          occasion={activeOccasion}
          onWear={handleWear}
          onSkip={refresh}
          onRetry={retrySuggestion}
        />

        {/* Recently worn */}
        {recentWorn.length > 0 && (
          <>
            <p className="font-body font-medium text-[11px] tracking-[0.08em] uppercase text-text2 px-5 mb-3">
              Recently Worn
            </p>
            <div className="flex gap-2.5 px-5 pb-6 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {recentWorn.map((o) => (
                <div
                  key={o.id}
                  onClick={() => navigate(`/outfits/${o.id}`)}
                  className="bg-surface border border-border rounded-xl px-3.5 py-2.5 flex-shrink-0 min-w-[120px] cursor-pointer"
                >
                  <p className="font-body font-medium text-text1 text-[13px] mb-0.5 truncate">{o.name}</p>
                  <p className="font-body text-text2 text-[11px]">{daysAgo(o.last_worn_at!)}</p>
                </div>
              ))}
            </div>
          </>
        )}
      </motion.main>

      {/* Profile sheet — rendered outside motion.main so fixed positioning is relative to viewport */}
      <BottomSheet isOpen={showMenu} onClose={() => setShowMenu(false)}>
        <p className="font-body text-[13px] text-text2 mb-4">{user?.email}</p>
        <button
          onClick={async () => { setShowMenu(false); await signOut() }}
          className="w-full h-12 bg-danger-bg border border-danger-border text-danger font-body font-medium text-[15px] rounded-xl"
        >
          Sign out
        </button>
      </BottomSheet>

      <WeatherOverrideSheet
        isOpen={showWeather}
        onClose={() => setShowWeather(false)}
        current={weather}
        isManual={isManualWeather}
        onSave={handleWeatherSave}
      />
    </>
  )
}
