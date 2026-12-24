/**
 * "Program güncellendi" penceresinde gösterilen yenilikler.
 * Her güncellemede EN ÜSTE yeni bir kayıt ekleyin; `surum` benzersiz olmalı (tarih yeterli).
 * Kullanıcı en son gördüğü sürümden yeni bir kayıt varsa ilk girişinde pencere bir kez açılır.
 */
export type Yenilik = {
  surum: string
  tarih: string
  baslik: string
  maddeler: string[]
  /** Pencerede "Asistanı dene" düğmesi gösterilsin mi. */
  asistanDugmesi?: boolean
}

export const YENILIKLER: Yenilik[] = [
  {
    surum: '2026-12-24',
    tarih: '24 Aralık 2026',
    baslik: 'Yeni: Kasa Asistanı (yapay zekâ)',
    maddeler: [
      'Sağ üstteki Asistan düğmesiyle programa yazarak veya konuşarak iş yaptırabilirsiniz: müvekkil ve dosya açma, vekalet ücreti ve taksit planı, avans, tahsilat, masraf ve randevu girişi.',
      'Fiş, harç makbuzu veya dekont fotoğrafını ya da PDF’ini ekleyin; asistan okuyup kaydı sizin için hazırlasın.',
      'Asistan hiçbir kaydı onayınız olmadan yapmaz; her işlemi önce size gösterir.',
      'Her lisans yılında 200 kredi ücretsiz. Kredi bitince “Kredi al” ile paket alabilirsiniz.',
      'Döviz kurları (TCMB) yeniden düzenli güncelleniyor.'
    ],
    asistanDugmesi: true
  }
]

export const SON_YENILIK: Yenilik | undefined = YENILIKLER[0]
