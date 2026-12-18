
import Image from "next/image"
import Link from "next/link"
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  HeartHandshake,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Wrench,
} from "lucide-react"

import { Header } from "@/components/header"
import { Footer } from "@/components/footer"

const benefits = [
  {
    icon: Wrench,
    title: "Delmeden Düzen",
    description:
      "Uygun yüzeylerde delme gerektirmeyen çözümlerle yaşam alanlarını daha kullanışlı hâle getirmeyi hedefliyoruz.",
  },
  {
    icon: Sparkles,
    title: "Estetik ve İşlevsellik",
    description:
      "Günlük ihtiyaçlara cevap veren, aynı zamanda yaşam alanlarının görünümünü tamamlayan ürünler seçiyoruz.",
  },
  {
    icon: CheckCircle2,
    title: "Pratik Kullanım",
    description:
      "Kullanım kolaylığını ve günlük hayata sağlanan faydayı ürün yaklaşımımızın merkezinde tutuyoruz.",
  },
]

const trustItems = [
  {
    icon: ShieldCheck,
    title: "Şeffaf Bilgilendirme",
    description:
      "Ürün özelliklerini ve kullanım koşullarını açık ve anlaşılır biçimde paylaşmayı önemsiyoruz.",
  },
  {
    icon: MessageCircle,
    title: "İletişime Açık",
    description:
      "Sorularınızı, önerilerinizi ve geri bildirimlerinizi önemsiyoruz.",
  },
  {
    icon: HeartHandshake,
    title: "Memnuniyet Odaklı",
    description:
      "Alışveriş deneyiminin her aşamasında güvene dayalı ilişkiler kurmayı hedefliyoruz.",
  },
]

