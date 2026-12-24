import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { ReactElement } from 'react'
import { useState } from 'react'
import {
  ASISTAN_DURUM_QUERY_KEY,
  ASISTAN_KREDI_QUERY_KEY,
  ASISTAN_KREDI_TALEP_QUERY_KEY,
  createAsistanKrediTalebi,
  getAsistanKredi,
  listAsistanKrediTalepleri,
  type AsistanPaketTalebi
} from '../../api/asistan'
import { friendlyClientErrorMessage } from '../../api/client'
import { WHATSAPP_PAKET_ODEME_REFERANS_BILGI_METNI } from '../../config/whatsappPaketOdemeHesaplari'
import { useToast } from '../../toast'
import { ModalShell } from '../ayarlar/shared'
import {
  WhatsappPaketOdemeHesaplariListesi,
  WhatsappPaketOdemeReferansiKutusu
} from '../ayarlar/panels/WhatsappPaketOdemeBilgileri'
import { Badge, Button } from '../ui'
import { formatDateTimeTR } from '../../utils/formatters'

const ODEME_BILGI =
  'Ödemenizi aşağıdaki banka hesaplarından birine Havale/EFT ile yapabilirsiniz. Ödemeniz kontrol edilip onaylandıktan sonra krediler hesabınıza eklenir. Fiyatlara KDV dahildir.'

function tl(n: number): string {
  return `${n.toLocaleString('tr-TR')} TL`
}

function durumEtiketi(d: string): ReactElement {
  const v = d === 'BEKLIYOR' ? 'warning' : d === 'ONAYLANDI' ? 'success' : d === 'REDDEDILDI' ? 'danger' : 'default'
  const t = d === 'BEKLIYOR' ? 'Bekliyor' : d === 'ONAYLANDI' ? 'Onaylandı' : d === 'REDDEDILDI' ? 'Reddedildi' : 'İptal'
  return (
    <Badge variant={v} className="normal-case tracking-normal">
      {t}
    </Badge>
  )
}

