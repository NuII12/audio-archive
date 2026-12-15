export const LANGS = { en: 'English', fr: 'Français', es: 'Español', de: 'Deutsch' } as const
export type Lang = keyof typeof LANGS
type D = Record<string, Record<Lang, string>>
const dict: D = {
  discover: { en: 'Discover', fr: 'Découvrir', es: 'Descubrir', de: 'Entdecken' },
  categories: { en: 'Categories', fr: 'Catégories', es: 'Categorías', de: 'Kategorien' },
  saved: { en: 'Saved', fr: 'Favoris', es: 'Guardados', de: 'Gespeichert' },
  check: { en: 'Check IDs', fr: 'Vérifier les IDs', es: 'Verificar IDs', de: 'IDs prüfen' },
  add: { en: 'Add a sound', fr: 'Ajouter un son', es: 'Añadir sonido', de: 'Sound hinzufügen' },
  search: { en: 'Search name, artist, tag or ID', fr: 'Nom, artiste, tag ou ID', es: 'Nombre, artista, etiqueta o ID', de: 'Name, Künstler, Tag oder ID' },
  signin: { en: 'Sign in', fr: 'Connexion', es: 'Entrar', de: 'Anmelden' },
  signout: { en: 'Sign out', fr: 'Déconnexion', es: 'Salir', de: 'Abmelden' },
  songs: { en: 'Songs', fr: 'Chansons', es: 'Canciones', de: 'Songs' },
  sfx: { en: 'Sound effects', fr: 'Effets sonores', es: 'Efectos de sonido', de: 'Soundeffekte' },
  community: { en: 'Community', fr: 'Communauté', es: 'Comunidad', de: 'Community' },
  headline: { en: 'Find the sound. Copy the ID.', fr: 'Trouvez le son. Copiez l’ID.', es: 'Encuentra el sonido. Copia el ID.', de: 'Sound finden. ID kopieren.' },
  copyid: { en: 'Copy ID', fr: 'Copier l’ID', es: 'Copiar ID', de: 'ID kopieren' },
}
export const translate = (lang: Lang, k: string) => dict[k]?.[lang] ?? dict[k]?.en ?? k
