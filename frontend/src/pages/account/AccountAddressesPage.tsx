import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import {
  AlertCircle,
  CheckCircle2,
  Home,
  Info,
  MapPin,
  Pencil,
  Plus,
  Star,
  Trash2,
} from 'lucide-react'
import { Badge, Button, Card, Input } from '../../components/common'
import { useAccount } from '../../context'
import { ApiClientError } from '../../services'
import { svcEase } from '../../styles/motion'
import type { SavedAddress } from '../../types/account'
import {
  type AddressFormErrors,
  type AddressInputValues,
  hasAddressErrors,
  validateAddressForm,
} from '../../utils/addressValidation'

const EMPTY_FORM: AddressInputValues = {
  label: '',
  recipientName: '',
  phone: '',
  houseFlat: '',
  streetArea: '',
  city: '',
  state: '',
  pincode: '',
  landmark: '',
}

function addressToForm(address: SavedAddress): AddressInputValues {
  return {
    label: address.label,
    recipientName: address.recipientName,
    phone: address.phone,
    houseFlat: address.houseFlat,
    streetArea: address.streetArea,
    city: address.city,
    state: address.state,
    pincode: address.pincode,
    landmark: address.landmark ?? '',
  }
}

/**
 * Customer Saved Addresses CRUD page with PIN code and phone validation.
 */
