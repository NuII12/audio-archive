export type Kind = 'music' | 'sfx'
export type Status = 'pending' | 'approved' | 'rejected'
export interface Category { id: string; slug: string; name: string; kind: Kind; description: string | null; sort_order: number }
export interface Audio {
  id: string; roblox_id: number; name: string; artist: string | null; category_id: string | null; kind: Kind
  tags: string[]; thumbnail_url: string | null; preview_url: string | null; description: string | null
  duration_seconds: number | null; status: Status; featured: boolean; loud: boolean
  play_count: number; save_count: number; submitted_by: string | null; uploader_name: string | null
  created_at: string; updated_at: string
}
export interface Profile { id: string; username: string; role: 'user' | 'admin'; banned: boolean; created_at: string }
export interface Collection { id: string; name: string }
export interface SiteStats { songs: number; sfx: number; submissions: number; pending: number; contributors: number; categories: number; plays: number }
