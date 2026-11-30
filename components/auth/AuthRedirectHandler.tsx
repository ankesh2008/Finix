'use client'

import { Suspense, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'

function AuthRedirectInner() {
  const router = useRouter()
  const searchParams = useSearchParams()

  useEffect(() => {
    const code = searchParams.get('code')
    const tokenHash = searchParams.get('token_hash')
    const type = searchParams.get('type')

    if (code || (tokenHash && type)) {
      window.location.replace(`/auth/callback${window.location.search}`)
      return
    }

    const queryError = searchParams.get('error')
    const queryErrorCode = searchParams.get('error_code')
    const queryErrorDesc = searchParams.get('error_description')

    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''))
    const hashError = hashParams.get('error')
    const hashErrorCode = hashParams.get('error_code')
    const hashErrorDesc = hashParams.get('error_description')

    const err = queryError ?? hashError
    const errCode = queryErrorCode ?? hashErrorCode
    const errDesc = queryErrorDesc ?? hashErrorDesc

    if (err || errCode) {
      const nextParams = new URLSearchParams()
      if (err) nextParams.set('error', err)
      if (errCode) nextParams.set('error_code', errCode)
      if (errDesc) nextParams.set('error_description', errDesc)
      router.replace(`/login?${nextParams.toString()}`)
    }
  }, [router, searchParams])

  return null
}

export function AuthRedirectHandler() {
  return (
    <Suspense fallback={null}>
      <AuthRedirectInner />
    </Suspense>
  )
}
