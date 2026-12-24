import { apiFetch } from './client'

export type AsistanDurum = {
  ok: true
  aktif: boolean
  buAy: number
  limit: number
  kvkkMetni: string
  yapilandirildi: boolean
  ayarlayabilir: boolean
}

export type AsistanPlanAdimi = { tur: string; baslik: string; satirlar: string[] }
export type AsistanPlan = { id: string; adimlar: AsistanPlanAdimi[] }
export type AsistanGecmis = { rol: 'kullanici' | 'asistan'; metin: string }
export type AsistanOnizleYanit = { ok: true; cevap: string; plan: AsistanPlan | null }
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
}): Promise<AsistanOnizleYanit> {
  return apiFetch('/api/v1/asistan/onizle', {
    method: 'POST',
    body: JSON.stringify({ ...body, kaynak: 'web' })
  })
}

export function asistanUygula(planId: string): Promise<AsistanUygulaYanit> {
  return apiFetch('/api/v1/asistan/uygula', { method: 'POST', body: JSON.stringify({ planId }) })
}
