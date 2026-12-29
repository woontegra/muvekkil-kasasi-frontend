import { apiFetch } from './client'

export type AsistanDurum = {
  ok: true
  aktif: boolean
  /** Bilgilendirme metni değişti; büro sahibinin yeniden onayı bekleniyor. */
  guncellendi?: boolean
  /** Büro sahibi asistanı kapattı. */
  kapatildi?: boolean
  kalanKredi: number
  komutKredi: number
  belgeKredi: number
  yillikUcretsizKredi: number
  kvkkMetni: string
  yapilandirildi: boolean
  ayarlayabilir: boolean
}

export type AsistanPlanAdimi = { tur: string; baslik: string; satirlar: string[] }
export type AsistanPlan = { id: string; adimlar: AsistanPlanAdimi[] }
export type AsistanGecmis = { rol: 'kullanici' | 'asistan'; metin: string }
export type AsistanOnizleYanit = { ok: true; cevap: string; plan: AsistanPlan | null; kalanKredi: number }
export type AsistanSonuc = {
  baslik: string
  durum: 'TAMAM' | 'HATA' | 'YAPILMADI'
  mesaj?: string
  muvekkilId?: string
  dosyaId?: string
}
export type AsistanUygulaYanit = { ok: true; cevap: string; sonuclar: AsistanSonuc[] }

export const ASISTAN_DURUM_QUERY_KEY = ['asistan-durum'] as const

export function getAsistanDurum(): Promise<AsistanDurum> {
  return apiFetch<AsistanDurum>('/api/v1/asistan/durum')
}

export function setAsistanAktif(aktif: boolean): Promise<{ ok: true; aktif: boolean }> {
  return apiFetch('/api/v1/asistan/ayar', { method: 'POST', body: JSON.stringify({ aktif }) })
}

export function asistanOnizle(body: {
  mesaj: string
  gecmis: AsistanGecmis[]
  sesli: boolean
  ek?: { mediaType: string; veri: string } | null
  belgeOnay?: boolean
}): Promise<AsistanOnizleYanit> {
  return apiFetch('/api/v1/asistan/onizle', {
    method: 'POST',
    body: JSON.stringify({ ...body, kaynak: 'web' })
  })
}

export function asistanUygula(planId: string): Promise<AsistanUygulaYanit> {
  return apiFetch('/api/v1/asistan/uygula', { method: 'POST', body: JSON.stringify({ planId }) })
}

export type AsistanGonderim = {
  id: string
  tarih: string
  adSoyad: string | null
  belge: boolean
  kaynak: string
  gizlenen: Record<string, number>
  komut: string
  icerik: unknown
  kalemler: string[]
}

export function listAsistanGonderilenler(p: { limit: number; offset: number }): Promise<{ ok: true; hepsi: boolean; toplam: number; items: AsistanGonderim[] }> {
  return apiFetch(`/api/v1/asistan/gonderilenler?limit=${p.limit}&offset=${p.offset}`)
}

// ---------------------------------------------------------------- kredi

export type AsistanKrediPaketi = { id: string; krediAdedi: number; label: string; fiyatTL: number; aktif: boolean }

export type AsistanPaketTalebi = {
  id: string
  tenantId: string
  packageId: string
  krediAdedi: number
  fiyatTL: number
  paymentReference: string
  durum: 'BEKLIYOR' | 'ONAYLANDI' | 'REDDEDILDI' | 'IPTAL'
  adminNotu: string | null
  createdAt: string
  approvedAt: string | null
}

export type AsistanKrediOzet = {
  ok: true
  bakiye: number
  dusukBakiye: boolean
  yillikUcretsizKredi: number
  komutKredi: number
  belgeKredi: number
  paketler: AsistanKrediPaketi[]
  bekleyenPackageIds: string[]
  satinAlabilir: boolean
}

export const ASISTAN_KREDI_QUERY_KEY = ['asistan-kredi'] as const
export const ASISTAN_KREDI_TALEP_QUERY_KEY = ['asistan-kredi-talepleri'] as const

export function getAsistanKredi(): Promise<AsistanKrediOzet> {
  return apiFetch('/api/v1/asistan/kredi')
}

export function listAsistanKrediTalepleri(): Promise<{ ok: true; items: AsistanPaketTalebi[] }> {
  return apiFetch('/api/v1/asistan/kredi/talepler')
}

export function createAsistanKrediTalebi(
  packageId: string
): Promise<{ ok: true; talep: AsistanPaketTalebi; alreadyExists: boolean; message: string }> {
  return apiFetch('/api/v1/asistan/kredi/talepler', { method: 'POST', body: JSON.stringify({ packageId }) })
}
