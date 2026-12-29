import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { ReactElement } from 'react'
import { useState } from 'react'
import { listAsistanGonderilenler } from '../api/asistan'
import { Button, Card, CardBody, CardHeader, CardTitle, EmptyState } from '../components/ui'
import { gizlenenOzeti } from '../lib/asistanGizlenen'
import { formatDateTimeTR } from '../utils/formatters'

const SAYFA_BOYU = 25

/** Kasa Asistanı'nın yapay zekâya gönderdiği içerik, gittiği haliyle. Yalnız görüntüleme. */
export function AsistanGonderilenlerPage(): ReactElement {
  const [sayfa, setSayfa] = useState(1)
  const [acikId, setAcikId] = useState<string | null>(null)
  const q = useQuery({
    queryKey: ['asistan-gonderilenler', sayfa],
    queryFn: () => listAsistanGonderilenler({ limit: SAYFA_BOYU, offset: (sayfa - 1) * SAYFA_BOYU }),
    placeholderData: keepPreviousData
  })
  const rows = q.data?.items ?? []
  const toplam = q.data?.toplam ?? 0
  const sayfaSayisi = Math.max(1, Math.ceil(toplam / SAYFA_BOYU))

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-ink">Yapay Zekâya Gönderilenler</h1>
        <p className="mt-1 max-w-3xl text-sm text-ink-muted">
          Kasa Asistanı’nın yapay zekâya gönderdiği metinler, gittiği haliyle. [MUVEKKIL_1] gibi kodlar, gönderilmeden önce gizlenen bilgilerin yerine konur; gerçek karşılıkları gönderilmez.
          Kayıtlar 1 yıl saklanır, buradan değiştirilemez ve silinemez.
          {q.data && !q.data.hepsi ? ' Yalnızca kendi komutlarınızı görüyorsunuz.' : ''}
        </p>
      </div>

      <Card className="overflow-hidden">
        <CardHeader className="border-b border-border py-3">
          <CardTitle className="text-base">Kayıtlar ({toplam.toLocaleString('tr-TR')})</CardTitle>
        </CardHeader>
        <CardBody className="p-0">
          {q.isLoading ? (
            <p className="px-4 py-10 text-center text-sm text-ink-muted">Yükleniyor…</p>
          ) : q.isError ? (
            <p className="px-4 py-10 text-center text-sm text-danger">{q.error instanceof Error ? q.error.message : 'Veri alınamadı.'}</p>
          ) : rows.length === 0 ? (
            <div className="p-6">
              <EmptyState title="Kayıt yok" description="Asistana komut verdikçe gönderilen metinler burada listelenir." />
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {rows.map((r) => {
                const acik = acikId === r.id
                return (
                  <li key={r.id} className="space-y-2 px-4 py-3">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
                      <span className="font-semibold text-ink">{formatDateTimeTR(r.tarih)}</span>
                      <span>{r.adSoyad ?? 'Silinmiş kullanıcı'}</span>
                      <span>{r.kaynak === 'mobil' ? 'Mobil' : 'Web'}</span>
                      <span>Gizlenen: {gizlenenOzeti(r.gizlenen)}</span>
                    </div>
                    <p className="whitespace-pre-wrap break-words text-sm text-ink">{r.komut}</p>
                    {r.belge ? <p className="text-xs font-medium text-warning-ink">Ofis gideri belgesi de gönderildi. Belge maskelenmez ve saklanmaz.</p> : null}
                    <Button type="button" size="sm" variant="outline" aria-expanded={acik} onClick={() => setAcikId(acik ? null : r.id)}>
                      {acik ? 'Gizle' : 'Giden içeriğin tamamı'}
                    </Button>
                    {acik ? (
                      <div className="space-y-2">
                        <p className="text-xs text-ink-muted">
                          Önceki mesajlar, yapay zekânın istediği dosya ve taksit bilgileri dahil. Buna ek olarak programın sabit çalışma talimatı ve şu gider kalemi adları gönderilir: {r.kalemler.join(', ') || 'yok'}.
                        </p>
                        <pre className="max-h-96 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-border bg-surface-muted/60 p-3 text-xs text-ink">
                          {JSON.stringify(r.icerik, null, 2)}
                        </pre>
                      </div>
                    ) : null}
                  </li>
                )
              })}
            </ul>
          )}
          {sayfaSayisi > 1 ? (
            <div className="flex items-center justify-end gap-2 border-t border-border px-4 py-3 text-sm text-ink-muted">
              <Button type="button" size="sm" variant="outline" disabled={sayfa <= 1} onClick={() => setSayfa(sayfa - 1)}>
                ‹ Önceki
              </Button>
              <span>
                Sayfa {sayfa} / {sayfaSayisi}
              </span>
              <Button type="button" size="sm" variant="outline" disabled={sayfa >= sayfaSayisi} onClick={() => setSayfa(sayfa + 1)}>
                Sonraki ›
              </Button>
            </div>
          ) : null}
        </CardBody>
      </Card>
    </div>
  )
}
