import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { FormEvent, ReactElement } from 'react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { adminAsistanOnaylariRequest, type AdminAsistanOnaySatiri } from '../../api/adminApi'
import { AdminScrim } from '../../components/admin/AdminScrim'
import { Badge, Button, Card, CardBody, CardHeader, CardTitle, EmptyState, Table, TBody, TD, TH, THead, TR } from '../../components/ui'
import { formatDateTimeTR } from '../../utils/formatters'

type Islem = 'TUMU' | 'ONAY' | 'KAPATMA'
const SAYFA_BOYU = 25

/** "Mozilla/5.0 (Windows NT 10.0…) Chrome/…" → "Chrome · Windows". Tam bilgi ayrıntıda gösterilir. */
export function cihazOzeti(ua: string | null): string {
  if (!ua) return '—'
  const tarayici = /Edg\//.test(ua)
    ? 'Edge'
    : /OPR\//.test(ua)
      ? 'Opera'
      : /Firefox\//.test(ua)
        ? 'Firefox'
        : /Chrome\/|CriOS\//.test(ua)
          ? 'Chrome'
          : /Safari\//.test(ua)
            ? 'Safari'
            : /okhttp|Expo|CFNetwork/i.test(ua)
              ? 'Mobil uygulama'
              : 'Diğer'
  const sistem = /iPhone|iPad/.test(ua)
    ? 'iPhone/iPad'
    : /Android/.test(ua)
      ? 'Android'
      : /Windows/.test(ua)
        ? 'Windows'
        : /Mac OS X|Macintosh/.test(ua)
          ? 'Mac'
          : /Linux/.test(ua)
            ? 'Linux'
            : ''
  return sistem ? `${tarayici} · ${sistem}` : tarayici
}

function Satir({ ad, deger }: { ad: string; deger: string }): ReactElement {
  return (
    <div className="grid grid-cols-[8rem_1fr] gap-2 py-1 text-sm">
      <dt className="text-slate-500">{ad}</dt>
      <dd className="min-w-0 break-words font-medium text-slate-900">{deger}</dd>
    </div>
  )
}

