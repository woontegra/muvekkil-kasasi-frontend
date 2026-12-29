import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { motion, useReducedMotion } from 'framer-motion'
import type { ReactElement } from 'react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import {
  ASISTAN_DURUM_QUERY_KEY,
  asistanOnizle,
  asistanUygula,
  getAsistanDurum,
  setAsistanAktif,
  type AsistanGecmis,
  type AsistanPlan,
  type AsistanSonuc
} from '../../api/asistan'
import { APP_BASE } from '../../config/appPaths'
import { belgeHazirla, type AsistanEk } from '../../lib/asistanBelge'
import { ApiError } from '../../api/client'
import { AsistanKrediModal } from './AsistanKrediModal'
import { dinlemeBaslat, sesTanimaVarMi, sesliOku, sesliOkumayiDurdur, type DinlemeOturumu } from '../../lib/asistanSes'

const ORB_BG =
  'radial-gradient(circle at 34% 28%, #FFFFFF 0%, #B9E3FF 16%, #4A8FE8 42%, #1769E0 62%, #0E3F86 86%)'

type Mesaj = {
  id: string
  rol: 'kullanici' | 'asistan'
  metin: string
  sesli?: boolean
  belgeAdi?: string
  plan?: AsistanPlan
  planDurum?: 'bekliyor' | 'onaylandi' | 'iptal'
  sonuclar?: AsistanSonuc[]
  hata?: boolean
  krediBitti?: boolean
}

const ONAY_KELIMELERI = /^(onayla|onaylıyorum|onayliyorum|evet|tamam|kaydet|onay)\b/i
const SES_TERCIH_ANAHTARI = 'asistan-sesli-yanit'

function sesTercihiOku(): boolean {
  try {
    return localStorage.getItem(SES_TERCIH_ANAHTARI) !== '0'
  } catch {
    return true
  }
}


/** Geçmişe giden metin: plan kartı ve kayıt sonucunu da açıkça yazar ki asistan ne olduğunu bilsin. */
function gecmisMetni(m: Mesaj): string {
  if (m.plan) {
    const ozet = m.plan.adimlar.map((a) => `${a.baslik}: ${a.satirlar.join(' / ')}`).join('; ')
    const durum = m.planDurum === 'onaylandi' ? 'kullanıcı ONAYLADI' : m.planDurum === 'iptal' ? 'kullanıcı vazgeçti' : 'onay bekliyor'
    return `${m.metin}\n[Plan: ${ozet} — ${durum}]`
  }
  if (m.sonuclar) {
    const s = m.sonuclar.map((x) => `${x.baslik}: ${x.durum === 'TAMAM' ? 'kaydedildi' : x.durum === 'HATA' ? `hata (${x.mesaj ?? ''})` : 'yapılmadı'}`).join(', ')
    return `${m.metin}\n[Kullanıcı onayından sonra programın yaptığı kayıt sonucu: ${s}]`
  }
  return m.metin
}

/** Hata alan istekleri (kullanıcı mesajı + hata cevabı) geçmişe koyma; asistan onları bekleyen iş sanmasın. */
function gecmisHazirla(mesajlar: Mesaj[]): AsistanGecmis[] {
  const out: AsistanGecmis[] = []
  for (let i = 0; i < mesajlar.length; i++) {
    const m = mesajlar[i]!
    if (m.hata) continue
    if (m.rol === 'kullanici' && mesajlar[i + 1]?.hata) continue
    out.push({ rol: m.rol, metin: gecmisMetni(m) })
  }
  return out.slice(-10)
}

let sayac = 0
const yeniId = () => `m${Date.now()}-${++sayac}`

function krediBittiMi(e: unknown): boolean {
  return e instanceof ApiError && e.code === 'ASISTAN_KREDI_YETERSIZ'
}

function hataMesaji(e: unknown): string {
  return e instanceof Error && e.message ? e.message : 'Asistan şu an yanıt veremiyor.'
}

