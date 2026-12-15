import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useLibrary } from '../context/Library'
import { useAudios } from '../hooks/useAudios'
import { AudioCard } from '../components/AudioCard'
import { Empty, PageHead } from '../components/ui'
import { BrowseView } from './Browse'
import type { Category } from '../lib/types'

export function useCounts() {
  const { version } = useLibrary()
  const [m, setM] = useState<Record<string, number>>({})
  useEffect(() => { supabase.rpc('category_counts').then(({ data }) => data && setM(Object.fromEntries((data as any[]).map((r) => [r.category_id, Number(r.n)])))) }, [version])
  return m
}

export default function Categories() {
  const { categories } = useLibrary(), counts = useCounts()
  const group = (kind: string, title: string) => {
    const list = categories.filter((c) => c.kind === kind)
    return (
      <section className="mb-10"><h2 className="mb-3 text-xl font-semibold">{title}</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {list.map((c) => (
            <Link key={c.id} to={`/category/${c.slug}`} className="panel group flex flex-col p-4 transition hover:-translate-y-0.5 hover:border-accent/50">
              <div className="flex items-center justify-between"><span className="font-display text-lg font-semibold">{c.name}</span><ArrowRight className="h-4 w-4 text-mute transition group-hover:translate-x-1 group-hover:text-accent" /></div>
              <p className="mt-1 line-clamp-2 flex-1 text-sm text-mute">{c.description}</p>
              <div className="mt-3 text-xs text-mute"><b className="text-ink">{(counts[c.id] ?? 0).toLocaleString()}</b> audio</div>
            </Link>))}
        </div>
      </section>)
  }
  return <><PageHead title="Categories" sub="Browse by genre or sound type." />{categories.length ? <>{group('music', 'Music')}{group('sfx', 'Sound effects')}</> : <Empty title="No categories yet" hint="An admin needs to create categories." />}</>
}

export function CategoryPage() {
  const { slug } = useParams(), { categories } = useLibrary(), counts = useCounts()
  const cat: Category | undefined = categories.find((c) => c.slug === slug)
  const pop = useAudios({ sort: 'played', category: cat?.id ?? '00000000-0000-0000-0000-000000000000' }, 6)
  const recent = useAudios({ sort: 'newest', category: cat?.id ?? '00000000-0000-0000-0000-000000000000' }, 6)
  if (!cat) return categories.length ? <Empty title="Category not found" action={{ to: '/categories', label: 'All categories' }} /> : null
  const row = (title: string, r: typeof pop) => r.items.length > 0 && (
    <section className="mb-8"><h2 className="mb-2 text-lg font-semibold">{title}</h2>
      <div className="-mx-2 flex gap-1 overflow-x-auto px-2 pb-2">{r.items.map((a) => <AudioCard key={a.id} a={a} list={r.items} className="w-40 shrink-0 sm:w-44" />)}</div></section>)
  return (
    <>
      <PageHead title={cat.name} sub={`${cat.description ?? ''} ${(counts[cat.id] ?? 0).toLocaleString()} audio in this category.`} />
      {row('Popular', pop)}{row('Recently added', recent)}
      <h2 className="mb-3 text-lg font-semibold">All in {cat.name}</h2>
      <BrowseView fixedCategory={cat.id} />
    </>
  )
}
