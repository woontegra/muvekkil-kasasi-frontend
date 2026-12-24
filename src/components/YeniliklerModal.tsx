import type { ReactElement } from 'react'
import { useEffect, useState } from 'react'
import { SON_YENILIK } from '../config/yenilikler'

const anahtar = (kullaniciId: string) => `mk-yenilik-goruldu:${kullaniciId}`

function gorulduOku(kullaniciId: string): string | null {
  try {
    return localStorage.getItem(anahtar(kullaniciId))
  } catch {
    return null
  }
}

function gorulduYaz(kullaniciId: string, surum: string): void {
  try {
    localStorage.setItem(anahtar(kullaniciId), surum)
  } catch {
    /* gizli sekme vb. — yok say */
  }
}

/** Güncellemeden sonraki ilk girişte "Program güncellendi" penceresi (kullanıcı başına bir kez). */
export function YeniliklerModal({ kullaniciId, asistaniAc }: { kullaniciId?: string; asistaniAc: () => void }): ReactElement | null {
  const [acik, setAcik] = useState(false)

  useEffect(() => {
    if (!kullaniciId || !SON_YENILIK) return
    if (gorulduOku(kullaniciId) !== SON_YENILIK.surum) setAcik(true)
  }, [kullaniciId])

  if (!acik || !SON_YENILIK || !kullaniciId) return null
  const y = SON_YENILIK
  const kapat = () => {
    gorulduYaz(kullaniciId, y.surum)
    setAcik(false)
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="yenilik-baslik">
      <div className="w-full max-w-lg overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl">
        <div className="bg-gradient-to-br from-[#0E3F86] to-[#1769E0] px-5 py-4 text-white">
          <p className="text-xs font-semibold uppercase tracking-wide opacity-80">Program güncellendi · {y.tarih}</p>
          <h2 id="yenilik-baslik" className="mt-1 text-lg font-bold">
            {y.baslik}
          </h2>
        </div>
        <ul className="max-h-[60dvh] space-y-2.5 overflow-y-auto px-5 py-4 text-sm leading-relaxed text-ink">
          {y.maddeler.map((m, i) => (
            <li key={i} className="flex gap-2.5">
              <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-hidden />
              <span>{m}</span>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap justify-end gap-2 border-t border-border px-5 py-3">
          {y.asistanDugmesi ? (
            <button
              type="button"
              onClick={() => {
                kapat()
                asistaniAc()
              }}
              className="rounded-lg border border-border px-4 py-2 text-sm font-semibold text-ink hover:bg-surface-muted"
            >
              Asistanı dene
            </button>
          ) : null}
          <button type="button" onClick={kapat} className="rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white">
            Tamam
          </button>
        </div>
      </div>
    </div>
  )
}