/**
 * Yapay zekâ küresi: dönen renkli ışık halkası + parlayan çekirdek + nefes alan ışıma.
 * "Hareketi azalt" ayarı açıksa durağan çizilir.
 */
export function Orb({ size, canli }: { size: number; canli?: boolean }): ReactElement {
  const azHareket = useReducedMotion()
  const hareket = !azHareket
  const hiz = canli ? 2.2 : 5
  return (
    <span aria-hidden className="relative inline-block shrink-0" style={{ width: size, height: size }}>
      {/* dışa saçılan ışık */}
      <motion.span
        className="absolute rounded-full"
        style={{
          inset: -size * 0.28,
          background: 'conic-gradient(from 0deg, #22d3ee, #6366f1, #a855f7, #3b82f6, #22d3ee)',
          filter: `blur(${Math.max(4, size * 0.28)}px)`,
          opacity: canli ? 0.75 : 0.45
        }}
        animate={hareket ? { rotate: 360, scale: canli ? [1, 1.15, 1] : [1, 1.06, 1] } : undefined}
        transition={hareket ? { rotate: { duration: hiz, repeat: Infinity, ease: 'linear' }, scale: { duration: 2.4, repeat: Infinity, ease: 'easeInOut' } } : undefined}
      />
      {/* dönen renk halkası */}
      <motion.span
        className="absolute inset-0 rounded-full"
        style={{ background: 'conic-gradient(from 90deg, #22d3ee, #3b82f6, #8b5cf6, #ec4899, #22d3ee)' }}
        animate={hareket ? { rotate: -360 } : undefined}
        transition={hareket ? { duration: hiz * 1.4, repeat: Infinity, ease: 'linear' } : undefined}
      />
      {/* çekirdek */}
      <span
        className="absolute rounded-full"
        style={{
          inset: Math.max(2, size * 0.1),
          background: 'radial-gradient(circle at 35% 30%, #ffffff 0%, #c7e7ff 18%, #4f8ff7 48%, #1e3a8a 100%)',
          boxShadow: 'inset 0 0 ' + Math.max(3, size * 0.18) + 'px rgba(255,255,255,.55)'
        }}
      />
      {/* parıltı */}
      <motion.span
        className="absolute rounded-full bg-white"
        style={{ width: size * 0.22, height: size * 0.22, top: size * 0.2, left: size * 0.24, filter: `blur(${Math.max(1, size * 0.05)}px)` }}
        animate={hareket ? { opacity: [0.9, 0.4, 0.9] } : undefined}
        transition={hareket ? { duration: 2.4, repeat: Infinity, ease: 'easeInOut' } : undefined}
      />
    </span>
  )
}

/** Bilgilendirme metni: boş satır bölümleri ayırır, altında satır olan ilk satır başlıktır. */
function Bilgilendirme({ metin }: { metin: string }): ReactElement {
  return (
    <div className="space-y-2.5">
      {metin.split('\n\n').map((b, i) => {
        const k = b.indexOf('\n')
        return (
          <div key={i}>
            {k > 0 ? <p className="font-bold">{b.slice(0, k)}</p> : null}
            <p>{k > 0 ? b.slice(k + 1) : b}</p>
          </div>
        )
      })}
    </div>
  )
}

