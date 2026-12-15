import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { Container, Footer, Navbar, Section, AppShell } from '../layout'
import { useAccount } from '../../context'

/**
 * Protects Customer Account routes by awaiting active session check when backend is configured
 * and redirecting unauthenticated visitors to Login.
 */
export function ProtectedAccountRoute() {
  const { isDemoAuthenticated, isSessionLoading } = useAccount()
  const location = useLocation()

  if (isSessionLoading) {
    return (
      <AppShell header={<Navbar />} footer={<Footer />}>
        <Section surface="ivory" spacing="lg">
          <Container size="narrow" className="py-16 text-center">
            <div className="mx-auto size-10 animate-spin rounded-full border-2 border-teal border-t-transparent" />
            <p className="mt-4 text-sm font-medium text-charcoal-muted">
              Verifying your Sakharkar Vision Care session...
            </p>
          </Container>
        </Section>
      </AppShell>
    )
  }

  if (!isDemoAuthenticated) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    )
  }

  return <Outlet />
}
