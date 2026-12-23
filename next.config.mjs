/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      ],
    }, {
      source: '/:section(api|auth|hesabim|hesap|uyelik|uye-ol|giris-yap|yonetim|admin|sepet|favoriler|siparis-hazirla|siparisler|odeme|checkout|sifremi-unuttum|sifre-yenile|e-posta-dogrula)/:path*',
      headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' }],
    }]
  },
  images: {
    unoptimized: true,
  },
}

export default nextConfig
