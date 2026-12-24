/**
 * Kasa Asistanı'na gönderilecek belgeyi hazırlar: fotoğraflar küçültülüp JPEG'e çevrilir (≈200–400 KB),
 * PDF olduğu gibi gönderilir. Belge sunucuda saklanmaz.
 */
export type AsistanEk = { mediaType: 'image/jpeg' | 'application/pdf'; veri: string; ad: string; onizleme?: string }

const MAKS_PDF_BAYT = 6 * 1024 * 1024
const MAKS_KENAR = 1600

function dosyayiBase64Oku(f: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result).split(',')[1] ?? '')
    r.onerror = () => reject(new Error('Dosya okunamadı.'))
    r.readAsDataURL(f)
  })
}

async function resmiKucult(f: Blob): Promise<string> {
  const url = URL.createObjectURL(f)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image()
      i.onload = () => resolve(i)
      i.onerror = () => reject(new Error('Fotoğraf açılamadı. JPG veya PNG deneyin.'))
      i.src = url
    })
    const oran = Math.min(1, MAKS_KENAR / Math.max(img.naturalWidth, img.naturalHeight))
    const c = document.createElement('canvas')
    c.width = Math.round(img.naturalWidth * oran)
    c.height = Math.round(img.naturalHeight * oran)
    const ctx = c.getContext('2d')
    if (!ctx) throw new Error('Fotoğraf işlenemedi.')
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, c.width, c.height)
    ctx.drawImage(img, 0, 0, c.width, c.height)
    return c.toDataURL('image/jpeg', 0.82)
  } finally {
    URL.revokeObjectURL(url)
  }
}

export async function belgeHazirla(f: File): Promise<AsistanEk> {
  const ad = f.name || 'belge'
  if (f.type === 'application/pdf' || /\.pdf$/i.test(ad)) {
    if (f.size > MAKS_PDF_BAYT) throw new Error('PDF en fazla 6 MB olabilir.')
    return { mediaType: 'application/pdf', veri: await dosyayiBase64Oku(f), ad }
  }
  if (f.type.startsWith('image/')) {
    const dataUrl = await resmiKucult(f)
    return { mediaType: 'image/jpeg', veri: dataUrl.split(',')[1] ?? '', ad, onizleme: dataUrl }
  }
  throw new Error('Yalnız fotoğraf (JPG, PNG) veya PDF yükleyebilirsiniz.')
}
