export function imageKey(product: string, image: string) {
  const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/
  if (!uuid.test(product) || !uuid.test(image)) throw new Error("Invalid image ID")
  return `products/${product}/${image}.webp`
}

export function imageUrl(product: string, image: string | undefined, path: string, preview = false) {
  if (/^\/images\/(?:[\w-]+\/)*[\w-]+\.(?:png|jpe?g|webp|avif)$/.test(path)) return path
  if (!image || path !== imageKey(product, image)) return null
  return `/api/product-images/${product}?image=${image}${preview ? "&preview=1" : ""}`
}