/** Kasa Asistanı bilgilendirme metnini hangi büroda kim, ne zaman onayladı. Yalnız görüntüleme. */
export function AdminYapayZekaOnaylariPage(): ReactElement {
  const [islem, setIslem] = useState<Islem>('TUMU')
  const [yazilan, setYazilan] = useState('')
  const [arama, setArama] = useState('')
  const [sayfa, setSayfa] = useState(1)
  const [secili, setSecili] = useState<AdminAsistanOnaySatiri | null>(null)
  const q = useQuery({
    queryKey: ['admin-asistan-onaylari', islem, arama, sayfa],
    queryFn: () =>
      adminAsistanOnaylariRequest({ islem: islem === 'TUMU' ? undefined : islem, arama, limit: SAYFA_BOYU, offset: (sayfa - 1) * SAYFA_BOYU }),
    placeholderData: keepPreviousData
  })
  const rows = q.data?.items ?? []
  const toplam = q.data?.toplam ?? 0
  const sayfaSayisi = Math.max(1, Math.ceil(toplam / SAYFA_BOYU))

  const ara = (e: FormEvent) => {
    e.preventDefault()
    setArama(yazilan.trim())
    setSayfa(1)
  }

  return (
    <div className="w-full max-w-none space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Yapay Zekâ Onayları</h1>
        <p className="mt-1 text-sm text-slate-600">
          Kasa Asistanı bilgilendirme metnini kimin, ne zaman onayladığı ve asistanı kimin kapattığı. Kayıtlar buradan değiştirilemez ve silinemez.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            ['TUMU', 'Tümü'],
            ['ONAY', 'Onaylar'],
            ['KAPATMA', 'Kapatmalar']
          ] as [Islem, string][]
        ).map(([id, label]) => (
          <Button
            key={id}
            type="button"
            size="sm"
            variant={islem === id ? 'primary' : 'outline'}
            onClick={() => {
              setIslem(id)
              setSayfa(1)
            }}
          >
            {label}
          </Button>
        ))}
        <form onSubmit={ara} className="ml-auto flex items-center gap-2">
          <input
            type="search"
            aria-label="Büro, kişi veya e-posta ara"
            placeholder="Büro, kişi veya e-posta"
            value={yazilan}
            onChange={(e) => setYazilan(e.target.value)}
            className="h-9 w-64 rounded-md border border-slate-300 bg-white px-3 text-sm"
          />
          <Button type="submit" size="sm" variant="outline">
            Ara
          </Button>
        </form>
      </div>

      <Card className="overflow-hidden border-slate-200 shadow-sm">
        <CardHeader className="border-b border-slate-100 bg-slate-50/80 py-3">
          <CardTitle className="text-base">Kayıtlar ({toplam.toLocaleString('tr-TR')})</CardTitle>
        </CardHeader>
        <CardBody className="p-0">
          {q.isLoading ? (
            <p className="px-4 py-10 text-center text-sm text-slate-500">Yükleniyor…</p>
          ) : q.isError ? (
            <p className="px-4 py-10 text-center text-sm text-danger">{q.error instanceof Error ? q.error.message : 'Veri alınamadı.'}</p>
          ) : rows.length === 0 ? (
            <div className="p-6">
              <EmptyState title="Kayıt yok" description="Bu aramaya uyan onay kaydı yok." />
            </div>
          ) : (
            <div className="w-full max-w-full min-w-0 overflow-x-auto">
              <Table className="w-full">
                <THead>
                  <TR>
                    <TH>Tarih</TH>
                    <TH>Büro</TH>
                    <TH>Kişi</TH>
                    <TH>İşlem</TH>
                    <TH>Metin</TH>
                    <TH>IP adresi</TH>
                    <TH>Cihaz</TH>
                    <TH>Ayrıntı</TH>
                  </TR>
                </THead>
                <TBody>
                  {rows.map((r) => (
                    <TR key={r.id}>
                      <TD className="whitespace-nowrap text-xs">{formatDateTimeTR(r.tarih)}</TD>
                      <TD>
                        {r.tenantId ? (
                          <Link to={`/admin/burolar/${r.tenantId}`} className="font-medium text-slate-900 hover:underline">
                            {r.buroAdi ?? '—'}
                          </Link>
                        ) : (
                          <span className="font-medium text-slate-900">{r.buroAdi ?? 'Bilinmiyor'} (silinmiş)</span>
                        )}
                        {r.musteriNo ? <p className="text-xs text-slate-500">#{r.musteriNo}</p> : null}
                      </TD>
                      <TD>
                        {r.adSoyad ?? 'Silinmiş kullanıcı'}
                        {r.eposta ? <p className="text-xs text-slate-500">{r.eposta}</p> : null}
                      </TD>
                      <TD>{r.islem === 'ONAY' ? <Badge variant="success">Onayladı</Badge> : <Badge variant="danger">Kapattı</Badge>}</TD>
                      <TD className="whitespace-nowrap text-xs">
                        {r.metinSurum == null ? '—' : `${r.metinSurum}. sürüm${r.metinSurum === q.data?.guncelSurum ? ' (güncel)' : ' (eski)'}`}
                      </TD>
                      <TD className="whitespace-nowrap text-xs">{r.ipAdresi ?? '—'}</TD>
                      <TD className="whitespace-nowrap text-xs">{cihazOzeti(r.cihaz)}</TD>
                      <TD>
                        <Button type="button" size="sm" variant="outline" onClick={() => setSecili(r)}>
                          Göster
                        </Button>
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
              {sayfaSayisi > 1 ? (
                <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-4 py-3 text-sm text-slate-600">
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
            </div>
          )}
        </CardBody>
      </Card>

      {secili ? (
        <AdminScrim title={secili.islem === 'ONAY' ? 'Onay kaydı' : 'Kapatma kaydı'} onClose={() => setSecili(null)}>
          <div className="max-h-[70vh] overflow-y-auto">
            <dl>
              <Satir ad="Büro" deger={secili.buroAdi ?? 'Bilinmiyor'} />
              <Satir ad="Kişi" deger={secili.adSoyad ?? 'Silinmiş kullanıcı'} />
              <Satir ad="Kullanıcı adı" deger={secili.kullaniciAdi ?? '—'} />
              <Satir ad="E-posta" deger={secili.eposta ?? '—'} />
              <Satir ad="Tarih" deger={formatDateTimeTR(secili.tarih)} />
              <Satir ad="IP adresi" deger={secili.ipAdresi ?? '—'} />
              <Satir ad="Cihaz" deger={secili.cihaz ?? '—'} />
              <Satir ad="Kayıt no" deger={secili.id} />
            </dl>
            {secili.islem === 'ONAY' ? (
              <>
                <h3 className="mt-3 text-sm font-semibold text-slate-900">Onaylanan metin ({secili.metinSurum}. sürüm)</h3>
                <p className="mt-1 whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm leading-relaxed text-slate-700">
                  {secili.metin ?? 'Bu kayıtta metin yok.'}
                </p>
              </>
            ) : null}
          </div>
        </AdminScrim>
      ) : null}
    </div>
  )
}
