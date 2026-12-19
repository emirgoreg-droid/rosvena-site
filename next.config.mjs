const codespacesHost =
  process.env.CODESPACE_NAME &&
  process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN
    ? `${process.env.CODESPACE_NAME}-3000.${process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN}`
    : null

const isDevelopment =
  process.env.NODE_ENV === "development"

/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: false,
  },
  images: {
    unoptimized: true,
  },
  experimental: {
    serverActions: {
      allowedOrigins: [
        "rosvena.com",
        ...(isDevelopment && codespacesHost
          ? [codespacesHost, "localhost:3000"]
          : []),
      ],
    },
  },
}

export default nextConfig
