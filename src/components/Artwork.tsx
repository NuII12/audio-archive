import { useState } from 'react'
import { Volume2 } from 'lucide-react'
import type { Audio } from '../lib/types'
import { cn, hash } from '../lib/util'

type A = Pick<Audio, 'roblox_id' | 'thumbnail_url' | 'kind' | 'name'>

/** Uses the submitted thumbnail when it loads; otherwise draws unique artwork derived from the audio ID. */
export function Artwork({ a, className, playing }: { a: A; className?: string; playing?: boolean }) {
  const [bad, setBad] = useState(false)
  if (a.thumbnail_url && !bad)
    return <img src={a.thumbnail_url} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBad(true)} className={cn('bg-surface2 object-cover', className)} />
  const h = hash(String(a.roblox_id)), h1 = h % 360, h2 = (h1 + 50 + (h % 70)) % 360
  return (
    <div className={cn('relative flex items-end justify-center gap-[3px] overflow-hidden px-[12%] pb-[14%]', className)} style={{ background: `linear-gradient(150deg,hsl(${h1} 62% 30%),hsl(${h2} 70% 12%))` }} aria-hidden>
      {Array.from({ length: 13 }, (_, i) => {
        const hgt = 18 + (((h >> (i % 15)) & 7) * 9 + i * 23) % 58
        return <span key={i} className={cn('w-full max-w-[9px] rounded-full bg-white/70', playing && 'origin-bottom animate-eq')} style={{ height: `${hgt}%`, animationDelay: `${i * 70}ms` }} />
      })}
      {a.kind === 'sfx' && <Volume2 className="absolute left-2.5 top-2.5 h-4 w-4 text-white/60" />}
    </div>
  )
}
