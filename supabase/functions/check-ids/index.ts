// Supabase Edge Function (Deno). Roblox's web APIs do not allow browser (CORS) requests,
// so the site calls this function, which asks Roblox from the server side.
// Deploy:  supabase functions deploy check-ids      (free tier)

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } })

async function getJson(url: string) {
  const r = await fetch(url, { headers: { Accept: 'application/json' } })
  let body: any = null
  try { body = await r.json() } catch { /* not json */ }
  return { status: r.status, body }
}

async function check(id: string) {
  const unknown = (note: string, extra = {}) => ({ id, status: 'unknown', verified: false, note, ...extra })
  try {
    const det = await getJson(`https://economy.roblox.com/v2/assets/${id}/details`)
    if (det.status === 429 || det.status >= 500) return unknown('Roblox rate-limited or unavailable. Try again later.')
    if (det.status === 400 || det.status === 404) return { id, status: 'deleted', verified: true, note: 'Roblox reports no asset with this ID.' }
    if (det.status !== 200 || !det.body) return unknown(`Unexpected response from Roblox (${det.status}).`)
    const d = det.body
    if (d.AssetTypeId !== 3) return { id, status: 'invalid', verified: true, name: d.Name, note: `Asset exists but is not audio (asset type ${d.AssetTypeId}).` }
    const base = { id, name: d.Name as string, creator: d.Creator?.Name as string | undefined }

    const del = await getJson(`https://assetdelivery.roblox.com/v2/assetId/${id}`)
    if (del.status === 200 && del.body?.locations?.length) return { ...base, status: 'available', verified: true, note: 'Audio file is publicly deliverable.' }
    const err = JSON.stringify(del.body?.errors ?? '').toLowerCase()
    if (err.includes('private')) return { ...base, status: 'private', verified: true, note: 'Audio is private.' }
    if (del.status === 401 || del.status === 403 || err.includes('permission') || err.includes('authenticat'))
      return { ...base, status: 'restricted', verified: true, note: 'Exists, but needs permission or login to access.' }
    if (del.status === 404) return { ...base, status: 'deleted', verified: true, note: 'Asset record exists but its file is unavailable (removed or moderated).' }
    if (del.status === 429) return { ...base, ...unknown('Roblox rate-limited this check. Try again later.') }
    return { ...base, ...unknown('Asset exists and is audio, but access could not be determined.') }
  } catch (e) {
    return unknown(`Check failed: ${(e as Error).message}`)
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const { ids } = await req.json()
    if (!Array.isArray(ids)) return json({ error: 'ids must be an array' }, 400)
    const clean = [...new Set(ids.map(String).filter((x) => /^\d{1,19}$/.test(x)))].slice(0, 50)
    const results: unknown[] = new Array(clean.length)
    let next = 0
    await Promise.all(Array.from({ length: 4 }, async () => {
      while (next < clean.length) { const i = next++; results[i] = await check(clean[i]) }
    }))
    return json({ results })
  } catch (e) {
    return json({ error: (e as Error).message }, 400)
  }
})
