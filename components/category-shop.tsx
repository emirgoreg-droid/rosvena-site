"use client"

import Link from "next/link"
import { useState } from "react"
import {
  ChevronRight,
  SlidersHorizontal,
  ShoppingBag,
  SearchX,
  X,
} from "lucide-react"

import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import { ProductCard } from "@/components/product-card"
import { demoProducts } from "@/lib/demo-products"

import {
  getProductsByCategory,
  filterProducts,
  products as catalogProducts,
  type ProductCategory,
  type ProductSort,
} from "@/lib/products"

interface CategoryShopProps {
  title: string
  description: string
  subcategories: string[]
  category?: ProductCategory
  newOnly?: boolean
  allProducts?: boolean
  searchQuery?: string
}

export function CategoryShop({
  title,
  description,
  subcategories,
  category,
  newOnly = false,
  allProducts = false,
  searchQuery = "",
}: CategoryShopProps) {
  const [filterOpen, setFilterOpen] = useState(false)
  const [selectedCategories, setSelectedCategories] =
    useState<string[]>([])
  const [minPrice, setMinPrice] = useState("")
  const [maxPrice, setMaxPrice] = useState("")
  const [inStock, setInStock] = useState(false)
  const [sort, setSort] = useState<ProductSort>("recommended")

  const realProducts = newOnly
    ? catalogProducts.filter((product) => product.isNew)
    : allProducts
      ? catalogProducts
      : category
        ? getProductsByCategory(category)
        : []

  const isDemo =
    process.env.NODE_ENV === "development" &&
    category === "banyo" &&
    realProducts.length === 0

  const products = filterProducts(
    isDemo ? demoProducts : realProducts,
    { search: searchQuery }
  )

  const filterByCategory = newOnly || allProducts

  const minimum =
    minPrice.trim() === "" ? undefined : Number(minPrice)

  const maximum =
    maxPrice.trim() === "" ? undefined : Number(maxPrice)

  const invalidPrice =
    (minimum !== undefined &&
      (!Number.isFinite(minimum) || minimum < 0)) ||
    (maximum !== undefined &&
      (!Number.isFinite(maximum) || maximum < 0)) ||
    (minimum !== undefined &&
      maximum !== undefined &&
      minimum > maximum)

  const filteredProducts = filterProducts(products, {
    categories: filterByCategory ? selectedCategories : [],
    subcategories: filterByCategory ? [] : selectedCategories,
    minPrice: invalidPrice ? undefined : minimum,
    maxPrice: invalidPrice ? undefined : maximum,
    inStock,
    sort,
  })

  const activeFilters =
    selectedCategories.length +
    Number(minPrice !== "") +
    Number(maxPrice !== "") +
    Number(inStock)

  function toggleCategory(value: string) {
    setSelectedCategories((previous) =>
      previous.includes(value)
        ? previous.filter((item) => item !== value)
        : [...previous, value]
    )
  }

  function clearFilters() {
    setSelectedCategories([])
    setMinPrice("")
    setMaxPrice("")
    setInStock(false)
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F4F1] text-[#242321]">
      <Header />

      <main className="flex-1">
        <div className="mx-auto max-w-[1600px] px-5 md:px-10 lg:px-14">

          {/* BREADCRUMB */}
          <nav
            aria-label="Sayfa yolu"
            className="flex flex-wrap items-center gap-2 pb-6 pt-12 text-xs text-[#77736D]"
          >
            <Link href="/" className="transition-colors hover:text-[#A17C4D]">
              Ana Sayfa
            </Link>

            <ChevronRight size={12} />

            <Link
              href="/kategoriler"
              className="transition-colors hover:text-[#A17C4D]"
            >
              Kategoriler
            </Link>

            <ChevronRight size={12} />

            <span aria-current="page" className="font-medium text-[#242321]">
              {title}
            </span>
          </nav>

          {/* CATEGORY TITLE */}
          <section className="pb-7 pt-3">
            <h1 className="font-serif text-3xl tracking-tight md:text-4xl">
              {title}
            </h1>

            <p className="mt-3 text-sm leading-6 text-[#77736D]">
              {description}
            </p>
          </section>

          {/* PRODUCT TOOLBAR */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-y border-[#E2DED7] py-4">

            <div className="flex items-center gap-4">
              <button
                type="button"
                aria-expanded={filterOpen}
                aria-controls="category-filters"
                onClick={() => setFilterOpen(!filterOpen)}
                className="inline-flex items-center gap-2 rounded-md border border-[#DCD8D1] bg-[#FCFBF9] px-4 py-3 text-xs font-medium transition-colors hover:border-[#B58B55]"
              >
                <SlidersHorizontal size={16} strokeWidth={1.5} />
                Filtrele

                {activeFilters > 0 && (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#242321] px-1 text-[10px] text-white">
                    {activeFilters}
                  </span>
                )}
              </button>

              <span
                aria-live="polite"
                className="text-xs text-[#77736D]"
              >
                {filteredProducts.length} {isDemo ? "temsili ürün" : "ürün"}
              </span>
            </div>

            <select
              value={sort}
              onChange={(event) =>
                setSort(event.target.value as ProductSort)
              }
              disabled={products.length === 0}
              aria-label="Ürün sıralaması"
              className="rounded-md border border-[#DCD8D1] bg-[#FCFBF9] px-4 py-3 text-xs text-[#57534E] disabled:opacity-70"
            >
              <option value="recommended">Önerilen sıralama</option>
              <option value="price-asc">En düşük fiyat</option>
              <option value="price-desc">En yüksek fiyat</option>
              <option value="newest">Yeni ürünler önce</option>
              <option value="name-asc">Ürün adı: A-Z</option>
              <option value="name-desc">Ürün adı: Z-A</option>
            </select>
          </div>

          {/* FILTER PANEL */}
          {filterOpen && (
            <aside
              id="category-filters"
              aria-label="Ürün filtreleri"
              className="mt-5 rounded-lg border border-[#E2DED7] bg-[#FCFBF9] p-5 md:p-6"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">
                  Filtreler
                </h2>

                <div className="flex items-center gap-5">
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="text-xs text-[#957344] underline underline-offset-4 hover:text-[#242321]"
                  >
                    Temizle
                  </button>

                  <button
                    type="button"
                    aria-label="Filtreleri kapat"
                    onClick={() => setFilterOpen(false)}
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>

              {/* SUBCATEGORIES */}
              <div className="mt-5 border-t border-[#E2DED7] pt-5">
                <h3 className="mb-4 text-xs font-semibold">
                  Ürün kategorileri
                </h3>

                <div className="flex flex-wrap gap-2">
                  {subcategories.map((item) => {
                    const selected =
                      selectedCategories.includes(item)

                    return (
                      <button
                        key={item}
                        type="button"
                        disabled={products.length === 0}
                        aria-pressed={selected}
                        onClick={() => toggleCategory(item)}
                        className={`rounded-md border px-4 py-2.5 text-xs transition-colors disabled:opacity-60 ${
                          selected
                            ? "border-[#242321] bg-[#242321] text-white"
                            : "border-[#E2DED7] text-[#77736D] hover:border-[#B58B55]"
                        }`}
                      >
                        {item}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* PRICE AND STOCK */}
              <div className="mt-6 grid gap-6 border-t border-[#E2DED7] pt-6 md:grid-cols-2">
                <div>
                  <h3 className="mb-4 text-xs font-semibold">
                    Fiyat aralığı
                  </h3>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="text-xs text-[#77736D]">
                      En düşük fiyat (TL)
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={minPrice}
                        disabled={products.length === 0}
                        onChange={(event) =>
                          setMinPrice(event.target.value)
                        }
                        placeholder="0"
                        className="mt-2 w-full rounded-md border border-[#E2DED7] bg-[#F5F4F1] px-3 py-3 text-sm text-[#242321] outline-none focus:border-[#B58B55]"
                      />
                    </label>

                    <label className="text-xs text-[#77736D]">
                      En yüksek fiyat (TL)
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={maxPrice}
                        disabled={products.length === 0}
                        onChange={(event) =>
                          setMaxPrice(event.target.value)
                        }
                        placeholder="Maksimum"
                        className="mt-2 w-full rounded-md border border-[#E2DED7] bg-[#F5F4F1] px-3 py-3 text-sm text-[#242321] outline-none focus:border-[#B58B55]"
                      />
                    </label>
                  </div>

                  {invalidPrice && (
                    <p role="alert" className="mt-3 text-xs text-red-700">
                      Geçerli bir fiyat aralığı giriniz.
                    </p>
                  )}
                </div>

                <div>
                  <h3 className="mb-4 text-xs font-semibold">
                    Stok durumu
                  </h3>

                  <label className="flex items-center gap-3 text-xs text-[#57534E]">
                    <input
                      type="checkbox"
                      checked={inStock}
                      disabled={products.length === 0}
                      onChange={(event) =>
                        setInStock(event.target.checked)
                      }
                      className="h-4 w-4 accent-[#242321]"
                    />
                    Yalnızca stoktaki ürünler
                  </label>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E2DED7] pt-5">
                <p className="text-xs text-[#77736D]">
                  {products.length === 0
                    ? "Ürünler eklendiğinde filtreleme aktif olacaktır."
                    : `${filteredProducts.length} sonuç bulundu.`}
                </p>

                <button
                  type="button"
                  disabled={invalidPrice}
                  onClick={() => setFilterOpen(false)}
                  className="rounded-md bg-[#242321] px-6 py-3 text-xs font-medium text-white transition-colors hover:bg-[#A17C4D] disabled:opacity-50"
                >
                  Sonuçları Göster
                </button>
              </div>
            </aside>
          )}

          {/* PRODUCT AREA */}
          <section className="min-h-[420px] py-10 md:py-14">
            {filteredProducts.length > 0 ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-5 lg:grid-cols-4 lg:gap-6">
                {filteredProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    detailEnabled
                  />
                ))}
              </div>
            ) : (
              <div className="flex min-h-[320px] flex-col items-center justify-center text-center">

                <div className="flex h-16 w-16 items-center justify-center rounded-full border border-[#E2DED7] bg-[#EDEBE7]">
                  {products.length > 0 ? (
                    <SearchX
                      size={27}
                      strokeWidth={1.2}
                      className="text-[#A17C4D]"
                    />
                  ) : (
                    <ShoppingBag
                      size={27}
                      strokeWidth={1.2}
                      className="text-[#A17C4D]"
                    />
                  )}
                </div>

                <h2 className="mt-6 font-serif text-2xl">
                  {products.length > 0 || searchQuery
                    ? "Sonuç bulunamadı."
                    : "Ürünler yakında burada."}
                </h2>

                <p className="mt-3 max-w-sm text-sm leading-6 text-[#77736D]">
                  {products.length > 0
                    ? "Seçtiğiniz filtrelere uygun ürün bulunamadı. Filtrelerinizi değiştirmeyi deneyebilirsiniz."
                    : searchQuery
                      ? "Aradığınız ifadeye uygun ürün bulunamadı. Farklı bir kelime ile tekrar aramayı deneyebilirsiniz."
                      : "Koleksiyonumuz satışa hazırlanıyor."}
                </p>

                {products.length > 0 ? (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="mt-6 rounded-md bg-[#242321] px-6 py-3 text-xs font-medium text-white transition-colors hover:bg-[#A17C4D]"
                  >
                    Filtreleri Temizle
                  </button>
                ) : (
                  <Link
                    href={searchQuery ? "/urunler" : "/kategoriler"}
                    className="mt-6 rounded-md bg-[#242321] px-6 py-3 text-xs font-medium text-white transition-colors hover:bg-[#A17C4D]"
                  >
                    {searchQuery ? "Tüm Ürünleri Gör" : "Diğer Kategoriler"}
                  </Link>
                )}
              </div>
            )}
          </section>

        </div>
      </main>

      <Footer />
    </div>
  )
}
