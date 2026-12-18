
import type { Metadata } from 'next'
import { Playfair_Display, Inter } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import RosvenaAIChat from '../components/rosvena-ai-chat'
import { FavoritesProvider } from '@/components/favorites-provider'
import { CartProvider } from '@/components/cart-provider'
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
  description: 'ROSVENA, eviniz için pratik, estetik ve kullanışlı çözümler sunar.',
  icons: {
    icon: '/rosvena-logo-yeni.png',
    apple: '/rosvena-logo-yeni.png',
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
        <FavoritesProvider>
          <CartProvider>
            {children}
          </CartProvider>
        </FavoritesProvider>
        <RosvenaAIChat />
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
