import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { ReactElement } from 'react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { adminAsistanGonderimleriRequest } from '../../api/adminApi'
import { Button, Card, CardBody, CardHeader, CardTitle, EmptyState, Table, TBody, TD, TH, THead, TR } from '../../components/ui'
import { gizlenenOzeti } from '../../lib/asistanGizlenen'
import { formatDateTimeTR } from '../../utils/formatters'

const SAYFA_BOYU = 25

/** Hangi büro ne zaman yapay zekâya gönderim yaptı, kaç bilgi gizlendi. Komut metni bilerek gösterilmez. */
export function AdminYapayZekaGonderimleriPage(): ReactElement {
  const [sayfa, setSayfa] = useState(1)
  const q = useQuery({
    queryKey: ['admin-asistan-gonderimleri', sayfa],
    queryFn: () => adminAsistanGonderimleriRequest({ limit: SAYFA_BOYU, offset: (sayfa - 1) * SAYFA_BOYU }),
    placeholderData: keepPreviousData
  })
  const rows = q.data?.items ?? []
  const toplam = q.data?.toplam ?? 0
  const sayfaSayisi = Math.max(1, Math.ceil(toplam / SAYFA_BOYU))

  return (
    <div className="w-full max-w-none space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Yapay Zekâ Gönderimleri</h1>
        <p className="mt-1 text-sm text-slate-600">
          Hangi büronun ne zaman gönderim yaptığı ve kaç bilginin gizlendiği. Komut metinleri büroya aittir, burada gösterilmez; büro kendi asistan ekranındaki “Yapay zekâya gönderilenler” sayfasında görür.
        </p>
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
              <EmptyState title="Kayıt yok" description="Henüz gönderim kaydı yok." />
            </div>
          ) : (
            <div className="w-full max-w-full min-w-0 overflow-x-auto">
              <Table className="w-full">
                <THead>
                  <TR>
                    <TH>Tarih</TH>
                    <TH>Büro</TH>
                    <TH>Kişi</TH>
                    <TH>Nereden</TH>
                    <TH>Gizlenen</TH>
                    <TH>Belge</TH>
                  </TR>
                </THead>
                <TBody>
                  {rows.map((r) => (
                    <TR key={r.id}>
                      <TD className="whitespace-nowrap text-xs">{formatDateTimeTR(r.tarih)}</TD>
                      <TD>
                        <Link to={`/admin/burolar/${r.tenantId}`} className="font-medium text-slate-900 hover:underline">
                          {r.buroAdi ?? '—'}
                        </Link>
                        {r.musteriNo ? <p className="text-xs text-slate-500">#{r.musteriNo}</p> : null}
                      </TD>
                      <TD>{r.adSoyad ?? 'Silinmiş kullanıcı'}</TD>
                      <TD>{r.kaynak === 'mobil' ? 'Mobil' : 'Web'}</TD>
                      <TD>{gizlenenOzeti(r.gizlenen)}</TD>
                      <TD>{r.belge ? 'Ofis gideri' : '—'}</TD>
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
      <Card className="border-slate-200 shadow-sm">
        <CardHeader className="border-b border-slate-100 bg-slate-50/80 py-3">
          <CardTitle className="text-base">Silme kayıtları</CardTitle>
        </CardHeader>
        <CardBody>
          {q.data?.silmeler?.length ? (
            <ul className="space-y-1 text-sm text-slate-700">
              {q.data.silmeler.map((s) => (
                <li key={s.tarih}>
                  {formatDateTimeTR(s.tarih)} · {s.adet.toLocaleString('tr-TR')} kayıt silindi
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">Henüz silinen kayıt yok. 1 yılı dolan gönderim kayıtları kendiliğinden silinir ve burada listelenir.</p>
          )}
        </CardBody>
      </Card>
    </div>
  )
}
