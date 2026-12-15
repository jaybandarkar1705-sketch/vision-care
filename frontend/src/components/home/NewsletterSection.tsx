import { useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowRight, CheckCircle2, Mail } from 'lucide-react'
import { Badge, Button, Card, Input } from '../common'
import { Container, Section } from '../layout'

/**
 * Contact and Newsletter invitation section with honest demo-mode feedback.
 */
export function NewsletterSection() {
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null)

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmed = email.trim()
    if (!trimmed) {
      setError('Please enter your email address.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError('Please enter a valid email address.')
      return
    }

    setError('')
    setSubmittedEmail(trimmed)
    setEmail('')
  }

  return (
    <Section id="contact" surface="ivory" spacing="lg">
      <Container>
        <Card
          variant="navy"
          padding="lg"
          className="relative overflow-hidden border border-gold/30 p-8 md:p-12"
        >
          <div
            className="pointer-events-none absolute -top-24 -right-24 size-72 rounded-full bg-teal/15 blur-3xl"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -bottom-24 -left-24 size-72 rounded-full bg-gold/10 blur-3xl"
            aria-hidden="true"
          />

          <div className="relative grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-6">
              <Badge variant="gold" dot>
                Private Preview &amp; Contact
              </Badge>
              <h2 className="font-display text-3xl font-semibold text-ivory md:text-4xl">
                Stay Informed on New Eyewear Editions
              </h2>
              <p className="max-w-xl text-sm leading-relaxed text-ivory/75 md:text-base">
                Receive curated collection notes and seasonal frame arrivals from Sakharkar
                Vision Care, or reach us at{' '}
                <span className="font-medium text-gold">
                  care@sakharkarvisioncare.example
                </span>{' '}
                (placeholder).
              </p>
            </div>

            <div className="lg:col-span-6">
              {submittedEmail ? (
                <div
                  role="status"
                  className="flex flex-col gap-3 rounded-[var(--svc-radius-md)] border border-teal/40 bg-navy-elevated p-5 text-ivory"
                >
                  <div className="flex items-center gap-2.5 text-gold">
                    <CheckCircle2 className="size-5 shrink-0" aria-hidden="true" />
                    <span className="font-semibold">Demo Subscription Recorded</span>
                  </div>
                  <p className="text-sm text-ivory/80">
                    Entered <span className="font-medium text-ivory">{submittedEmail}</span>.
                    Backend mailing list persistence will be connected in Stage 8.
                  </p>
                  <div>
                    <Button
                      variant="outline"
                      tone="dark"
                      size="sm"
                      onClick={() => setSubmittedEmail(null)}
                    >
                      Enter Another Address
                    </Button>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={handleSubmit}
                  noValidate
                  className="flex flex-col gap-3 sm:flex-row sm:items-start"
                >
                  <div className="flex-1">
                    <Input
                      aria-label="Email address for updates"
                      type="email"
                      tone="dark"
                      inputSize="lg"
                      placeholder="Enter your email address"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value)
                        if (error) setError('')
                      }}
                      error={error}
                      leftIcon={<Mail className="size-4" />}
                    />
                  </div>
                  <Button
                    type="submit"
                    variant="primary"
                    size="lg"
                    rightIcon={<ArrowRight className="size-4" />}
                    className="sm:shrink-0"
                  >
                    Join List
                  </Button>
                </form>
              )}
            </div>
          </div>
        </Card>
      </Container>
    </Section>
  )
}
