// Supabase Edge Function (Deno). Asks Roblox (server side, no CORS problem) for the
// temporary CDN link of a publicly deliverable audio asset, so the site can play it directly.
// Private / permission-restricted audio is NOT bypassed: Roblox simply refuses and we say so.
// Deploy:  supabase functions deploy resolve-audio      (free tier)

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const { id } = await req.json()
    const rid = String(id ?? '')
    if (!/^\d{1,19}$/.test(rid)) return json({ ok: false, reason: 'invalid', message: 'Invalid audio ID.' }, 400)

    const r = await fetch(`https://assetdelivery.roblox.com/v2/assetId/${rid}`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
    })
    let body: any = null
    try { body = await r.json() } catch { /* not json */ }

    const url: string | undefined = body?.locations?.[0]?.location
    if (r.status === 200 && url && url.startsWith('https://')) return json({ ok: true, url })

    const err = JSON.stringify(body?.errors ?? '').toLowerCase()
    if (r.status === 429) return json({ ok: false, reason: 'rate_limited', message: 'Roblox is rate-limiting requests. Try again in a moment.' })
    if (err.includes('private') || r.status === 401 || r.status === 403 || err.includes('permission') || err.includes('authenticat'))
      return json({ ok: false, reason: 'restricted', message: 'Roblox does not allow this audio to be played outside the game (private or permission required).' })
    if (r.status === 404) return json({ ok: false, reason: 'missing', message: 'This audio was removed or is unavailable on Roblox.' })
    return json({ ok: false, reason: 'unknown', message: `Roblox did not return a playable file (status ${r.status}).` })
  } catch (e) {
    return json({ ok: false, reason: 'error', message: `Lookup failed: ${(e as Error).message}` }, 200)
  }
})
