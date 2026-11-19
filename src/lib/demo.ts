import { useAppStore } from '@/store/useAppStore'

/**
 * True on the public demo (worker/demo.ts). The Worker says so in /api/me, so one build
 * of the app serves both, and nothing here can switch a real instance into demo mode.
 */
export const isDemo = (): boolean => useAppStore.getState().user?.demo === true

/** How often the demo's cron puts the sample wardrobe back (DEMO_RESET_HOURS in worker/demo.ts). */
export const DEMO_RESET_HOURS = 4

export const DEMO_NO_PHOTOS = 'Photos are off in the demo. Add the item by hand or from a link.'
