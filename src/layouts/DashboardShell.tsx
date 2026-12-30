import { useQuery } from '@tanstack/react-query'
import type { ReactElement } from 'react'
import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { getDashboardSummary } from '../api/dashboard'
import { getCurrentLicense } from '../api/license'
import { APP_BASE, HOME_PAGE_LABEL } from '../config/appPaths'
import { sidebarNavForRole } from '../config/nav'
import { useAuth } from '../contexts/AuthContext'
import { roleLabel } from '../lib/roleLabel'
import { Badge, Button, Card, CardBody, CardHeader, CardTitle, AlertBox } from '../components/ui'
import { useSafeBackdropClose } from '../components/ui/useSafeBackdropClose'
import { PageTransition } from '../motion'
import { AppSidebar, MobileNavDrawer } from '../components/shell/AppSidebar'
import { DemoTrialBanner, shouldShowDemoTrialBanner } from '../components/shell/DemoTrialBanner'
import {
  LicenseRenewalBanner,
  shouldShowLicenseRenewalBanner
} from '../components/shell/LicenseRenewalBanner'
import { TopbarActionChip } from '../components/shell/TopbarActionChip'
import { TcmbHeaderRates, TcmbHeaderRatesMobile } from '../components/kurlar/TcmbHeaderRates'
import { PROGRAM_ICON_SRC } from '../branding'
import { AsistanPanel, Orb } from '../components/asistan/AsistanPanel'
import { YeniliklerModal } from '../components/YeniliklerModal'
import { MaliKontrolMerkeziModal } from '../components/dashboard/MaliKontrolMerkeziModal'
import { getMaliKontrolUyarilari, MALI_KONTROL_QUERY_KEY } from '../api/maliKontrol'

import type { AuthUserDto } from '../types/auth'

