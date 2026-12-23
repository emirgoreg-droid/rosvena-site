import type { Metadata } from 'next'

export const origin = 'https://rosvena.com'
export const summary = 'ROSVENA, banyo, mutfak ve yaşam alanları için ev düzeni ve kişisel bakım kategorilerini bir araya getirir.'
const logo = origin + '/rosvena-r-512.png'

export function publicPage(path: '/' | '/kategoriler', title: string, description: string): Metadata {
  const url = new URL(path, origin).href
  return {
    title, description,
    alternates: { canonical: url },
    openGraph: {
      type: 'website', locale: 'tr_TR', siteName: 'ROSVENA', url, title, description,
      images: [{ url: logo, width: 512, height: 512, alt: 'ROSVENA altın R amblemi' }],
    },
  }
}

const organization = { '@id': origin + '/#organization' }
export const brandGraph = {
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'Organization', ...organization, name: 'ROSVENA', url: origin + '/', logo, description: summary },
    { '@type': 'WebSite', '@id': origin + '/#website', name: 'ROSVENA', url: origin + '/',
      inLanguage: 'tr-TR', publisher: organization, description: summary },
  ],
}
