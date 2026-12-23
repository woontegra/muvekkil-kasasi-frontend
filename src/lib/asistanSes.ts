/**
 * Tarayıcının kendi ses özellikleri (ücretsiz): konuşmayı yazıya çevirme ve Türkçe sesli okuma.
 * Chrome ve Edge Türkçe ses tanımayı destekler; desteklenmeyen tarayıcıda mikrofon düğmesi gizlenir.
 */

type SR = {
  lang: string
  interimResults: boolean
  continuous: boolean
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}

function srSinifi(): (new () => SR) | null {
  const w = window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

export function sesTanimaVarMi(): boolean {
  return typeof window !== 'undefined' && srSinifi() !== null
}

export type DinlemeOturumu = { durdur: () => void; iptal: () => void }

export function dinlemeBaslat(cb: {
  araMetin: (metin: string) => void
  bitti: (metin: string) => void
  hata: (mesaj: string) => void
}): DinlemeOturumu | null {
  const Sinif = srSinifi()
  if (!Sinif) return null
  const sr = new Sinif()
  sr.lang = 'tr-TR'
  sr.interimResults = true
  sr.continuous = true
  let son = ''
  sr.onresult = (e) => {
    let metin = ''
    for (let i = 0; i < e.results.length; i++) metin += e.results[i]![0]!.transcript
    son = metin.trim()
    cb.araMetin(son)
  }
  sr.onerror = (e) => {
    if (e.error === 'not-allowed' || e.error === 'service-not-allowed') cb.hata('Mikrofon izni verilmedi. Tarayıcı ayarlarından izin verin.')
    else if (e.error !== 'aborted' && e.error !== 'no-speech') cb.hata('Ses anlaşılamadı, tekrar deneyin.')
  }
  sr.onend = () => cb.bitti(son)
  sr.start()
  return { durdur: () => sr.stop(), iptal: () => sr.abort() }
}

export function sesliOku(metin: string): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
  window.speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(metin)
  u.lang = 'tr-TR'
  const tr = window.speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith('tr'))
  if (tr) u.voice = tr
  window.speechSynthesis.speak(u)
}

export function sesliOkumayiDurdur(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel()
}
