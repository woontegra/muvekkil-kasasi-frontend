const TUR_ADI: Record<string, string> = {
  MUVEKKIL: 'müvekkil adı',
  DOSYA: 'dosya bilgisi',
  DOSYANO: 'dosya no',
  KISI: 'kişi adı',
  TEL: 'telefon',
  TC: 'TC kimlik no',
  IBAN: 'IBAN',
  EPOSTA: 'e-posta',
  ADRES: 'adres',
  NO: 'numara',
  TAKSIT: 'taksit kodu',
  ODEME: 'ödeme kodu'
}

/** { MUVEKKIL: 1, DOSYA: 2 } → "1 müvekkil adı, 2 dosya bilgisi" */
export function gizlenenOzeti(g: Record<string, number>): string {
  const p = Object.entries(g).map(([t, n]) => `${n} ${TUR_ADI[t] ?? t.toLowerCase()}`)
  return p.length ? p.join(', ') : '—'
}