export function AccountAddressesPage() {
  const prefersReducedMotion = Boolean(useReducedMotion())
  const {
    addresses,
    isBackendAuthenticated,
    addAddress,
    updateAddress,
    deleteAddress,
    setDefaultAddress,
  } = useAccount()

  const [formOpen, setFormOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formValues, setFormValues] = useState<AddressInputValues>(EMPTY_FORM)
  const [setAsDefault, setSetAsDefault] = useState(false)
  const [errors, setErrors] = useState<AddressFormErrors>({})
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)

  useEffect(() => {
    document.title = 'My Addresses | Sakharkar Vision Care'
  }, [])

  const openAddForm = () => {
    setEditingId(null)
    setFormValues(EMPTY_FORM)
    setSetAsDefault(addresses.length === 0)
    setErrors({})
    setStatusMessage(null)
    setFormOpen(true)
  }

  const openEditForm = (address: SavedAddress) => {
    setEditingId(address.id)
    setFormValues(addressToForm(address))
    setSetAsDefault(address.isDefault)
    setErrors({})
    setStatusMessage(null)
    setFormOpen(true)
  }

  const closeForm = () => {
    setFormOpen(false)
    setEditingId(null)
    setErrors({})
  }

  const updateField = (field: keyof AddressInputValues, value: string) => {
    setFormValues((prev) => ({ ...prev, [field]: value }))
    if (field !== 'landmark' && errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }))
    }
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setErrorMessage(null)
    const nextErrors = validateAddressForm(formValues)

    if (hasAddressErrors(nextErrors)) {
      setErrors(nextErrors)
      return
    }

    setIsSaving(true)
    try {
      if (editingId) {
        await updateAddress(editingId, formValues, setAsDefault)
        setStatusMessage(
          isBackendAuthenticated ? 'Saved address updated.' : 'Saved demo address updated.',
        )
      } else {
        await addAddress(formValues, setAsDefault)
        setStatusMessage(
          isBackendAuthenticated
            ? 'New delivery address added to your account.'
            : 'New demo address added to your address book.',
        )
      }
      closeForm()
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrors((prev) => ({ ...prev, ...err.fieldErrors }))
        setErrorMessage(err.message)
      } else {
        setErrorMessage('Unable to save address right now.')
      }
    } finally {
      setIsSaving(false)
    }
  }

  const handleDelete = async (id: string) => {
    setErrorMessage(null)
    try {
      await deleteAddress(id)
      setConfirmDeleteId(null)
      setStatusMessage('Address removed from your address book.')
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : 'Unable to delete address right now.',
      )
    }
  }

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: svcEase }}
      className="space-y-6"
    >
      {/* Top Action Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ivory-border pb-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-navy sm:text-3xl">
            Saved Addresses ({addresses.length})
          </h2>
          <p className="mt-1 text-sm text-charcoal-muted">
            {isBackendAuthenticated
              ? 'Manage delivery addresses saved to your account.'
              : 'Demo delivery locations persisted locally in your browser.'}
          </p>
        </div>

        {!formOpen && (
          <Button
            variant="primary"
            size="sm"
            leftIcon={<Plus className="size-4" aria-hidden="true" />}
            onClick={openAddForm}
          >
            Add New Address
          </Button>
        )}
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-[var(--svc-radius-md)] border border-danger/35 bg-[var(--svc-danger-soft)] px-4 py-3 text-sm font-medium text-danger"
        >
          <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Feedback Notice */}
      {statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2 rounded-[var(--svc-radius-md)] border border-teal/35 bg-teal/10 px-4 py-3 text-sm font-medium text-navy"
        >
          <CheckCircle2 className="size-4 shrink-0 text-teal" aria-hidden="true" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Add / Edit Form */}
      {formOpen && (
        <Card variant="elevated" padding="lg" className="border-teal/35 space-y-5">
          <div className="flex items-center justify-between border-b border-ivory-border pb-3">
            <h3 className="font-display text-xl font-semibold text-navy">
              {editingId ? 'Edit Saved Address' : 'Add New Delivery Address'}
            </h3>
            <Badge variant={isBackendAuthenticated ? 'teal' : 'gold'}>
              {isBackendAuthenticated ? 'Account Address Book' : 'Demo Storage'}
            </Badge>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Input
                label="Address Label"
                tone="light"
                placeholder="Home, Office, Clinic..."
                value={formValues.label}
                onChange={(e) => updateField('label', e.target.value)}
                error={errors.label}
                required
              />
              <Input
                label="Recipient Full Name"
                tone="light"
                placeholder="Recipient full name"
                value={formValues.recipientName}
                onChange={(e) => updateField('recipientName', e.target.value)}
                error={errors.recipientName}
                required
              />
              <Input
                label="Phone Number"
                tone="light"
                type="tel"
                placeholder="+91 98200 11223"
                value={formValues.phone}
                onChange={(e) => updateField('phone', e.target.value)}
                error={errors.phone}
                required
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="House / Flat / Building No."
                tone="light"
                placeholder="Flat 402, Lotus Courtyard"
                value={formValues.houseFlat}
                onChange={(e) => updateField('houseFlat', e.target.value)}
                error={errors.houseFlat}
                required
              />
              <Input
                label="Street / Area / Locality"
                tone="light"
                placeholder="Bhandarkar Road, Deccan"
                value={formValues.streetArea}
                onChange={(e) => updateField('streetArea', e.target.value)}
                error={errors.streetArea}
                required
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Input
                label="City"
                tone="light"
                placeholder="Pune"
                value={formValues.city}
                onChange={(e) => updateField('city', e.target.value)}
                error={errors.city}
                required
              />
              <Input
                label="State"
                tone="light"
                placeholder="Maharashtra"
                value={formValues.state}
                onChange={(e) => updateField('state', e.target.value)}
                error={errors.state}
                required
              />
              <Input
                label="PIN Code"
                tone="light"
                inputMode="numeric"
                maxLength={6}
                placeholder="411004"
                value={formValues.pincode}
                onChange={(e) => updateField('pincode', e.target.value)}
                hint="6-digit Indian postal PIN code"
                error={errors.pincode}
                required
              />
            </div>

            <Input
              label="Landmark (Optional)"
              tone="light"
              placeholder="Near Kamala Nehru Park"
              value={formValues.landmark ?? ''}
              onChange={(e) => updateField('landmark', e.target.value)}
            />

            <label className="flex cursor-pointer items-center gap-2.5 pt-1 text-sm text-navy">
              <input
                type="checkbox"
                checked={setAsDefault}
                onChange={(e) => setSetAsDefault(e.target.checked)}
                className="size-4 accent-teal"
              />
              <span>Set as default delivery address</span>
            </label>

            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-ivory-border pt-4">
              <Button type="button" variant="outline" size="md" onClick={closeForm}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="md" isLoading={isSaving}>
                {isSaving ? 'Saving...' : editingId ? 'Save Changes' : 'Save Address'}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Address Cards Grid */}
      {addresses.length === 0 ? (
        <Card variant="elevated" padding="lg" className="py-12 text-center space-y-4">
          <div className="mx-auto flex size-14 items-center justify-center rounded-full border border-gold/40 bg-ivory text-teal">
            <MapPin className="size-6" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h3 className="font-display text-2xl font-semibold text-navy">
              No Saved Addresses Yet
            </h3>
            <p className="mx-auto max-w-md text-sm text-charcoal-muted">
              Add a delivery address to preview checkout prefill and saved shipping options.
            </p>
          </div>
          <Button variant="primary" size="md" onClick={openAddForm}>
            Add Your First Address
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {addresses.map((address) => {
            const isConfirmingDelete = confirmDeleteId === address.id
            return (
              <Card
                key={address.id}
                variant="elevated"
                padding="md"
                className="flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Home className="size-4 text-teal" aria-hidden="true" />
                      <h3 className="font-display text-lg font-semibold text-navy">
                        {address.label}
                      </h3>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {address.isDefault && (
                        <Badge variant="teal" dot>
                          Default
                        </Badge>
                      )}
                      {!isBackendAuthenticated && <Badge variant="outline">Demo</Badge>}
                    </div>
                  </div>

                  <div className="space-y-1 text-sm leading-relaxed text-charcoal">
                    <p className="font-semibold text-navy">{address.recipientName}</p>
                    <p>
                      {address.houseFlat}, {address.streetArea}
                    </p>
                    <p>
                      {address.city}, {address.state} - {address.pincode}
                    </p>
                    {address.landmark && (
                      <p className="text-xs text-charcoal-muted">Landmark: {address.landmark}</p>
                    )}
                    <p className="pt-1 text-xs font-medium text-charcoal-muted">
                      Phone: {address.phone}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ivory-border pt-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditForm(address)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-[var(--svc-radius-sm)] border border-ivory-border px-2.5 py-1.5 text-xs font-semibold text-navy transition-colors hover:border-teal hover:text-teal"
                    >
                      <Pencil className="size-3.5" aria-hidden="true" />
                      <span>Edit</span>
                    </button>

                    {!address.isDefault && (
                      <button
                        type="button"
                        onClick={() => {
                          void setDefaultAddress(address.id)
                            .then(() =>
                              setStatusMessage(
                                `"${address.label}" set as default delivery address.`,
                              ),
                            )
                            .catch((err) =>
                              setErrorMessage(
                                err instanceof ApiClientError
                                  ? err.message
                                  : 'Unable to update default address.',
                              ),
                            )
                        }}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-[var(--svc-radius-sm)] border border-ivory-border px-2.5 py-1.5 text-xs font-semibold text-teal transition-colors hover:border-teal hover:bg-teal/5"
                      >
                        <Star className="size-3.5" aria-hidden="true" />
                        <span>Set Default</span>
                      </button>
                    )}
                  </div>

                  {!isConfirmingDelete ? (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(address.id)}
                      aria-label={`Delete ${address.label}`}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-[var(--svc-radius-sm)] px-2 py-1.5 text-xs font-semibold text-charcoal-muted transition-colors hover:text-danger"
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                      <span>Delete</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleDelete(address.id)}
                        className="cursor-pointer rounded-[var(--svc-radius-sm)] bg-danger px-2.5 py-1 text-xs font-semibold text-ivory hover:opacity-90"
                      >
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="cursor-pointer rounded-[var(--svc-radius-sm)] border border-ivory-border px-2.5 py-1 text-xs font-semibold text-charcoal"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <div className="flex items-start gap-2 rounded-[var(--svc-radius-md)] border border-ivory-border bg-ivory-pure p-3.5 text-xs text-charcoal-muted">
        <Info className="mt-0.5 size-4 shrink-0 text-teal" aria-hidden="true" />
        <span>
          PIN codes are validated for 6-digit Indian postal format (non-zero leading digit). Live
          serviceability checks and address book storage will connect to MongoDB in Stage 8.
        </span>
      </div>
    </motion.div>
  )
}
