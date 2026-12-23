import type { MetadataRoute } from 'next'
import { origin } from '@/lib/brand'

export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: origin + '/' }, { url: origin + '/kategoriler' }]
}
