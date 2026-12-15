import type { ReactNode } from 'react'
import type { Audio } from '../lib/types'
import { cn } from '../lib/util'
import { AudioCard } from './AudioCard'
import { Empty, Spinner } from './ui'

interface P {
  items: Audio[]; loading?: boolean; error?: string | null; view: 'grid' | 'list'; term?: string
  hasMore?: boolean; onMore?: () => void; emptyTitle?: string; emptyHint?: string; emptyAction?: { to: string; label: string }
  extra?: (a: Audio) => ReactNode
}
export const GRID = 'grid grid-cols-2 gap-x-2 gap-y-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6'

export function AudioList({ items, loading, error, view, term, hasMore, onMore, emptyTitle = 'Nothing found', emptyHint = 'Try a different search or clear a filter.', emptyAction, extra }: P) {
  if (error) return <div className="panel border-red-500/40 p-4 text-sm text-red-400">Could not load audio: {error}</div>
  if (loading && !items.length)
    return <div className={view === 'grid' ? GRID : 'space-y-2'}>{Array.from({ length: view === 'grid' ? 12 : 8 }, (_, i) => <div key={i} className={cn('skeleton', view === 'grid' ? 'aspect-[3/4]' : 'h-[72px]')} />)}</div>
  if (!items.length) return <Empty title={emptyTitle} hint={emptyHint} action={emptyAction} />
  return (
    <>
      <div className={view === 'grid' ? GRID : 'flex flex-col'}>
        {items.map((a) => <AudioCard key={a.id} a={a} list={items} view={view} term={term} extra={extra?.(a)} />)}
      </div>
      {hasMore && <div className="mt-6 flex justify-center"><button className="btn" onClick={onMore}>{loading ? <Spinner /> : null}Load more</button></div>}
    </>
  )
}
