
import type { Metadata } from 'next'
import { origin, summary } from '@/lib/brand'
import { Playfair_Display, Inter } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import RosvenaAIChat from '../components/rosvena-ai-chat'
import './globals.css'

const playfair = Playfair_Display({
  subsets: ['latin'],
  weight: ['500', '600'],
  variable: '--font-playfair',
})

const inter = Inter({
  subsets: ['latin'],
  weight: ['300', '400', '500'],
  variable: '--font-inter',
})

export const metadata: Metadata = {
  title: 'ROSVENA | Yaşam Alanını Kolaylaştır',
  metadataBase: new URL(origin),
  applicationName: 'ROSVENA',
  description: summary,
  icons: {
    icon: [96, 48, 32, 192, 512].map(size => ({
      url: `/rosvena-r-${size}.png`, sizes: `${size}x${size}`, type: 'image/png',
    })),
    apple: [{ url: '/rosvena-r-180.png', sizes: '180x180', type: 'image/png' }],
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="tr" className={`${playfair.variable} ${inter.variable}`}>
      <body className="font-sans antialiased">
        {children}
        <RosvenaAIChat />
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
