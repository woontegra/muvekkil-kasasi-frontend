import { useQuery } from '@tanstack/react-query'
import type { ReactElement } from 'react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { adminAsistanKullanimRequest, type AdminAsistanKullanimSatiri } from '../../api/adminApi'
import { Badge, Button, Card, CardBody, CardHeader, CardTitle, EmptyState, Table, TBody, TD, TH, THead, TR } from '../../components/ui'
import { formatDateTimeTR } from '../../utils/formatters'

type Filtre = 'KULLANAN' | 'ACIK_KULLANMAYAN' | 'HIC_ACMAYAN' | 'TUMU'

function durumRozeti(r: AdminAsistanKullanimSatiri): ReactElement {
  if (r.durum === 'ACIK') return <Badge variant="success">Açık</Badge>
  if (r.durum === 'KAPALI') return <Badge variant="danger">Kapattı</Badge>
  return <Badge variant="default">Hiç açılmadı</Badge>
}

function Kutu({ baslik, deger, alt }: { baslik: string; deger: string; alt?: string }): ReactElement {
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{baslik}</p>
      <p className="mt-1 text-2xl font-bold tracking-tight text-slate-900">{deger}</p>
      {alt ? <p className="text-xs text-slate-500">{alt}</p> : null}
    </div>
  )
}

const sayi = (n: number) => n.toLocaleString('tr-TR')
const SAYFA_BOYU = 25