/** Kasa Asistanı kredi paketi satın alma (WhatsApp paketleriyle aynı akış: talep → Havale/EFT → admin onayı). */
export function AsistanKrediModal({ acik, kapat }: { acik: boolean; kapat: () => void }): ReactElement | null {
  const toast = useToast()
  const qc = useQueryClient()
  const [secili, setSecili] = useState<string | null>(null)
  const [odemeTalep, setOdemeTalep] = useState<AsistanPaketTalebi | null>(null)
  const [gecmisAcik, setGecmisAcik] = useState(false)

  const krediQ = useQuery({ queryKey: ASISTAN_KREDI_QUERY_KEY, queryFn: getAsistanKredi, enabled: acik })
  const talepQ = useQuery({ queryKey: ASISTAN_KREDI_TALEP_QUERY_KEY, queryFn: listAsistanKrediTalepleri, enabled: acik })

  const talepMu = useMutation({
    mutationFn: (packageId: string) => createAsistanKrediTalebi(packageId),
    onSuccess: (r) => {
      void qc.invalidateQueries({ queryKey: ASISTAN_KREDI_QUERY_KEY })
      void qc.invalidateQueries({ queryKey: ASISTAN_KREDI_TALEP_QUERY_KEY })
      if (r.alreadyExists) toast.info(r.message)
      else toast.success(r.message)
      setOdemeTalep(r.talep)
      setSecili(null)
    },
    onError: (e) => toast.error(friendlyClientErrorMessage(e, 'Talep oluşturulamadı.'))
  })

  if (!acik) return null

  const kapatHepsi = () => {
    setSecili(null)
    setOdemeTalep(null)
    setGecmisAcik(false)
    void qc.invalidateQueries({ queryKey: ASISTAN_DURUM_QUERY_KEY })
    kapat()
  }
  const kopyalandi = (m: string) => toast.success(m)
  const d = krediQ.data
  const bekleyenler = new Map((talepQ.data?.items ?? []).filter((t) => t.durum === 'BEKLIYOR').map((t) => [t.packageId, t]))

  if (odemeTalep) {
    return (
      <ModalShell title="Ödeme Bilgileri" onClose={kapatHepsi} overlayClassName="z-[70]" panelClassName="max-w-xl" bodyClassName="py-5">
        <div className="space-y-3.5">
          <div>
            <p className="text-base font-semibold text-ink">
              {odemeTalep.durum === 'BEKLIYOR' ? 'Talebiniz oluşturuldu' : 'Talep'}
            </p>
            <p className="mt-2 text-sm text-ink">Paket: {odemeTalep.krediAdedi.toLocaleString('tr-TR')} asistan kredisi</p>
            <p className="text-sm text-ink">Ödenecek tutar: {tl(odemeTalep.fiyatTL)} (KDV dahil)</p>
          </div>
          <WhatsappPaketOdemeReferansiKutusu
            paymentReference={odemeTalep.paymentReference}
            bilgilendirme={WHATSAPP_PAKET_ODEME_REFERANS_BILGI_METNI}
            onCopied={kopyalandi}
          />
          <p className="text-sm leading-relaxed text-ink-muted">{ODEME_BILGI}</p>
          <WhatsappPaketOdemeHesaplariListesi onCopied={kopyalandi} />
        </div>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={() => setOdemeTalep(null)}>
            Paketlere dön
          </Button>
          <Button type="button" size="sm" onClick={kapatHepsi}>
            Kapat
          </Button>
        </div>
      </ModalShell>
    )
  }

  if (gecmisAcik) {
    const items = talepQ.data?.items ?? []
    return (
      <ModalShell title="Kredi Talep Geçmişi" onClose={kapatHepsi} overlayClassName="z-[70]" panelClassName="max-w-lg" bodyClassName="py-4">
        {items.length === 0 ? (
          <p className="text-sm text-ink-muted">Henüz talep kaydınız yok.</p>
        ) : (
          <ul className="max-h-[min(55dvh,22rem)] space-y-1.5 overflow-y-auto pr-0.5">
            {items.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-surface-muted/60 px-2.5 py-2 text-sm">
                <div className="min-w-0">
                  <p className="font-medium text-ink">
                    {t.krediAdedi.toLocaleString('tr-TR')} kredi — {tl(t.fiyatTL)}
                  </p>
                  <p className="text-xs text-ink-muted">
                    Ref: <span className="font-mono">{t.paymentReference}</span> · {formatDateTimeTR(t.createdAt)}
                  </p>
                  {t.durum === 'BEKLIYOR' ? (
                    <button type="button" className="mt-1 text-xs font-medium text-primary hover:underline" onClick={() => { setGecmisAcik(false); setOdemeTalep(t) }}>
                      Ödeme bilgilerini göster
                    </button>
                  ) : null}
                </div>
                {durumEtiketi(t.durum)}
              </li>
            ))}
          </ul>
        )}
        <div className="mt-3 flex justify-end gap-2">
          <Button type="button" size="sm" variant="ghost" onClick={() => setGecmisAcik(false)}>
            Geri
          </Button>
        </div>
      </ModalShell>
    )
  }

  const seciliPaket = d?.paketler.find((p) => p.id === secili) ?? null

  return (
    <ModalShell title="Asistan Kredisi Satın Al" onClose={kapatHepsi} overlayClassName="z-[70]" panelClassName="max-w-xl sm:max-h-[min(90dvh,44rem)]" bodyClassName="py-5">
      {krediQ.isLoading ? (
        <p className="text-sm text-ink-muted">Yükleniyor…</p>
      ) : !d ? (
        <p className="text-sm text-danger">{friendlyClientErrorMessage(krediQ.error, 'Kredi bilgisi alınamadı.')}</p>
      ) : (
        <>
          <div className="rounded-lg border border-border bg-surface-muted/40 px-3.5 py-3">
            <p className="text-sm text-ink-muted">Kalan krediniz</p>
            <p className="text-2xl font-bold tracking-tight text-ink">{d.bakiye.toLocaleString('tr-TR')}</p>
            <p className="mt-1 text-xs text-ink-muted">
              Her lisans yılında {d.yillikUcretsizKredi} kredi ücretsiz verilir. 1 komut = {d.komutKredi} kredi, belge (fiş/makbuz/PDF) okutma = {d.belgeKredi} kredi.
            </p>
          </div>

          {!d.satinAlabilir ? (
            <p className="mt-4 text-sm text-ink-muted">Kredi paketini büro sahibi veya yönetici avukat satın alabilir.</p>
          ) : (
            <>
              <ul className="mt-4 space-y-2.5">
                {d.paketler.map((p) => {
                  const bekleyen = bekleyenler.get(p.id)
                  const seciliMi = secili === p.id
                  return (
                    <li key={p.id}>
                      <button
                        type="button"
                        disabled={!p.aktif}
                        onClick={() => (bekleyen ? setOdemeTalep(bekleyen) : setSecili(p.id))}
                        className={`flex w-full flex-wrap items-center justify-between gap-3 rounded-lg border px-3.5 py-3 text-left transition ${
                          seciliMi ? 'border-primary bg-primary/5 ring-1 ring-primary/30' : 'border-border bg-white hover:border-primary/40'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-ink sm:text-[15px]">
                            {p.krediAdedi.toLocaleString('tr-TR')} kredi — {tl(p.fiyatTL)}
                          </p>
                          <p className="text-xs text-ink-muted">Kredi başı {(p.fiyatTL / p.krediAdedi).toLocaleString('tr-TR', { maximumFractionDigits: 2 })} TL · KDV dahil</p>
                        </div>
                        {bekleyen ? (
                          <Badge variant="warning" className="normal-case tracking-normal">Talebiniz bekliyor</Badge>
                        ) : seciliMi ? (
                          <Badge variant="success" className="normal-case tracking-normal">Seçildi</Badge>
                        ) : null}
                      </button>
                    </li>
                  )
                })}
              </ul>
              {seciliPaket ? (
                <div className="mt-5 space-y-3.5">
                  <WhatsappPaketOdemeHesaplariListesi onCopied={kopyalandi} />
                  <p className="text-sm leading-relaxed text-ink-muted">{ODEME_BILGI}</p>
                  <Button type="button" disabled={talepMu.isPending} onClick={() => talepMu.mutate(seciliPaket.id)}>
                    {talepMu.isPending ? 'Gönderiliyor…' : `${seciliPaket.krediAdedi.toLocaleString('tr-TR')} kredi için satın alma talebi oluştur`}
                  </Button>
                </div>
              ) : (
                <p className="mt-4 text-sm text-ink-muted">Ödeme bilgilerini görmek için bir paket seçin.</p>
              )}
            </>
          )}
        </>
      )}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        <button type="button" className="text-sm font-medium text-ink-muted hover:text-ink hover:underline" onClick={() => setGecmisAcik(true)}>
          Talep geçmişim
        </button>
        <Button type="button" variant="ghost" size="sm" onClick={kapatHepsi}>
          Kapat
        </Button>
      </div>
    </ModalShell>
  )
}