export default function HakkimizdaPage() {
  return (
    <main className="min-h-screen overflow-hidden bg-[#FAF8F4] text-[#292720]">
      <Header />

      {/* HERO */}
      <section className="relative isolate min-h-[560px] overflow-hidden bg-[#28231E] md:min-h-[700px]">
        <Image
          src="/images/markamiz/rosvena-hero.png"
          alt="ROSVENA delmeden düzen konsepti"
          fill
          priority
          sizes="100vw"
          className="object-cover object-center"
        />

        <div className="absolute inset-0 bg-gradient-to-r from-[#211D19]/80 via-[#211D19]/30 to-transparent" />

        <div className="relative z-10 mx-auto flex min-h-[560px] max-w-7xl items-center px-6 py-24 md:min-h-[700px] md:px-12">
          <div className="max-w-xl">
            <span className="text-xs font-semibold tracking-[0.3em] text-[#E6C797]">
              ROSVENA · YAŞAM ALANINI KOLAYLAŞTIR
            </span>

            <h1 className="mt-7 font-serif text-4xl leading-tight text-white md:text-6xl">
              Yaşam alanınızda
              <br />
              <span className="italic text-[#E5BF84]">
                pratik çözümler.
              </span>
            </h1>

            <p className="mt-7 max-w-md text-sm leading-8 text-[#F3E8D9] md:text-base">
              Delmeden düzen, zahmetsiz kullanım ve estetik
              detaylarla günlük yaşamı kolaylaştırmayı amaçlıyoruz.
            </p>

            <Link
              href="#hikayemiz"
              className="group mt-9 inline-flex items-center gap-4 rounded-full border border-[#E5BF84] bg-[#211D19]/30 px-7 py-4 text-xs font-semibold text-[#F7E4C7] backdrop-blur-sm transition-all hover:bg-[#E5BF84] hover:text-[#211D19]"
            >
              ROSVENA'YI TANIYIN
              <ArrowRight
                size={17}
                className="transition-transform group-hover:translate-x-1"
              />
            </Link>
          </div>
        </div>
      </section>

      {/* STORY */}
      <section
        id="hikayemiz"
        className="scroll-mt-24 px-6 py-24 md:px-12 md:py-32"
      >
        <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2 lg:gap-20">
          <div>
            <span className="text-xs font-semibold tracking-[0.3em] text-[#A77B45]">
              MARKA HİKÂYEMİZ
            </span>

            <h2 className="mt-6 font-serif text-4xl leading-tight md:text-5xl">
              Küçük fikirler,
              <br />
              <span className="italic text-[#A77B45]">
                büyük kolaylıklar.
              </span>
            </h2>

            <div className="my-8 h-px w-16 bg-[#B58B55]" />

            <p className="text-sm leading-8 text-[#716B60] md:text-base">
              ROSVENA, günlük yaşamda karşılaşılan küçük düzen
              sorunlarına daha pratik çözümler sunma düşüncesinden
              doğdu.
            </p>

            <p className="mt-5 text-sm leading-8 text-[#716B60] md:text-base">
              Evimizin her köşesinde kullanım kolaylığının ve estetiğin
              bir arada olabileceğine inanıyoruz. Bu nedenle sade,
              kullanışlı ve yaşam alanlarına uyum sağlayan ürünleri
              bir araya getirmeye odaklanıyoruz.
            </p>
          </div>

          <div className="relative bg-[#F0EAE0] p-8 md:p-12">
            <span className="font-serif text-6xl text-[#B58B55]/50">
              “
            </span>

            <p className="mt-3 font-serif text-2xl leading-relaxed md:text-3xl">
              Güzel bir yaşam alanı, yalnızca nasıl göründüğüyle
              değil, hayatı ne kadar kolaylaştırdığıyla da anlam kazanır.
            </p>

            <div className="mt-9 h-px w-16 bg-[#B58B55]" />

            <p className="mt-6 text-xs font-semibold tracking-[0.25em] text-[#A77B45]">
              ROSVENA FELSEFESİ
            </p>
          </div>
        </div>
      </section>

      {/* BENEFITS */}
      <section className="bg-[#F0EDE7] px-6 py-24 md:px-12 md:py-28">
        <div className="mx-auto max-w-6xl">
          <div className="text-center">
            <span className="text-xs font-semibold tracking-[0.3em] text-[#A77B45]">
              NEDEN ROSVENA?
            </span>

            <h2 className="mt-6 font-serif text-4xl md:text-5xl">
              Hayatınızı kolaylaştıran detaylar.
            </h2>

            <p className="mx-auto mt-6 max-w-xl text-sm leading-8 text-[#716B60]">
              Her ürün seçimimizin arkasında daha düzenli,
              daha kullanışlı yaşam alanları oluşturma fikri var.
            </p>
          </div>

          <div className="mt-14 grid gap-6 md:grid-cols-3">
            {benefits.map((item) => {
              const Icon = item.icon

              return (
                <div
                  key={item.title}
                  className="border border-[#E1D8CA] bg-[#FAF8F4] p-8 transition-all duration-300 hover:-translate-y-1 hover:border-[#B58B55] hover:shadow-lg"
                >
                  <Icon
                    size={28}
                    strokeWidth={1.4}
                    className="text-[#A77B45]"
                  />

                  <h3 className="mt-8 font-serif text-2xl">
                    {item.title}
                  </h3>

                  <p className="mt-5 text-sm leading-8 text-[#716B60]">
                    {item.description}
                  </p>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* TRUST */}
      <section className="bg-[#25231F] px-6 py-24 text-[#F7F2E9] md:px-12 md:py-28">
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-3xl text-center">
            <span className="text-xs font-semibold tracking-[0.3em] text-[#C9A875]">
              SİZİN İÇİN
            </span>

            <h2 className="mt-6 font-serif text-4xl leading-tight md:text-5xl">
              Güven, küçük detaylarla başlar.
            </h2>

            <p className="mx-auto mt-6 max-w-2xl text-sm leading-8 text-[#CFC6B8]">
              Sadece ürünlerimizle değil, yaklaşımımızla da
              yanınızda olmak istiyoruz.
            </p>
          </div>

          <div className="mt-14 grid gap-6 md:grid-cols-3">
            {trustItems.map((item) => {
              const Icon = item.icon

              return (
                <div
                  key={item.title}
                  className="border border-[#C9A875]/25 bg-white/[0.03] p-8"
                >
                  <Icon
                    size={27}
                    strokeWidth={1.4}
                    className="text-[#C9A875]"
                  />

                  <h3 className="mt-7 font-serif text-xl">
                    {item.title}
                  </h3>

                  <p className="mt-5 text-sm leading-8 text-[#CFC6B8]">
                    {item.description}
                  </p>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* CUSTOMER EXPERIENCE */}
      <section className="px-6 py-24 md:px-12 md:py-28">
        <div className="mx-auto max-w-4xl text-center">
          <span className="text-xs font-semibold tracking-[0.3em] text-[#A77B45]">
            MÜŞTERİ DENEYİMİ
          </span>

          <h2 className="mt-6 font-serif text-4xl md:text-5xl">
            Sizin deneyiminiz, bizim için değerli.
          </h2>

          <p className="mx-auto mt-7 max-w-2xl text-sm leading-8 text-[#716B60] md:text-base">
            ROSVENA'yı geliştirmemize yardımcı olan görüş ve
            önerileri önemsiyoruz. Gerçek müşteri deneyimlerini
            burada paylaşmayı sabırsızlıkla bekliyoruz.
          </p>

          <div className="mx-auto mt-12 max-w-2xl border border-[#E1D8CA] bg-[#F4F0E9] p-9 md:p-12">
            <MessageCircle
              size={30}
              strokeWidth={1.3}
              className="mx-auto text-[#A77B45]"
            />

            <h3 className="mt-6 font-serif text-2xl">
              Sizin hikâyeniz de burada yer alsın.
            </h3>

            <p className="mt-5 text-sm leading-8 text-[#716B60]">
              ROSVENA ile deneyimlerinizi ve önerilerinizi
              bizimle paylaşabilirsiniz. Geri bildirimleriniz,
              markamızı geliştirmemiz için değerli.
            </p>
          </div>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="bg-[#F0EDE7] px-6 py-24 text-center md:px-12 md:py-28">
        <div className="mx-auto max-w-3xl">
          <span className="text-xs font-semibold tracking-[0.3em] text-[#A77B45]">
            ROSVENA'YI KEŞFEDİN
          </span>

          <h2 className="mt-6 font-serif text-4xl leading-tight md:text-5xl">
            Yaşam alanınıza
            <br />
            <span className="italic text-[#A77B45]">
              yeni bir dokunuş.
            </span>
          </h2>

          <p className="mx-auto mt-6 max-w-xl text-sm leading-8 text-[#716B60]">
            Pratik ve estetik yaşam çözümlerimizle tanışın.
            ROSVENA koleksiyonlarını keşfedin.
          </p>

          <Link
            href="/kategoriler"
            className="group mt-9 inline-flex items-center gap-4 rounded-full bg-[#292720] px-9 py-4 text-xs font-semibold text-[#F7F2E9] transition-all duration-300 hover:bg-[#A77B45]"
          >
            KOLEKSİYONU KEŞFET
            <ArrowUpRight
              size={17}
              className="transition-transform group-hover:-translate-y-1 group-hover:translate-x-1"
            />
          </Link>
        </div>
      </section>

      <Footer />
    </main>
  )
}
