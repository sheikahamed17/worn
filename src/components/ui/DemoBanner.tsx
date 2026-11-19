import { useState } from 'react'
import { useAppStore } from '@/store/useAppStore'
import { DEMO_RESET_HOURS } from '@/lib/demo'

/**
 * Says this is the shared demo. Only shows when /api/me says so. Dismissing lasts until
 * the next page load, so every visit starts with it.
 */
export default function DemoBanner() {
  const demo = useAppStore((s) => s.user?.demo === true)
  const [dismissed, setDismissed] = useState(false)
  if (!demo || dismissed) return null

  return (
    <div role="status" className="flex items-start gap-3 border-b border-ink bg-paper px-5 py-3 lg:px-10">
      <p className="flex-1 text-[14px] leading-snug text-ink2">
        <span className="font-semibold uppercase tracking-[0.08em] text-ink">Demo</span>
        {' '}· A sample wardrobe anyone can try. The AI is simulated, photos are off, and
        everything resets every {DEMO_RESET_HOURS} hours.
      </p>
      <button onClick={() => setDismissed(true)} className="relative tap-target -my-2 -mr-2 px-2 text-[20px] leading-none text-ink2" aria-label="Hide the demo note">
        ×
      </button>
    </div>
  )
}
