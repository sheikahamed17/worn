import modelIds from './models.json'

/**
 * Every Groq model id this app uses, in one place.
 *
 * Groq retires models on short notice, and a dead id fails at runtime with a 404 —
 * never at build time. That has already cost this project two outages
 * (`llama-3.3-70b-versatile` and `meta-llama/llama-4-scout-17b-16e-instruct`).
 *
 * Before changing anything here, check https://console.groq.com/docs/deprecations,
 * then run `npm run check:models`, which asks Groq whether these ids are still live.
 *
 * The values live in `models.json` rather than in this file so the check script can
 * read exactly what the app reads, instead of a second copy that can drift.
 */
export const MODELS: { text: string; vision: string } = modelIds

/**
 * Text and JSON-mode calls: enrichFromText, generateSuggestion, analyzeCompatibility,
 * composeOutfit.
 */
export const TEXT_MODEL = MODELS.text

/**
 * Vision. Only enrichFromPhoto needs this — it is the one call that sends an
 * `image_url` part, so it cannot use a text-only model.
 */
export const VISION_MODEL = MODELS.vision
