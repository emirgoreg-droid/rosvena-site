import { notFound } from "next/navigation"
import { directory, published } from "@/lib/catalog-server"
import { CategoryShop, type CategoryShopProps } from "@/components/category-shop"
import { CatalogUnavailable } from "@/components/catalog-state"

export async function CatalogListing(props: Omit<CategoryShopProps, "items" | "isDemo" | "subcategories">) {
  const [groups, items] = await Promise.all([
    directory(), published({ category: props.category, newOnly: props.newOnly }),
  ])
  if (!groups || !items) return <CatalogUnavailable />
  const current = groups.find(group => group.slug === props.category)
  if (props.category && !current) notFound()
  const isDemo = process.env.NODE_ENV === "development" && props.category === "banyo" && !items.length
  const shown = isDemo ? (await import("@/lib/demo-products")).demoProducts : items
  return <CategoryShop {...props}
    title={current?.name ?? props.title}
    description={current?.description || props.description}
    items={shown} isDemo={isDemo}
    subcategories={current ? current.children : groups.map(group => group.name)}
  />
}