function userInitials(adSoyad: string | undefined): string {
  if (!adSoyad?.trim()) return '?'
  const parts = adSoyad.trim().split(/\s+/).filter(Boolean)
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ''}${parts[parts.length - 1]![0] ?? ''}`.toUpperCase()
  }
  return (parts[0]!.slice(0, 2) || '?').toUpperCase()
}

function normalizePath(pathname: string): string {
  const p = pathname.replace(/\/$/, '')
  return p || APP_BASE
}

function mobilePageSubtitle(pathname: string, role: AuthUserDto['role'] | undefined): string {
  const p = normalizePath(pathname)
  if (p === APP_BASE) return HOME_PAGE_LABEL
  if (p.startsWith(`${APP_BASE}/muvekkiller/yeni`)) return 'Yeni müvekkil'
  if (p.includes('/dosyalar/yeni') && p.startsWith(`${APP_BASE}/muvekkil/`)) return 'Yeni dosya'
  if (p.includes('/dosya/') && p.startsWith(`${APP_BASE}/muvekkil/`)) return 'Dosya detayı'
  if (p.startsWith(`${APP_BASE}/muvekkil/`)) return 'Müvekkil detayı'
  if (p.startsWith(`${APP_BASE}/kullanicilar`)) return 'Kullanıcılar'
  if (p.startsWith(`${APP_BASE}/ayarlar/masaustu-ice-aktar`)) return 'Masaüstü içe aktar'
  if (p.startsWith(`${APP_BASE}/ayarlar`)) return 'Ayarlar'
  const nav = sidebarNavForRole(role)
  const hit = nav.find((x) => p === x.to || (x.to !== APP_BASE && (p === x.to || p.startsWith(`${x.to}/`))))
  return hit?.label ?? 'Uygulama'
}

export function DashboardShell(): ReactElement {
  const { session, logout } = useAuth()
  const loc = useLocation()
  const [onayAcik, setOnayAcik] = useState(false)
  const [navOpen, setNavOpen] = useState(false)
  const [asistanAcik, setAsistanAcik] = useState(false)
  const [maliKontrolAcik, setMaliKontrolAcik] = useState(false)
  const isMaliKontrolYetkili = session?.user.role === 'BURO_SAHIBI' || session?.user.role === 'AVUKAT_YONETICI'

  // Ctrl + Boşluk: Kasa Asistanı'nı aç/kapat
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && (e.code === 'Space' || e.key === ' ')) {
        e.preventDefault()
        setAsistanAcik((v) => !v)
      } else if (e.key === 'Escape') {
        setAsistanAcik(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const onayBackdropClose = useSafeBackdropClose(() => setOnayAcik(false))

  const summaryQuery = useQuery({
    queryKey: ['dashboard-summary'],
    queryFn: getDashboardSummary,
    staleTime: 30_000,
    retry: 1
  })

  const licenseQuery = useQuery({
    queryKey: ['tenant-license-current'],
    queryFn: getCurrentLicense,
    staleTime: 60_000,
    refetchOnWindowFocus: true,
    retry: 1
  })

  // Onay bekleyenler penceresinden "Mali Kontrol'ü aç" ile açılır (ana sayfadaki kartla aynı veri)
  const maliKontrolQuery = useQuery({
    queryKey: MALI_KONTROL_QUERY_KEY,
    queryFn: getMaliKontrolUyarilari,
    staleTime: 60_000,
    retry: 1,
    enabled: isMaliKontrolYetkili && maliKontrolAcik
  })

  const s = summaryQuery.data
  const onaySayisi = s?.onayBekleyenToplam ?? 0
  const hasBadge = onaySayisi > 0

  const lic = licenseQuery.data
  const licenseHard =
    lic &&
    (lic.uyariSeviyesi === 'BITTI' || lic.uyariSeviyesi === 'PASIF' || lic.lisansDurumu === 'SURESI_DOLDU')
  const licenseInfoEksik = lic && lic.uyariSeviyesi === 'BILGI_EKSIK'
  const licenseSoftKritik = lic && lic.uyariSeviyesi === 'KRITIK' && !licenseHard
  const licenseSoftYaklasiyor = lic && lic.uyariSeviyesi === 'YAKLASIYOR' && !licenseHard
  const showDemoBanner = shouldShowDemoTrialBanner(lic)
  const showRenewalHeaderBanner = shouldShowLicenseRenewalBanner(lic) && !showDemoBanner
  /** Uygulama teması tüm /app sayfalarında; ana sayfaya özel bölümler ek sınıfla (styles/app-premium.css). */
  const themeClass = normalizePath(loc.pathname) === APP_BASE ? ' mk-app-premium mk-home-premium' : ' mk-app-premium'

  return (
    <div
      className={`flex h-[100dvh] max-h-[100dvh] w-full min-w-0 flex-col overflow-hidden bg-canvas md:flex-row${themeClass}`}
    >
      <AppSidebar role={session?.user.role} />
      <MobileNavDrawer
        open={navOpen}
        onClose={() => setNavOpen(false)}
        role={session?.user.role}
        buroAdi={session?.tenant.buroAdi}
      />

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="app-shell-header box-border flex shrink-0 items-center gap-2 border-b border-border bg-panel px-3 shadow-sm md:gap-4 md:px-5">
          <button
            type="button"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border bg-white text-ink lg:hidden"
            aria-label="Menüyü aç"
            onClick={() => setNavOpen(true)}
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path strokeLinecap="round" d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </button>

          <div className="flex min-w-0 flex-1 items-center gap-2 lg:hidden">
            <img src={PROGRAM_ICON_SRC} alt="" className="h-8 w-8 shrink-0 rounded-md object-contain" />
            <div className="min-w-0">
              <p className="truncate text-xs font-bold leading-tight text-ink">{session?.tenant.buroAdi ?? '—'}</p>
              <p className="truncate text-[11px] leading-tight text-ink-muted">
                {mobilePageSubtitle(loc.pathname, session?.user.role)}
              </p>
            </div>
          </div>

          <div className="hidden min-w-0 flex-1 lg:block">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">Büro</p>
            <p className="truncate text-sm font-bold leading-tight text-ink">{session?.tenant.buroAdi}</p>
          </div>

          <TcmbHeaderRatesMobile />
          <TcmbHeaderRates />

          <div className="flex shrink-0 items-center gap-1.5 md:gap-3">
            <button
              type="button"
              onClick={() => setAsistanAcik(true)}
              aria-label="Kasa Asistanı (Ctrl + Boşluk)"
              title="Kasa Asistanı (Ctrl + Boşluk)"
              className="inline-flex h-11 w-11 items-center justify-center gap-2 rounded-full border border-border bg-white text-sm font-semibold text-ink hover:bg-surface-muted lg:h-9 lg:w-auto lg:pl-1.5 lg:pr-3.5"
            >
              <Orb size={26} />
              <span className="hidden lg:inline">Asistan</span>
            </button>
            {hasBadge ? (
              <>
                <TopbarActionChip
                  type="button"
                  variant="default"
                  badge={onaySayisi}
                  className="hidden h-11 min-w-11 lg:inline-flex lg:h-8 lg:min-w-0"
                  onClick={() => setOnayAcik(true)}
                  aria-label={`Onay bekleyen, ${onaySayisi} kayıt`}
                >
                  Onay bekleyen
                </TopbarActionChip>
                <button
                  type="button"
                  className="relative inline-flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-white text-ink lg:hidden"
                  onClick={() => setOnayAcik(true)}
                  aria-label={`Onay bekleyen, ${onaySayisi} kayıt`}
                >
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 11l3 3L22 4" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
                  </svg>
                  <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">
                    {onaySayisi > 99 ? '99+' : onaySayisi}
                  </span>
                </button>
              </>
            ) : null}

            <div className="flex items-center gap-1.5 border-l border-border pl-1.5 md:gap-2 md:pl-3">
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[11px] font-bold text-primary md:h-8 md:w-8"
                aria-hidden
              >
                {userInitials(session?.user.adSoyad)}
              </div>
              <div className="hidden min-w-0 lg:block">
                <p className="max-w-[160px] truncate text-sm font-semibold leading-tight text-ink">{session?.user.adSoyad}</p>
                <p className="text-[11px] leading-tight text-ink-muted">{session ? roleLabel(session.user.role) : '—'}</p>
              </div>
              <button
                type="button"
                onClick={() => logout()}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink md:h-8 md:w-auto md:gap-1.5 md:px-2"
                aria-label="Çıkış yap"
              >
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
                </svg>
                <span className="hidden text-xs font-medium md:inline">Çıkış</span>
              </button>
            </div>
          </div>
        </header>

        {showDemoBanner && lic ? <DemoTrialBanner license={lic} /> : null}
        {showRenewalHeaderBanner && lic ? <LicenseRenewalBanner license={lic} /> : null}

        {onayAcik ? (
          <div
            className="fixed inset-0 z-30 flex items-start justify-end bg-black/25 p-3 pt-[var(--app-header-height)] backdrop-blur-[1px]"
            role="presentation"
            {...onayBackdropClose}
          >
            <Card
              className="max-h-[min(80vh,520px)] w-full max-w-md overflow-hidden shadow-card"
              onClick={(e) => e.stopPropagation()}
            >
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <CardTitle>Onay bekleyenler</CardTitle>
                <Button variant="ghost" size="sm" type="button" onClick={() => setOnayAcik(false)}>
                  Kapat
                </Button>
              </CardHeader>
              <CardBody className="max-h-[420px] space-y-2 overflow-y-auto">
                {summaryQuery.isError ? (
                  <p className="text-xs text-danger">Özet yüklenemedi. Sayfayı yenileyin.</p>
                ) : summaryQuery.isLoading ? (
                  <p className="text-xs text-ink-muted">Yükleniyor…</p>
                ) : s ? (
                  <>
                    <p className="text-xs text-ink-muted">
                      Onay bekleyen toplam: <strong className="text-ink">{s.onayBekleyenToplam}</strong> (dosya kasası{' '}
                      <strong>{s.dosyaKasaOnayBekleyen}</strong> + ofis kasası <strong>{s.ofisKasaOnayBekleyen}</strong>).
                    </p>
                    <ul className="space-y-2 text-sm">
                      <li className="rounded-lg border border-border bg-surface-muted/50 p-2.5">
                        <Badge variant="warning" className="!normal-case">
                          Dosya kasası
                        </Badge>
                        <p className="mt-1 text-ink-muted">
                          <strong className="text-ink">{s.dosyaKasaOnayBekleyen}</strong> onaysız hareket.
                          {isMaliKontrolYetkili
                            ? ' Hangi dosyada olduğunu görmek ve onaylamak için Mali Kontrol’ü açın.'
                            : ' İlgili müvekkilin dosya detayından onaylayın veya reddedin.'}
                        </p>
                        {isMaliKontrolYetkili ? (
                          <button
                            type="button"
                            className="mt-1 inline-block text-xs font-semibold text-primary hover:underline"
                            onClick={() => {
                              setOnayAcik(false)
                              setMaliKontrolAcik(true)
                            }}
                          >
                            Mali Kontrol’ü aç
                          </button>
                        ) : null}
                      </li>
                      <li className="rounded-lg border border-border bg-surface-muted/50 p-2.5">
                        <Badge variant="default" className="!normal-case">
                          Ofis kasası
                        </Badge>
                        <p className="mt-1 text-ink-muted">
                          <strong className="text-ink">{s.ofisKasaOnayBekleyen}</strong> onaysız hareket.
                        </p>
                        <Link
                          to={`${APP_BASE}/ofis-kasasi?onay=ONAYSIZ`}
                          className="mt-1 inline-block text-xs font-semibold text-primary hover:underline"
                          onClick={() => setOnayAcik(false)}
                        >
                          Ofis kasasına git
                        </Link>
                      </li>
                    </ul>
                  </>
                ) : (
                  <p className="text-xs text-ink-muted">Özet yok.</p>
                )}
              </CardBody>
            </Card>
          </div>
        ) : null}

        {isMaliKontrolYetkili ? (
          <MaliKontrolMerkeziModal
            open={maliKontrolAcik}
            onClose={() => setMaliKontrolAcik(false)}
            data={maliKontrolQuery.data}
            loading={maliKontrolQuery.isLoading}
          />
        ) : null}

        <main className="min-h-0 w-full min-w-0 flex-1 overflow-y-auto overscroll-contain bg-canvas px-3 py-4 md:px-6 md:py-5">
          {licenseInfoEksik && lic ? (
            <div className="mb-4 flex flex-col gap-2 rounded-lg border border-sky-300 bg-sky-50 px-3 py-3 text-sm text-sky-950 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:gap-4">
              <p className="min-w-0 font-medium">{lic.bilgiMesaji ?? 'Lisans bitiş tarihi henüz tanımlanmamış.'}</p>
              <Link
                to={`${APP_BASE}/ayarlar`}
                className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-md border border-sky-400 bg-white px-3 py-1.5 text-xs font-bold text-sky-950 hover:bg-sky-100 md:min-h-0"
              >
                Detayları gör
              </Link>
            </div>
          ) : null}
          {licenseHard ? (
            <div className="mb-4 flex flex-col gap-2 rounded-lg border border-red-300 bg-red-50 px-3 py-3 text-sm text-red-950 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:gap-4">
              <p className="min-w-0 font-medium">
                {lic.uyariSeviyesi === 'PASIF'
                  ? 'Büro erişimi pasif durumda. Woontegra ile iletişime geçin.'
                  : lic.lisansDurumu === 'SURESI_DOLDU' || lic.uyariSeviyesi === 'BITTI'
                    ? 'Lisans süreniz sona ermiştir. Yeni kayıt ve düzenleme işlemleri kapatılmıştır.'
                    : 'Lisans uyarısı: lütfen ayarlar sayfasından kontrol edin.'}
              </p>
              <Link
                to={`${APP_BASE}/ayarlar`}
                className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-md border border-red-400 bg-white px-3 py-1.5 text-xs font-bold text-red-900 hover:bg-red-100 md:min-h-0"
              >
                Detayları gör
              </Link>
            </div>
          ) : null}
          {licenseSoftKritik && lic && !showDemoBanner && !showRenewalHeaderBanner ? (
            <div className="mb-4 flex flex-col gap-2 rounded-lg border border-orange-400 bg-gradient-to-r from-orange-50 to-amber-50 px-3 py-3 text-sm text-orange-950 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:gap-4">
              <p className="min-w-0 font-medium">
                Lisansınızın bitmesine {licenseQuery.data?.kalanGun ?? '—'} gün kaldı.
              </p>
              <Link
                to={`${APP_BASE}/ayarlar`}
                className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-md border border-orange-500 bg-white px-3 py-1.5 text-xs font-bold text-orange-950 hover:bg-orange-100 md:min-h-0"
              >
                Lisansı yenile
              </Link>
            </div>
          ) : null}
          {licenseSoftYaklasiyor && lic && !showDemoBanner && !showRenewalHeaderBanner ? (
            <div className="mb-4 flex flex-col gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-3 text-sm text-amber-950 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:gap-4">
              <p className="min-w-0 font-medium">Lisansınızın bitmesine {licenseQuery.data?.kalanGun ?? '—'} gün kaldı.</p>
              <Link
                to={`${APP_BASE}/ayarlar`}
                className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-md border border-amber-500/60 bg-white px-3 py-1.5 text-xs font-bold text-amber-950 hover:bg-amber-100 md:min-h-0"
              >
                Detayları gör
              </Link>
            </div>
          ) : null}
          {!lic && session?.tenant.lisansDurumu === 'SURESI_DOLDU' ? (
            <div className="mb-4">
              <AlertBox variant="warning" title="Lisans süreniz sona erdi">
                Görüntüleme yapabilirsiniz; yeni kayıt ve düzenleme işlemleri engellenmiştir. Yenileme için Woontegra ile iletişime geçin.
              </AlertBox>
            </div>
          ) : null}
          <PageTransition />
        </main>
      </div>
      <AsistanPanel acik={asistanAcik} kapat={() => setAsistanAcik(false)} />
      <YeniliklerModal kullaniciId={session?.user.id} asistaniAc={() => setAsistanAcik(true)} />
    </div>
  )
}
