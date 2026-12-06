import { en } from './en'
import { id } from './id'
import type { SiteContent } from './types'

export type Locale = 'en' | 'id'

export const contents: Record<Locale, SiteContent> = { en, id }
export type { SiteContent }