/** Kasa Asistanı'nı hangi büro kullanıyor, hangisi kullanmıyor. Yalnız görüntüleme. */
export function AdminAsistanKullanimPage(): ReactElement {
  const [filtre, setFiltre] = useState<Filtre>('TUMU')
  const [demoGizle, setDemoGizle] = useState(false)
  const [sayfa, setSayfa] = useState(1)
  const q = useQuery({ queryKey: ['admin-asistan-kullanim'], queryFn: adminAsistanKullanimRequest })

  const rows = useMemo(() => {
    const all = (q.data?.items ?? []).filter((r) => !demoGizle || !r.demoMu)
    if (filtre === 'KULLANAN') return all.filter((r) => r.toplamKomut > 0)
    if (filtre === 'ACIK_KULLANMAYAN') return all.filter((r) => r.durum === 'ACIK' && r.son30GunKomut === 0)
    if (filtre === 'HIC_ACMAYAN') return all.filter((r) => r.durum === 'HIC_ACILMADI')
    return all
  }, [q.data, filtre, demoGizle])

  const sayfaSayisi = Math.max(1, Math.ceil(rows.length / SAYFA_BOYU))
  const gecerliSayfa = Math.min(sayfa, sayfaSayisi)
  const gorunen = rows.slice((gecerliSayfa - 1) * SAYFA_BOYU, gecerliSayfa * SAYFA_BOYU)

  const o = q.data?.ozet
  const filtreler: { id: Filtre; label: string }[] = [
    { id: 'TUMU', label: 'Tümü' },
    { id: 'KULLANAN', label: 'Kullananlar' },
    { id: 'ACIK_KULLANMAYAN', label: 'Açık ama 30 gündür kullanmayan' },
    { id: 'HIC_ACMAYAN', label: 'Hiç açmayanlar' }
  ]

  return (
    <div className="w-full max-w-none space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Asistan Kullanımı</h1>
        <p className="mt-1 text-sm text-slate-600">Kasa Asistanı'nı hangi büroların açtığı, ne kadar kullandığı ve kalan kredileri.</p>
      </div>

      {o ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <Kutu baslik="Asistanı açık büro" deger={sayi(o.acikBuro)} />
          <Kutu baslik="Bu ay kullanan büro" deger={sayi(o.buAyKullananBuro)} />
          <Kutu baslik="Bu ay komut" deger={sayi(o.buAyKomut)} />
          <Kutu baslik="Toplam komut" deger={sayi(o.toplamKomut)} />
          <Kutu baslik="Kredi satışı" deger={`${sayi(o.satinAlinanTL)} TL`} alt="Onaylanan paketler" />
          <Kutu baslik="Bekleyen talep" deger={sayi(o.bekleyenTalep)} alt={o.bekleyenTalep ? 'Asistan Kredi Talepleri’ne bakın' : undefined} />
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        {filtreler.map((f) => (
          <Button key={f.id} type="button" size="sm" variant={filtre === f.id ? 'primary' : 'outline'} onClick={() => {
              setFiltre(f.id)
              setSayfa(1)
            }}>
            {f.label}
          </Button>
        ))}
        <label className="ml-2 flex items-center gap-1.5 text-sm text-slate-600">
          <input type="checkbox" checked={demoGizle} onChange={(e) => {
              setDemoGizle(e.target.checked)
              setSayfa(1)
            }} />
          Demo hesapları gizle
        </label>
      </div>

      <Card className="overflow-hidden border-slate-200 shadow-sm">
        <CardHeader className="border-b border-slate-100 bg-slate-50/80 py-3">
          <CardTitle className="text-base">Bürolar ({sayi(rows.length)})</CardTitle>
        </CardHeader>
        <CardBody className="p-0">
          {q.isLoading ? (
            <p className="px-4 py-10 text-center text-sm text-slate-500">Yükleniyor…</p>
          ) : q.isError ? (
            <p className="px-4 py-10 text-center text-sm text-danger">{q.error instanceof Error ? q.error.message : 'Veri alınamadı.'}</p>
          ) : rows.length === 0 ? (
            <div className="p-6">
              <EmptyState title="Kayıt yok" description="Bu filtreye uyan büro yok." />
            </div>
          ) : (
            <div className="w-full max-w-full min-w-0 overflow-x-auto">
              <Table className="w-full">
                <THead>
                  <TR>
                    <TH>Büro</TH>
                    <TH>Asistan</TH>
                    <TH>Bu ay</TH>
                    <TH>Son 30 gün</TH>
                    <TH>Toplam</TH>
                    <TH>Nasıl</TH>
                    <TH>Kişi</TH>
                    <TH>Son kullanım</TH>
                    <TH>Kalan kredi</TH>
                    <TH>Satın aldığı</TH>
                  </TR>
                </THead>
                <TBody>
                  {gorunen.map((r) => (
                    <TR key={r.tenantId}>
                      <TD>
                        <Link to={`/admin/burolar/${r.tenantId}`} className="font-medium text-slate-900 hover:underline">
                          {r.buroAdi}
                        </Link>
                        <p className="text-xs text-slate-500">
                          {r.musteriNo ? `#${r.musteriNo}` : ''}
                          {r.demoMu ? ' · Demo' : ''}
                        </p>
                      </TD>
                      <TD>
                        {durumRozeti(r)}
                        {r.durumTarihi ? <p className="mt-0.5 text-[11px] text-slate-500">{formatDateTimeTR(r.durumTarihi)}</p> : null}
                      </TD>
                      <TD className="font-semibold">{sayi(r.buAyKomut)}</TD>
                      <TD>{sayi(r.son30GunKomut)}</TD>
                      <TD>{sayi(r.toplamKomut)}</TD>
                      <TD className="whitespace-nowrap text-xs text-slate-600">
                        {r.toplamKomut ? `Mobil ${sayi(r.mobilKomut)} · Sesli ${sayi(r.sesliKomut)} · Belge ${sayi(r.belgeKomut)}` : '—'}
                      </TD>
                      <TD>{r.kullananKisi ? sayi(r.kullananKisi) : '—'}</TD>
                      <TD className="whitespace-nowrap text-xs">{r.sonKullanim ? formatDateTimeTR(r.sonKullanim) : '—'}</TD>
                      <TD>{r.kalanKredi == null ? '—' : <span className={r.kalanKredi <= 20 ? 'font-semibold text-danger' : ''}>{sayi(r.kalanKredi)}</span>}</TD>
                      <TD className="whitespace-nowrap text-xs">
                        {r.satinAlinanKredi ? `${sayi(r.satinAlinanKredi)} kredi · ${sayi(r.satinAlinanTL)} TL` : '—'}
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
              {sayfaSayisi > 1 ? (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-4 py-3 text-sm text-slate-600">
                  <span>
                    {sayi((gecerliSayfa - 1) * SAYFA_BOYU + 1)}–{sayi(Math.min(gecerliSayfa * SAYFA_BOYU, rows.length))} / {sayi(rows.length)} büro
                  </span>
                  <div className="flex items-center gap-2">
                    <Button type="button" size="sm" variant="outline" disabled={gecerliSayfa <= 1} onClick={() => setSayfa(gecerliSayfa - 1)}>
                      ‹ Önceki
                    </Button>
                    <span>
                      Sayfa {gecerliSayfa} / {sayfaSayisi}
                    </span>
                    <Button type="button" size="sm" variant="outline" disabled={gecerliSayfa >= sayfaSayisi} onClick={() => setSayfa(gecerliSayfa + 1)}>
                      Sonraki ›
                    </Button>
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </CardBody>
      </Card>
      <p className="text-xs text-slate-500">
        “Kalan kredi” boşsa büro, kredi sistemi geldikten sonra asistanı henüz açmamıştır (ücretsiz 300 kredi asistan ilk açıldığında tanımlanır). Komut sayıları asistana verilen her yazılı/sesli istek ve belge okutmadır.
      </p>
    </div>
  )
}
