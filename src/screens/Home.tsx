import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useAppStore } from '@/store/useAppStore'
import { useWeather } from '@/hooks/useWeather'
import { useSuggestion } from '@/hooks/useSuggestion'
import { useItems } from '@/hooks/useItems'
import { useOutfits, useLogWear } from '@/hooks/useOutfits'
import BottomSheet from '@/components/ui/BottomSheet'
import ItemPhoto from '@/components/ui/ItemPhoto'
import OccasionFilter from '@/components/ui/OccasionFilter'
import DailySuggestion, { type SuggestionEmptyReason } from '@/components/features/DailySuggestion'
import RatingPrompt from '@/components/features/RatingPrompt'
import WeatherOverrideSheet from '@/components/features/WeatherOverrideSheet'
import { daysAgo, localDateKey } from '@/lib/utils'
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
  // Set when the owner asks for a different outfit after logging one today.
  const [pickingAgain, setPickingAgain] = useState(false)
  const user = useAppStore((s) => s.user)
  const activeOccasion = useAppStore((s) => s.activeOccasion)
  const setActiveOccasion = useAppStore((s) => s.setActiveOccasion)
  const { data: weather, isPending: weatherPending, refetch: refetchWeather } = useWeather()
  const { suggestion, isLoading, attempted, generate, refresh } = useSuggestion()
  const { data: items = [], isPending: itemsPending } = useItems()
  const { data: outfits = [], isPending: outfitsPending } = useOutfits()
  const logWear = useLogWear()

  const byLastWorn = outfits
    .filter((o) => o.last_worn_at)
    .sort((a, b) => new Date(b.last_worn_at!).getTime() - new Date(a.last_worn_at!).getTime())
  const recentWorn = byLastWorn.slice(0, 5)

  // Once an outfit is logged today the question is answered, so Home shows that outfit
  // rather than suggesting another one straight away.
  const today = localDateKey()
  const wornToday = byLastWorn.find((o) => localDateKey(new Date(o.last_worn_at!)) === today) ?? null
  const wearingToday = pickingAgain ? null : wornToday

  // Same filters useSuggestion applies, so an empty state can name the real reason
  // instead of always asking for outfits the owner may already have.
  const cleanOutfits = outfits.filter((o) => (o.items ?? []).every((i) => i.wash_state !== 'needs_wash'))
  const emptyReason: SuggestionEmptyReason = !items.length
    ? 'no-items'
    : !outfits.length
      ? 'no-outfits'
      : !cleanOutfits.length
        ? 'all-in-wash'
        : activeOccasion !== 'all' && !cleanOutfits.some((o) => o.occasion_tags.includes(activeOccasion))
          ? 'no-occasion'
          : 'unavailable'
  // Weather can take up to 8s while geolocation decides, and the pick itself runs in an
  // effect after the first paint. Until both have happened there is nothing to judge, so
  // show the skeleton rather than flashing "unavailable". A weather fetch that failed is
  // not pending, so it falls through to Try again instead of spinning forever.
  const suggestionLoading =
    isLoading ||
    itemsPending ||
    outfitsPending ||
    (emptyReason === 'unavailable' && (weatherPending || (!!weather && !attempted)))

  useEffect(() => { generate() }, [generate])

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
      setPickingAgain(false)
      toast.success('Wear logged')
    } catch {
      toast.error("Couldn't log that wear. Try again.")
    }
  }

  function handlePickAgain() {
    setPickingAgain(true)
    refresh()
  }

  function handleEmptyAction() {
    switch (emptyReason) {
      case 'no-items': return navigate('/add')
      case 'no-outfits': return navigate('/outfits/new')
      case 'all-in-wash': return navigate('/health')
      case 'no-occasion': return setActiveOccasion('all')
      // generate() needs weather, so without it a retry has to fetch the weather first.
      case 'unavailable': return void (weather ? refresh() : refetchWeather())
    }
  }

  function handleWeatherSave(snapshot: WeatherSnapshot | null) {
    setWeatherOverride(snapshot)
    setIsManualWeather(snapshot !== null)
    // The weather query caches for an hour, so it will not notice the override
    // on its own, and the daily suggestion reads weather straight from it.
    queryClient.invalidateQueries({ queryKey: ['weather'] })
    toast.success(snapshot ? 'Weather set' : 'Back to automatic weather')
  }

  return (
    <>
      <motion.main className="pb-24 lg:pb-10" {...PAGE}>
        <header className="flex items-center justify-between gap-4 px-5 lg:px-10 h-14">
          <p className="font-display font-bold text-[28px] leading-none tracking-[-0.01em] lg:invisible">Worn</p>
          {weather && (
            <button onClick={() => setShowWeather(true)} className="link text-[16px] relative tap-target truncate">
              {weather.city} {weather.temp}°, {weather.description.toLowerCase()}
              {isManualWeather && ' (set by you)'}
            </button>
          )}
        </header>

        <RatingPrompt />

        <DailySuggestion
          suggestion={suggestion}
          wearingToday={wearingToday}
          isLoading={suggestionLoading}
          isLogging={logWear.isPending}
          emptyReason={emptyReason}
          occasion={activeOccasion}
          onWear={handleWear}
          onSkip={refresh}
          onPickAgain={handlePickAgain}
          onEmptyAction={handleEmptyAction}
          onOpenItem={(item) => navigate(`/item/${item.id}`)}
        />

        {outfits.length > 0 && !wearingToday && (
          <section className="mt-7 lg:px-5 lg:max-w-[640px]">
            <span className="field-label px-5 mb-2">Suggest for</span>
            <OccasionFilter value={activeOccasion} onChange={setActiveOccasion} />
          </section>
        )}

        {recentWorn.length > 0 && (
          <section className="mt-7">
            <h2 className="display text-[30px] px-5 lg:px-10">Recently worn</h2>
            <div className="flex gap-2 mt-3 px-5 lg:px-10 overflow-x-auto no-scrollbar">
              {recentWorn.map((o) => {
                const lead = (o.items ?? []).find((i) => i.image_url) ?? o.items?.[0]
                return (
                  <button key={o.id} onClick={() => navigate(`/outfits/${o.id}`)} className="w-[112px] flex-shrink-0 text-left">
                    <ItemPhoto src={lead?.image_url} colors={lead?.color} className="w-full aspect-[3/4]" />
                    <span className="block font-semibold text-[16px] leading-[1.2] mt-1.5 line-clamp-2">{o.name}</span>
                    <span className="block text-[15px] text-ink2 tabular-nums">{daysAgo(o.last_worn_at!)}</span>
                  </button>
                )
              })}
            </div>
          </section>
        )}

        <p className="px-5 lg:px-10 mt-9 text-[15px] text-ink2">
          <button onClick={() => setShowMenu(true)} className="link relative tap-target">Account</button>
        </p>
      </motion.main>

      <BottomSheet isOpen={showMenu} onClose={() => setShowMenu(false)}>
        <p className="display text-[30px]">Account</p>
        <p className="text-ink2 mt-2 mb-6 break-all">Signed in as {user?.email}</p>
        <button onClick={async () => { setShowMenu(false); await signOut() }} className="btn w-full">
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
