/** Every Worker error is `{ error: { message } }` - the shape groqChat already reads from Groq. */
export const jsonError = (status: number, message: string): Response =>
  Response.json({ error: { message } }, { status })

export const notFound = (): Response => jsonError(404, 'not found')
