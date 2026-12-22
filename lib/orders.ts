export function orderStatus(value: string) {
  switch (value) {
    case "reserved": return "Geçici stok rezervasyonu"
    case "cancelled": return "İptal edildi"
    case "expired": return "Rezervasyon süresi doldu"
    default: return "Durum alınamadı"
  }
}
