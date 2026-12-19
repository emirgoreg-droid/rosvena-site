import "server-only"

export function getSiteUrl(): string {
  const value = process.env.ROSVENA_SITE_URL
    ?.trim()

  if (!value) {
    throw new Error("Site URL is not configured.")
  }

  const url = new URL(value)

  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  ) {
    throw new Error("Invalid site URL.")
  }

  return url.origin
}
