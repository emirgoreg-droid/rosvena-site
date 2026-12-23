import type { MetadataRoute } from 'next'
import { origin } from '@/lib/brand'

export default function robots(): MetadataRoute.Robots {
  // Let crawlers see the noindex response headers on private paths.
  return { rules: { userAgent: '*', allow: '/' }, sitemap: origin + '/sitemap.xml' }
}
