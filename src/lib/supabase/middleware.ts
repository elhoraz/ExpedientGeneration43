import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { verifySignedAdminSession } from '@/lib/admin-auth'
import { getAppEntryRedirectPath, isAppEntryServerRequest } from '@/lib/appShell'

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // IMPORTANT: Avoid writing any logic between createServerClient and
  // supabase.auth.getUser(). A simple mistake could make it very hard to debug
  // issues with cross-site tracking.
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const redirectTo = (pathname: string, clearSearch = false) => {
    const url = request.nextUrl.clone()
    url.pathname = pathname
    if (clearSearch) {
      url.search = ''
    }
    const redirectResponse = NextResponse.redirect(url)
    supabaseResponse.cookies.getAll().forEach((cookie) => {
      redirectResponse.cookies.set(cookie)
    })
    return redirectResponse
  }

  // Native Android APK & installed PWA launches on `/` skip web landing page
  if (
    isAppEntryServerRequest(
      request.nextUrl.pathname,
      request.nextUrl.searchParams,
      request.headers.get('user-agent')
    )
  ) {
    return redirectTo(getAppEntryRedirectPath(Boolean(user)), true)
  }

  const isAuthRoute = request.nextUrl.pathname.startsWith('/login') || request.nextUrl.pathname.startsWith('/register')

  const isPublicRoute = 
    request.nextUrl.pathname === '/' ||
    request.nextUrl.pathname === '/robots.txt' ||
    request.nextUrl.pathname === '/sitemap.xml' ||
    request.nextUrl.pathname.startsWith('/assets/') ||
    request.nextUrl.pathname.startsWith('/images/') ||
    request.nextUrl.pathname.startsWith('/fonts/') ||
    request.nextUrl.pathname.startsWith('/sequence/') ||
    request.nextUrl.pathname.startsWith('/uploads/') ||
    request.nextUrl.pathname.startsWith('/vendor/') ||
    request.nextUrl.pathname.startsWith('/manifest') ||
    request.nextUrl.pathname.startsWith('/sw.js') ||
    request.nextUrl.pathname.startsWith('/workbox-') ||
    request.nextUrl.pathname.startsWith('/login') ||
    request.nextUrl.pathname.startsWith('/register') ||
    request.nextUrl.pathname.startsWith('/forgot-password') ||
    request.nextUrl.pathname.startsWith('/auth') ||
    request.nextUrl.pathname.startsWith('/download') ||
    request.nextUrl.pathname === '/panduan' ||
    request.nextUrl.pathname === '/privacy' ||
    request.nextUrl.pathname === '/kebijakan-privasi' ||
    request.nextUrl.pathname === '/delete-account' ||
    request.nextUrl.pathname === '/offline' ||
    request.nextUrl.pathname === '/b' ||
    request.nextUrl.pathname.startsWith('/b/') ||
    request.nextUrl.pathname.startsWith('/beranda') ||
    request.nextUrl.pathname.startsWith('/direktori') ||
    request.nextUrl.pathname.startsWith('/galeri') ||
    request.nextUrl.pathname.startsWith('/quran') ||
    request.nextUrl.pathname.startsWith('/matsurat') ||
    request.nextUrl.pathname.startsWith('/asmaul-husna') ||
    request.nextUrl.pathname.startsWith('/mahfuzhat') ||
    request.nextUrl.pathname.startsWith('/kiblat') ||
    request.nextUrl.pathname.startsWith('/tasbih') ||
    request.nextUrl.pathname.startsWith('/sirah') ||
    request.nextUrl.pathname.startsWith('/birthday') ||
    request.nextUrl.pathname.startsWith('/photobooth') ||
    /\.(?:svg|png|jpg|jpeg|gif|webp|ico|avif|css|js|woff|woff2|ttf|eot|otf|txt|xml|html|mp3|m4a|wav|ogg|aac|flac|mp4|webm|json|glb|gltf)$/i.test(request.nextUrl.pathname);

  if (!user && !isPublicRoute) {
    // If not logged in and not accessing public routes
    if (request.nextUrl.pathname.startsWith('/api/')) {
       // Do not redirect API requests, let them handle it or return 401
    } else {
       return redirectTo('/login')
    }
  }

  if (user && isAuthRoute) {
    // If logged in and accessing auth routes, redirect to beranda
    return redirectTo('/beranda')
  }

  // 1. Admin API Route Protection
  const isAdminApiRoute = request.nextUrl.pathname.startsWith('/api/admin')
  const isUnlockApi = request.nextUrl.pathname === '/api/admin/unlock'
  
  if (isAdminApiRoute && !isUnlockApi) {
    const cronHeader = request.headers.get('authorization')
    const isCron = Boolean(process.env.CRON_SECRET && cronHeader === `Bearer ${process.env.CRON_SECRET}`)
    
    if (!isCron) {
      const adminSession = request.cookies.get('expedient_admin_session')
      const isValidAdmin = await verifySignedAdminSession(adminSession?.value)
      if (!isValidAdmin) {
        return NextResponse.json(
          { error: 'Unauthorized: Sesi admin diperlukan atau telah kedaluwarsa' },
          { status: 401 }
        )
      }
    }
  }

  // 2. Admin UI Page Protection (Cryptographic Signed Session verification)
  const isAdminPageRoute = request.nextUrl.pathname.startsWith('/admin')
  const isUnlockPage = request.nextUrl.pathname === '/admin/unlock'
  
  if (isAdminPageRoute && !isUnlockPage) {
    const adminSession = request.cookies.get('expedient_admin_session')
    const isValidAdmin = await verifySignedAdminSession(adminSession?.value)
    if (!isValidAdmin) {
      const url = request.nextUrl.clone()
      url.pathname = '/admin/unlock'
      return NextResponse.redirect(url)
    }
  }

  return supabaseResponse
}