export function AsistanPanel({ acik, kapat }: { acik: boolean; kapat: () => void }): ReactElement | null {
  const queryClient = useQueryClient()
  const durumQ = useQuery({ queryKey: ASISTAN_DURUM_QUERY_KEY, queryFn: getAsistanDurum, enabled: acik })
  const [mesajlar, setMesajlar] = useState<Mesaj[]>([])
  const [girdi, setGirdi] = useState('')
  const [dinliyor, setDinliyor] = useState(false)
  const [sesliYanit, setSesliYanit] = useState(sesTercihiOku)
  const [sesHata, setSesHata] = useState<string | null>(null)
  const [ek, setEk] = useState<AsistanEk | null>(null)
  const [surukleniyor, setSurukleniyor] = useState(false)
  const [krediModal, setKrediModal] = useState(false)
  const [kapatmaOnayi, setKapatmaOnayi] = useState(false)
  const [belgeOnay, setBelgeOnay] = useState(false)
  const dosyaRef = useRef<HTMLInputElement>(null)
  const oturum = useRef<DinlemeOturumu | null>(null)
  const listeRef = useRef<HTMLDivElement>(null)
  const girdiRef = useRef<HTMLInputElement>(null)
  const sesVar = sesTanimaVarMi()

  useEffect(() => {
    listeRef.current?.scrollTo({ top: listeRef.current.scrollHeight, behavior: 'smooth' })
  }, [mesajlar])

  useEffect(() => {
    if (acik) setTimeout(() => girdiRef.current?.focus(), 50)
    else {
      oturum.current?.iptal()
      sesliOkumayiDurdur()
    }
  }, [acik])

  const konus = (metin: string) => {
    if (sesliYanit) sesliOku(metin)
  }

  const aktifEt = useMutation({
    mutationFn: () => setAsistanAktif(true),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ASISTAN_DURUM_QUERY_KEY })
  })

  // Asistanı büro genelinde kapatır; kapandıktan sonra yapay zekâya veri gitmez.
  const pasifEt = useMutation({
    mutationFn: () => setAsistanAktif(false),
    onSuccess: () => {
      oturum.current?.iptal()
      sesliOkumayiDurdur()
      setMesajlar([])
      setGirdi('')
      setEk(null)
      setKapatmaOnayi(false)
      void queryClient.invalidateQueries({ queryKey: ASISTAN_DURUM_QUERY_KEY })
    }
  })

  const bekleyenPlan = [...mesajlar].reverse().find((m) => m.plan && m.planDurum === 'bekliyor')

  const uygula = useMutation({
    mutationFn: (m: Mesaj) => asistanUygula(m.plan!.id),
    onMutate: (m) => setMesajlar((l) => l.map((x) => (x.id === m.id ? { ...x, planDurum: 'onaylandi' } : x))),
    onSuccess: (r) => {
      setMesajlar((l) => [...l, { id: yeniId(), rol: 'asistan', metin: r.cevap, sonuclar: r.sonuclar }])
      konus(r.cevap)
      void queryClient.invalidateQueries()
    },
    onError: (e, m) => {
      setMesajlar((l) => [
        ...l.map((x) => (x.id === m.id ? { ...x, planDurum: 'iptal' as const } : x)),
        { id: yeniId(), rol: 'asistan', metin: hataMesaji(e), hata: true }
      ])
    }
  })

  const gonder = useMutation({
    mutationFn: (a: { metin: string; sesli: boolean; gecmis: AsistanGecmis[]; ek: AsistanEk | null }) =>
      asistanOnizle({ mesaj: a.metin, gecmis: a.gecmis, sesli: a.sesli, ek: a.ek ? { mediaType: a.ek.mediaType, veri: a.ek.veri } : null, belgeOnay: Boolean(a.ek) }),
    onSuccess: (r) => {
      setMesajlar((l) => [
        ...l,
        { id: yeniId(), rol: 'asistan', metin: r.cevap, plan: r.plan ?? undefined, planDurum: r.plan ? 'bekliyor' : undefined }
      ])
      konus(r.plan ? `${r.cevap} ${r.plan.adimlar.length} işlem hazır.` : r.cevap)
      void queryClient.invalidateQueries({ queryKey: ASISTAN_DURUM_QUERY_KEY })
    },
    onError: (e) => {
      setMesajlar((l) => [...l, { id: yeniId(), rol: 'asistan', metin: hataMesaji(e), hata: true, krediBitti: krediBittiMi(e) }])
      if (krediBittiMi(e)) void queryClient.invalidateQueries({ queryKey: ASISTAN_DURUM_QUERY_KEY })
    }
  })

  const mesajGonder = (metin: string, sesli: boolean) => {
    const gonderilecekEk = ek
    const t = metin.trim() || (gonderilecekEk ? 'Bu belgeyi oku ve ofis gideri kaydını hazırla.' : '')
    if (gonderilecekEk && !belgeOnay) return
    if (!t || gonder.isPending || uygula.isPending) return
    setGirdi('')
    setEk(null)
    // Bekleyen plan varken "onayla / evet" denirse doğrudan kaydet.
    if (bekleyenPlan && !gonderilecekEk && ONAY_KELIMELERI.test(t)) {
      setMesajlar((l) => [...l, { id: yeniId(), rol: 'kullanici', metin: t, sesli }])
      uygula.mutate(bekleyenPlan)
      return
    }
    const gecmis = gecmisHazirla(mesajlar)
    // Yeni komut gelince önceki onaylanmamış plan geçersiz sayılır.
    setMesajlar((l) => [
      ...l.map((x) => (x.planDurum === 'bekliyor' ? { ...x, planDurum: 'iptal' as const } : x)),
      { id: yeniId(), rol: 'kullanici', metin: t, sesli, belgeAdi: gonderilecekEk?.ad }
    ])
    gonder.mutate({ metin: t, sesli, gecmis, ek: gonderilecekEk })
  }

  const mikrofon = () => {
    setSesHata(null)
    if (dinliyor) {
      oturum.current?.durdur()
      return
    }
    sesliOkumayiDurdur()
    const o = dinlemeBaslat({
      araMetin: (m) => setGirdi(m),
      bitti: (m) => {
        setDinliyor(false)
        oturum.current = null
        if (m.trim()) mesajGonder(m, true)
      },
      hata: (msg) => setSesHata(msg)
    })
    if (o) {
      oturum.current = o
      setDinliyor(true)
    }
  }

  const sesliYanitDegistir = () => {
    const yeni = !sesliYanit
    setSesliYanit(yeni)
    if (!yeni) sesliOkumayiDurdur()
    try {
      localStorage.setItem(SES_TERCIH_ANAHTARI, yeni ? '1' : '0')
    } catch {
      /* yok say */
    }
  }

  const belgeSec = async (f: File | null | undefined) => {
    if (!f) return
    setSesHata(null)
    try {
      setEk(await belgeHazirla(f))
      setBelgeOnay(false)
      girdiRef.current?.focus()
    } catch (e) {
      setSesHata(hataMesaji(e))
    }
  }

  const duzelt = (m: Mesaj) => {
    setMesajlar((l) => l.map((x) => (x.id === m.id ? { ...x, planDurum: 'iptal' } : x)))
    setGirdi('')
    girdiRef.current?.focus()
  }

  if (!acik) return null
  const d = durumQ.data
  const mesgul = gonder.isPending || uygula.isPending

  return (
    <aside
      aria-label="Kasa Asistanı"
      className={`fixed inset-y-0 right-0 z-50 flex w-full max-w-[440px] flex-col border-l bg-white shadow-2xl ${surukleniyor ? 'border-primary ring-4 ring-primary/20' : 'border-border'}`}
      onDragOver={(e) => {
        if (d?.aktif && e.dataTransfer.types.includes('Files')) {
          e.preventDefault()
          setSurukleniyor(true)
        }
      }}
      onDragLeave={() => setSurukleniyor(false)}
      onDrop={(e) => {
        if (!d?.aktif) return
        e.preventDefault()
        setSurukleniyor(false)
        void belgeSec(e.dataTransfer.files?.[0])
      }}
      onPaste={(e) => {
        const f = Array.from(e.clipboardData?.files ?? []).find((x) => x.type.startsWith('image/') || x.type === 'application/pdf')
        if (f && d?.aktif) {
          e.preventDefault()
          void belgeSec(f)
        }
      }}
    >
      <div className="flex items-center gap-3 border-b border-border px-4 py-3">
        <Orb size={34} canli={mesgul || dinliyor} />
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-bold text-ink">Kasa Asistanı</p>
          <p className="text-xs text-ink-muted">{dinliyor ? 'Dinliyorum…' : mesgul ? 'Düşünüyorum…' : 'Yazın ya da konuşun'}</p>
        </div>
        <button
          type="button"
          onClick={sesliYanitDegistir}
          aria-label={sesliYanit ? 'Sesli yanıtı kapat' : 'Sesli yanıtı aç'}
          aria-pressed={sesliYanit}
          className={`flex h-10 w-10 items-center justify-center rounded-lg border ${sesliYanit ? 'border-primary/30 text-primary' : 'border-border text-ink-muted'}`}
        >
          <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M11 5L6 9H2v6h4l5 4z" />
            {sesliYanit ? <path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" /> : <path d="M22 9l-6 6M16 9l6 6" />}
          </svg>
        </button>
        <button type="button" onClick={kapat} aria-label="Pencereyi kapat" className="flex h-10 w-10 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-muted">
          <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>

      {durumQ.isLoading ? (
        <p className="p-6 text-sm text-ink-muted">Yükleniyor…</p>
      ) : !d ? (
        <p className="p-6 text-sm text-danger">{hataMesaji(durumQ.error)}</p>
      ) : !d.yapilandirildi ? (
        <p className="p-6 text-sm text-ink-muted">Asistan şu an kullanılamıyor.</p>
      ) : !d.aktif ? (
        <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-6">
          <div className="flex justify-center py-4">
            <Orb size={72} canli />
          </div>
          <h2 className="text-center text-lg font-bold text-ink">{d.guncellendi ? 'Kasa Asistanı güncellendi' : d.kapatildi ? 'Kasa Asistanı kapalı' : 'Kasa Asistanı’nı açın'}</h2>
          <p className="text-center text-sm text-ink-muted">
            {d.guncellendi
              ? 'Müvekkil adları artık yapay zekâya gönderilmeden önce maskeleniyor. Devam etmek için yeni bilgilendirmeyi okuyup onaylayın.'
              : d.kapatildi
                ? 'Asistan büronuzda kapatıldı; yapay zekâya hiçbir şey gönderilmiyor. Yeniden kullanmak istemiyorsanız bir şey yapmanız gerekmez, bu pencereyi kapatabilirsiniz.'
                : '“Mehmet Kaya’nın dosyasına 500 TL harç masrafı ekle” gibi komutları yazarak veya söyleyerek verin; asistan hazırlasın, siz onaylayın.'}
          </p>
          <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs leading-relaxed text-amber-950">
            <Bilgilendirme metin={d.kvkkMetni} />
          </div>
          {d.ayarlayabilir ? (
            <button
              type="button"
              disabled={aktifEt.isPending}
              onClick={() => aktifEt.mutate()}
              className="h-11 rounded-lg bg-primary px-4 text-sm font-bold text-white disabled:opacity-60"
            >
              {aktifEt.isPending ? 'Açılıyor…' : d.guncellendi ? 'Okudum, devam et' : d.kapatildi ? 'Okudum, yeniden aç' : 'Okudum, asistanı aç'}
            </button>
          ) : (
            <p className="text-center text-sm font-semibold text-ink">{d.guncellendi ? 'Büro sahibi yeni bilgilendirmeyi onaylayınca kullanabilirsiniz.' : 'Asistanı büro sahibi açabilir.'}</p>
          )}
          {aktifEt.isError ? <p className="text-center text-xs text-danger">{hataMesaji(aktifEt.error)}</p> : null}
          <Link to={`${APP_BASE}/asistan-gonderilenler`} onClick={kapat} className="text-center text-xs font-semibold text-primary hover:underline">
            Yapay zekâya gönderilenler
          </Link>
        </div>
      ) : (
        <>
          <div ref={listeRef} className="flex flex-1 flex-col gap-3 overflow-y-auto bg-surface-muted/40 p-4" aria-live="polite">
            {mesajlar.length === 0 ? (
              <div className="m-auto max-w-[300px] shrink-0 space-y-2 text-center text-sm text-ink-muted">
                <p className="font-semibold text-ink">Ne yapmamı istersiniz?</p>
                <p>“Ayşe Yılmaz için dava dosyası aç, 10.000 TL avans aldım.”</p>
                <p>“Yıldız Lojistik’in kalan vekalet borcu ne kadar?”</p>
                <p>Ofis gideri fişini veya faturasını ataşla ekleyin ya da buraya sürükleyin.</p>
                <p className="mx-auto mt-3 max-w-[320px] rounded-lg border border-warning/30 bg-warning-soft/60 px-3 py-2 text-xs font-medium text-warning-ink">Bu asistan sohbet amaçlı değildir; Müvekkil Kasa’daki işlerinizi kolaylaştırmak içindir. Program dışı sorulara cevap vermez ve her mesaj kredi harcar.</p>
              </div>
            ) : null}
            {mesajlar.map((m) =>
              m.rol === 'kullanici' ? (
                <div key={m.id} className="flex max-w-[85%] shrink-0 items-start gap-2 self-end rounded-2xl rounded-br-md bg-primary px-3.5 py-2.5 text-sm leading-relaxed text-white">
                  {m.sesli ? (
                    <svg className="mt-0.5 h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label="Sesle söylendi">
                      <rect x="9" y="3" width="6" height="11" rx="3" />
                      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
                    </svg>
                  ) : null}
                  <span className="whitespace-pre-line">
                    {m.belgeAdi ? <span className="mb-1 block text-xs font-semibold opacity-90">Belge: {m.belgeAdi}</span> : null}
                    {m.metin}
                  </span>
                </div>
              ) : (
                <div key={m.id} className="flex max-w-[92%] shrink-0 flex-col self-start overflow-hidden rounded-2xl rounded-bl-md border border-border bg-white text-sm">
                  <p className={`whitespace-pre-line px-3.5 py-2.5 leading-relaxed ${m.hata ? 'text-danger' : 'text-ink'}`}>{m.metin}</p>
                  {m.krediBitti ? (
                    <div className="border-t border-border px-3.5 py-2.5">
                      <button type="button" onClick={() => setKrediModal(true)} className="rounded-lg bg-ink px-3 py-1.5 text-xs font-semibold text-white">
                        Kredi satın al
                      </button>
                    </div>
                  ) : null}
                  {m.plan ? <PlanKarti m={m} onayla={() => uygula.mutate(m)} duzelt={() => duzelt(m)} mesgul={uygula.isPending} /> : null}
                  {m.sonuclar ? <Sonuclar sonuclar={m.sonuclar} kapat={kapat} /> : null}
                </div>
              )
            )}
            {mesgul ? (
              <div className="flex shrink-0 items-center gap-2 self-start text-xs text-ink-muted">
                <Orb size={16} canli /> {uygula.isPending ? 'Kaydediliyor…' : 'Hazırlanıyor…'}
              </div>
            ) : null}
          </div>

          <div className="space-y-2 border-t border-border p-3">
            {sesHata ? <p className="text-xs text-danger">{sesHata}</p> : null}
            {dinliyor ? <p className="text-xs text-ink-muted">Konuşmanız, tarayıcınızın ses tanıma hizmeti (Google, Apple gibi) tarafından yazıya çevrilebilir.</p> : null}
            {ek ? (
              <div className="flex items-center gap-2 rounded-lg border border-border bg-surface-muted/60 p-2">
                {ek.onizleme ? (
                  <img src={ek.onizleme} alt="" className="h-10 w-10 rounded object-cover" />
                ) : (
                  <span className="flex h-10 w-10 items-center justify-center rounded bg-white text-[10px] font-bold text-danger">PDF</span>
                )}
                <span className="min-w-0 flex-1 truncate text-xs font-semibold text-ink">{ek.ad}</span>
                <button type="button" onClick={() => setEk(null)} aria-label="Belgeyi kaldır" className="flex h-8 w-8 items-center justify-center rounded text-ink-muted hover:bg-white">
                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              </div>
            ) : null}
            {ek ? (
              <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-2.5 text-xs leading-relaxed text-amber-950">
                <input type="checkbox" checked={belgeOnay} onChange={(e) => setBelgeOnay(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0" />
                <span>Bu belge yalnızca ofis giderine aittir; müvekkil veya dosya bilgisi içermez. Belgenin tamamının yurt dışındaki yapay zekâ sağlayıcısına gönderileceğini biliyorum.</span>
              </label>
            ) : null}
            <form
              className="flex items-center gap-2 rounded-xl border border-border px-2 py-1.5 focus-within:border-primary"
              onSubmit={(e) => {
                e.preventDefault()
                mesajGonder(girdi, false)
              }}
            >
              <input
                ref={dosyaRef}
                type="file"
                accept="image/*,application/pdf"
                className="hidden"
                onChange={(e) => {
                  void belgeSec(e.target.files?.[0])
                  e.target.value = ''
                }}
              />
              <button
                type="button"
                onClick={() => dosyaRef.current?.click()}
                aria-label="Ofis gideri fişi veya faturası ekle"
                title="Ofis gideri fişi veya faturası ekle (sürükleyip bırakabilir veya Ctrl+V ile yapıştırabilirsiniz)"
                className="flex h-10 w-9 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-muted hover:text-ink"
              >
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M21.4 11.1l-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5" />
                </svg>
              </button>
              <label htmlFor="asistan-girdi" className="sr-only">
                Asistana yazın
              </label>
              <input
                id="asistan-girdi"
                ref={girdiRef}
                value={girdi}
                onChange={(e) => setGirdi(e.target.value)}
                placeholder={dinliyor ? 'Dinliyorum…' : ek ? 'Not ekleyin veya gönderin…' : 'Yazın ya da konuşun…'}
                maxLength={2000}
                className="h-9 min-w-0 flex-1 border-0 bg-transparent px-1 text-sm text-ink outline-none"
              />
              {sesVar ? (
                <button
                  type="button"
                  onClick={mikrofon}
                  aria-label={dinliyor ? 'Dinlemeyi bitir' : 'Konuşarak söyle'}
                  aria-pressed={dinliyor}
                  className="flex h-10 w-10 items-center justify-center rounded-full text-white"
                  style={{ background: dinliyor ? '#D64045' : ORB_BG }}
                >
                  {dinliyor ? (
                    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                      <rect x="6" y="6" width="12" height="12" rx="2" />
                    </svg>
                  ) : (
                    <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <rect x="9" y="3" width="6" height="11" rx="3" />
                      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
                    </svg>
                  )}
                </button>
              ) : null}
              <button type="submit" disabled={(!girdi.trim() && !ek) || (ek !== null && !belgeOnay) || mesgul} aria-label="Gönder" className="flex h-10 w-10 items-center justify-center rounded-lg bg-ink text-white disabled:opacity-40">
                <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </button>
            </form>
            {d.ayarlayabilir ? (
              kapatmaOnayi ? (
                <div className="rounded-lg border border-border bg-surface-muted/60 p-3 text-xs text-ink">
                  <p>Asistan büronuzdaki herkes için kapatılsın mı? Kayıtlarınız ve kalan krediniz silinmez, dilediğinizde yeniden açabilirsiniz.</p>
                  <div className="mt-2 flex justify-end gap-2">
                    <button type="button" onClick={() => setKapatmaOnayi(false)} disabled={pasifEt.isPending} className="h-9 rounded-lg border border-border bg-white px-3 font-semibold text-ink">
                      Vazgeç
                    </button>
                    <button type="button" onClick={() => pasifEt.mutate()} disabled={pasifEt.isPending} className="h-9 rounded-lg bg-danger px-3 font-semibold text-white disabled:opacity-60">
                      {pasifEt.isPending ? 'Kapatılıyor…' : 'Evet, kapat'}
                    </button>
                  </div>
                  {pasifEt.isError ? <p className="mt-2 text-danger">{hataMesaji(pasifEt.error)}</p> : null}
                </div>
              ) : (
                <div className="text-center">
                  <button type="button" onClick={() => setKapatmaOnayi(true)} disabled={mesgul} className="px-2 py-1 text-xs font-semibold text-ink-muted underline hover:text-ink disabled:opacity-50">
                    Asistanı kapat
                  </button>
                </div>
              )
            ) : null}
            <p className="text-center text-[11px] text-ink-muted">
              Asistan hiçbir kaydı onayınız olmadan yapmaz ·{' '}
              <span className={d.kalanKredi <= 20 ? 'font-semibold text-danger' : ''}>Kalan kredi: {d.kalanKredi.toLocaleString('tr-TR')}</span>{' '}
              ·{' '}
              <button type="button" onClick={() => setKrediModal(true)} className="font-semibold text-primary hover:underline">
                Kredi al
              </button>
            </p>
            <p className="text-center text-[11px]">
              <Link to={`${APP_BASE}/asistan-gonderilenler`} onClick={kapat} className="font-semibold text-primary hover:underline">
                Yapay zekâya gönderilenler
              </Link>
            </p>
          </div>
        </>
      )}
      {createPortal(<AsistanKrediModal acik={krediModal} kapat={() => setKrediModal(false)} />, document.body)}
    </aside>
  )
}

function PlanKarti({ m, onayla, duzelt, mesgul }: { m: Mesaj; onayla: () => void; duzelt: () => void; mesgul: boolean }): ReactElement {
  return (
    <div className="border-t border-border">
      <ul className="divide-y divide-border/70 px-3.5">
        {m.plan!.adimlar.map((a, i) => (
          <li key={i} className="py-2">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">{a.baslik}</p>
            {a.satirlar.map((s, j) => (
              <p key={j} className={j === 0 ? 'font-semibold text-ink' : 'text-xs text-ink-muted'}>
                {s}
              </p>
            ))}
          </li>
        ))}
      </ul>
      {m.planDurum === 'bekliyor' ? (
        <div className="flex gap-2 p-3">
          <button type="button" onClick={duzelt} disabled={mesgul} className="h-10 flex-1 rounded-lg border border-border bg-white text-sm font-semibold text-ink">
            Düzelt
          </button>
          <button type="button" onClick={onayla} disabled={mesgul} className="h-10 flex-[1.4] rounded-lg bg-primary text-sm font-bold text-white disabled:opacity-60">
            Onayla ve kaydet
          </button>
        </div>
      ) : (
        <p className="px-3.5 pb-2.5 text-xs font-semibold text-ink-muted">
          {m.planDurum === 'onaylandi' ? 'Onaylandı' : 'Vazgeçildi — değişikliği yazın veya söyleyin.'}
        </p>
      )}
    </div>
  )
}

function Sonuclar({ sonuclar, kapat }: { sonuclar: AsistanSonuc[]; kapat: () => void }): ReactElement {
  const muvekkil = sonuclar.find((s) => s.durum === 'TAMAM' && s.muvekkilId)
  const dosya = sonuclar.find((s) => s.durum === 'TAMAM' && s.dosyaId && s.muvekkilId)
  return (
    <div className="space-y-1 border-t border-border px-3.5 py-2.5">
      {sonuclar.map((s, i) => (
        <p key={i} className={`text-xs ${s.durum === 'TAMAM' ? 'text-emerald-700' : s.durum === 'HATA' ? 'text-danger' : 'text-ink-muted'}`}>
          {s.durum === 'TAMAM' ? '✓' : s.durum === 'HATA' ? '✕' : '–'} {s.baslik}
          {s.mesaj ? ` — ${s.mesaj}` : ''}
        </p>
      ))}
      {dosya ? (
        <Link to={`${APP_BASE}/muvekkil/${dosya.muvekkilId}/dosya/${dosya.dosyaId}`} onClick={kapat} className="inline-block pt-1 text-xs font-semibold text-primary hover:underline">
          Dosyaya git →
        </Link>
      ) : muvekkil ? (
        <Link to={`${APP_BASE}/muvekkil/${muvekkil.muvekkilId}`} onClick={kapat} className="inline-block pt-1 text-xs font-semibold text-primary hover:underline">
          Müvekkil kartına git →
        </Link>
      ) : null}
    </div>
  )
}
