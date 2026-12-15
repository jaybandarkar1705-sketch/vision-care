import { ShieldAlert } from 'lucide-react'
import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAccount } from '../../context'
import { Badge, Button, Card } from '../common'

/**
 * Enforces strict authenticated Admin-role entry for all `/admin/*` workspace routes.
 * Demo Mode and standard `customer` accounts are never granted admin access.
 */
export function ProtectedAdminRoute() {
  const { isBackendAuthenticated, isSessionLoading, profile, logout } = useAccount()
  const location = useLocation()
  const navigate = useNavigate()

  if (isSessionLoading) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-ivory px-6 text-center">
        <div className="size-10 animate-spin rounded-full border-2 border-teal border-t-transparent" />
        <p className="mt-4 text-sm font-medium text-charcoal-muted">
          Verifying administrator session with Sakharkar Vision Care...
        </p>
      </div>
    )
  }

  if (!isBackendAuthenticated) {
    return (
      <Navigate
        to="/admin/login"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    )
  }

  if (profile.role !== 'admin') {
    const handleSwitchAccount = async () => {
      await logout()
      navigate('/admin/login', { replace: true })
    }

    return (
      <div className="flex min-h-dvh items-center justify-center bg-ivory px-4 py-12">
        <Card variant="elevated" padding="lg" className="w-full max-w-lg space-y-5 text-center">
          <div className="mx-auto flex size-14 items-center justify-center rounded-full border border-danger/35 bg-[var(--svc-danger-soft)] text-danger">
            <ShieldAlert className="size-7" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <Badge variant="danger">403 · Access Restricted</Badge>
            <h1 className="font-display text-3xl font-semibold text-navy">
              Administrator Privileges Required
            </h1>
            <p className="text-sm leading-relaxed text-charcoal-muted">
              You are currently signed in as <span className="font-semibold text-navy">{profile.email}</span>{' '}
              with the <span className="font-semibold uppercase">{profile.role ?? 'customer'}</span>{' '}
              role. Customer accounts cannot access Sakharkar Vision Care administration tools.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              to="/account"
              className="inline-flex min-h-11 items-center rounded-[var(--svc-radius-md)] bg-teal px-5 text-sm font-semibold text-ivory hover:bg-teal-hover"
            >
              Go to Customer Account
            </Link>
            <Button variant="outline" size="md" onClick={() => void handleSwitchAccount()}>
              Sign Out & Switch Account
            </Button>
          </div>
        </Card>
      </div>
    )
  }

  return <Outlet />
}
