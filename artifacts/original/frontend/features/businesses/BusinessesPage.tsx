import { useState } from 'react'
import type { ChangeEvent } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import apiClient from '@/infra/axios/axios'
import { Tile, SubmitButton, InputField } from '@/infra/ui'

interface Business {
  id: string
  name: string
  phone: string | null
  website: string | null
  email: string | null
  category: string
  city: string | null
  state: string | null
  qualification: 'eligible' | 'ineligible' | 'unresolved'
  archived: boolean
  dnc: boolean
  createdAt: string
  updatedAt: string
}

interface BusinessListResponse {
  items: Business[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

interface ImportRowResult {
  rowNumber: number
  status: 'created' | 'duplicate' | 'held' | 'rejected'
  reason: string | null
  businessId: string | null
}

interface ImportBatchResult {
  batch: {
    id: string
    filename: string
    rowCount: number
    createdCount: number
    duplicateCount: number
    heldCount: number
    rejectedCount: number
  }
  rows: ImportRowResult[]
}

interface SuppressionItem {
  id: string
  email: string
  reason: string | null
  createdAt: string
}

export function BusinessesPage() {
  const queryClient = useQueryClient()

  // Directory filter states
  const [search, setSearch] = useState('')
  const [qualification, setQualification] = useState<string>('all')
  const [archived, setArchived] = useState<string>('false')
  const [page, setPage] = useState(1)

  // CSV Import state
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [importResult, setImportResult] = useState<ImportBatchResult | null>(null)
  const [importError, setImportError] = useState<string | null>(null)

  // Edit Modal state
  const [editingBusiness, setEditingBusiness] = useState<Business | null>(null)
  const [editForm, setEditForm] = useState<Partial<Business>>({})
  const [editError, setEditError] = useState<string | null>(null)

  // Suppression state
  const [newSuppressionEmail, setNewSuppressionEmail] = useState('')
  const [suppressionNotice, setSuppressionNotice] = useState<string | null>(null)

  // Query Businesses
  const { data: businessData, isLoading: isLoadingBusinesses, refetch: refetchBusinesses } = useQuery<BusinessListResponse>({
    queryKey: ['businesses', search, qualification, archived, page],
    queryFn: async () => {
      const res = await apiClient.get<BusinessListResponse>('/businesses', {
        params: { search, qualification, archived, page, pageSize: 15 },
      })
      return res.data
    },
  })

  // Query Suppressions
  const { data: suppressionData } = useQuery<{ suppressions: SuppressionItem[] }>({
    queryKey: ['suppressions'],
    queryFn: async () => {
      const res = await apiClient.get<{ suppressions: SuppressionItem[] }>('/suppressions')
      return res.data
    },
  })

  // CSV Upload Mutation
  const importMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData()
      formData.append('file', file)
      const res = await apiClient.post<ImportBatchResult>('/imports', formData, {
        headers: {
          'Content-Type': undefined, // Allow browser to set boundary
        },
      })
      return res.data
    },
    onSuccess: (data) => {
      setImportResult(data)
      setImportError(null)
      setSelectedFile(null)
      queryClient.invalidateQueries({ queryKey: ['businesses'] })
    },
    onError: (err: any) => {
      const msg = err.response?.data?.error?.message || err.message || 'Import failed'
      setImportError(msg)
      setImportResult(null)
    },
  })

  // Update Business Mutation
  const updateBusinessMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: Partial<Business> }) => {
      const res = await apiClient.patch<{ business: Business }>(`/businesses/${id}`, updates)
      return res.data
    },
    onSuccess: () => {
      setEditingBusiness(null)
      setEditError(null)
      queryClient.invalidateQueries({ queryKey: ['businesses'] })
    },
    onError: (err: any) => {
      const msg = err.response?.data?.error?.message || err.message || 'Failed to update business'
      setEditError(msg)
    },
  })

  // Add Suppression Mutation
  const addSuppressionMutation = useMutation({
    mutationFn: async (email: string) => {
      const res = await apiClient.post('/suppressions', { email })
      return res.data
    },
    onSuccess: () => {
      setNewSuppressionEmail('')
      setSuppressionNotice('Email added to global suppression list.')
      queryClient.invalidateQueries({ queryKey: ['suppressions'] })
    },
  })

  // Remove Suppression Mutation
  const removeSuppressionMutation = useMutation({
    mutationFn: async (email: string) => {
      const res = await apiClient.delete('/suppressions', { data: { email } })
      return res.data
    },
    onSuccess: (data: any) => {
      setSuppressionNotice(data.notice || 'Email unsuppressed.')
      queryClient.invalidateQueries({ queryKey: ['suppressions'] })
    },
  })

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setSelectedFile(e.target.files[0])
      setImportError(null)
    }
  }

  const handleUpload = () => {
    if (selectedFile) {
      importMutation.mutate(selectedFile)
    }
  }

  const openEditModal = (b: Business) => {
    setEditingBusiness(b)
    setEditForm({
      name: b.name,
      phone: b.phone ?? '',
      website: b.website ?? '',
      email: b.email ?? '',
      category: b.category,
      city: b.city ?? '',
      state: b.state ?? '',
      qualification: b.qualification,
      archived: b.archived,
      dnc: b.dnc,
    })
    setEditError(null)
  }

  const saveEdit = () => {
    if (!editingBusiness) return
    updateBusinessMutation.mutate({
      id: editingBusiness.id,
      updates: editForm,
    })
  }

  const suppressedSet = new Set(
    suppressionData?.suppressions.map((s) => s.email.toLowerCase()) ?? [],
  )

  return (
    <div className="space-y-8">
      {/* 1. Header */}
      <Tile
        eyebrow="Stage 0 Workflows (POC-W01 & POC-W02)"
        title="Prospect & Business Directory"
        description="Upload CSV prospect batches, manage canonical business records, qualifications, overrides, and global email suppressions."
      />

      {/* 2. CSV Upload & Ingestion Section */}
      <Tile
        eyebrow="Workflow POC-W01"
        title="Prospect CSV Ingestion"
        description="Upload a CSV with exact headers: name, phone, website, email, category, city, state. Max 2 MB, 5,000 rows. Re-imports do not overwrite manual edits."
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-4">
            <input
              type="file"
              accept=".csv"
              onChange={handleFileChange}
              className="text-sm text-text-secondary file:mr-4 file:rounded-lg file:border-0 file:bg-surface-muted file:px-4 file:py-2 file:text-sm file:font-semibold file:text-text-primary hover:file:opacity-90"
            />
            <SubmitButton
              onClick={handleUpload}
              loading={importMutation.isPending}
              disabled={!selectedFile}
            >
              Upload & Import CSV
            </SubmitButton>
          </div>

          {importError ? (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
              {importError}
            </div>
          ) : null}

          {importResult ? (
            <div className="mt-4 rounded-xl border border-border bg-surface-muted p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
                <span className="font-semibold text-text-primary">
                  Batch: {importResult.batch.filename}
                </span>
                <div className="flex flex-wrap gap-2 text-xs">
                  <span className="rounded bg-surface px-2 py-1 font-medium text-text-primary border border-border">
                    Total: {importResult.batch.rowCount}
                  </span>
                  <span className="rounded bg-emerald-100 px-2 py-1 font-medium text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                    Created: {importResult.batch.createdCount}
                  </span>
                  <span className="rounded bg-blue-100 px-2 py-1 font-medium text-blue-800 dark:bg-blue-950/60 dark:text-blue-300">
                    Duplicate: {importResult.batch.duplicateCount}
                  </span>
                  <span className="rounded bg-amber-100 px-2 py-1 font-medium text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                    Held: {importResult.batch.heldCount}
                  </span>
                  <span className="rounded bg-red-100 px-2 py-1 font-medium text-red-800 dark:bg-red-950/60 dark:text-red-300">
                    Rejected: {importResult.batch.rejectedCount}
                  </span>
                </div>
              </div>

              {/* Per-row results table */}
              <div className="max-h-60 overflow-y-auto rounded border border-border bg-surface text-xs">
                <table className="w-full text-left">
                  <thead className="bg-surface-muted border-b border-border text-text-secondary sticky top-0">
                    <tr>
                      <th className="p-2">Row #</th>
                      <th className="p-2">Status</th>
                      <th className="p-2">Reason / Business ID</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {importResult.rows.map((r) => (
                      <tr key={r.rowNumber} className="hover:bg-surface-muted/50">
                        <td className="p-2 font-mono">{r.rowNumber}</td>
                        <td className="p-2">
                          <span
                            className={`inline-block rounded px-2 py-0.5 font-medium ${
                              r.status === 'created'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : r.status === 'duplicate'
                                  ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                                  : r.status === 'held'
                                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                    : 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300'
                            }`}
                          >
                            {r.status}
                          </span>
                        </td>
                        <td className="p-2 text-text-secondary">
                          {r.reason ? `Reason: ${r.reason}` : r.businessId ? `ID: ${r.businessId}` : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
        </div>
      </Tile>

      {/* 3. Global Email Suppressions */}
      <Tile
        eyebrow="Suppression Controls"
        title="Global Email Suppressions"
        description="Emails on this list are permanently excluded from all campaign exports. (Unsuppress is an explicit local demo action only; do not misrepresent as verified opt-in)."
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex-1 min-w-[260px]">
              <InputField
                placeholder="Enter email to globally suppress..."
                value={newSuppressionEmail}
                onChange={(e) => setNewSuppressionEmail(e.target.value)}
              />
            </div>
            <SubmitButton
              onClick={() => {
                if (newSuppressionEmail.trim()) {
                  addSuppressionMutation.mutate(newSuppressionEmail.trim())
                }
              }}
              loading={addSuppressionMutation.isPending}
              disabled={!newSuppressionEmail.trim()}
            >
              Suppress Email
            </SubmitButton>
          </div>

          {suppressionNotice ? (
            <div className="rounded border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
              {suppressionNotice}
            </div>
          ) : null}

          {suppressionData && suppressionData.suppressions.length > 0 ? (
            <div className="flex flex-wrap gap-2 pt-2">
              {suppressionData.suppressions.map((s) => (
                <span
                  key={s.id}
                  className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-3 py-1 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                >
                  <span className="font-mono">{s.email}</span>
                  <button
                    type="button"
                    onClick={() => removeSuppressionMutation.mutate(s.email)}
                    title="Remove from suppression (demo only)"
                    className="ml-1 text-red-600 hover:text-red-900 font-bold"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-text-secondary">No emails currently suppressed.</p>
          )}
        </div>
      </Tile>

      {/* 4. Directory Table & Filters */}
      <Tile
        eyebrow="Workflow POC-W02"
        title="Businesses Directory"
        description="Search, view, inspect, edit, and toggle qualification, do-not-contact, and archive status."
      >
        <div className="space-y-4">
          {/* Filter Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
            <InputField
              placeholder="Search name, phone, email..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
            />

            <div>
              <label className="block text-xs font-medium text-text-secondary mb-1">
                Qualification
              </label>
              <select
                value={qualification}
                onChange={(e) => {
                  setQualification(e.target.value)
                  setPage(1)
                }}
                className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text-primary focus:border-border-focus focus:outline-none"
              >
                <option value="all">All Qualifications</option>
                <option value="eligible">Eligible</option>
                <option value="ineligible">Ineligible</option>
                <option value="unresolved">Unresolved</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-text-secondary mb-1">
                Archived Status
              </label>
              <select
                value={archived}
                onChange={(e) => {
                  setArchived(e.target.value)
                  setPage(1)
                }}
                className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text-primary focus:border-border-focus focus:outline-none"
              >
                <option value="false">Active Only</option>
                <option value="true">Archived Only</option>
                <option value="all">All Records</option>
              </select>
            </div>

            <div className="flex items-end">
              <SubmitButton
                variant="secondary"
                onClick={() => refetchBusinesses()}
                className="w-full"
              >
                Refresh
              </SubmitButton>
            </div>
          </div>

          {/* Table */}
          {isLoadingBusinesses ? (
            <div className="py-8 text-center text-sm text-text-secondary">Loading businesses...</div>
          ) : businessData && businessData.items.length > 0 ? (
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-surface-muted text-xs font-medium text-text-secondary uppercase">
                  <tr>
                    <th className="p-3">Name</th>
                    <th className="p-3">Contact</th>
                    <th className="p-3">Category</th>
                    <th className="p-3">Qualification</th>
                    <th className="p-3">Status</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {businessData.items.map((b) => {
                    const isSuppressed = b.email ? suppressedSet.has(b.email.toLowerCase()) : false
                    return (
                      <tr key={b.id} className="hover:bg-surface-muted/40 transition">
                        <td className="p-3">
                          <div className="font-medium text-text-primary">{b.name}</div>
                          <div className="text-xs text-text-secondary">
                            {[b.city, b.state].filter(Boolean).join(', ') || 'No location'}
                          </div>
                        </td>
                        <td className="p-3 text-xs space-y-0.5">
                          <div>{b.phone || <span className="text-text-secondary">No phone</span>}</div>
                          <div>
                            {b.email ? (
                              <span className={isSuppressed ? 'line-through text-red-600' : ''}>
                                {b.email}
                              </span>
                            ) : (
                              <span className="text-text-secondary">No email</span>
                            )}
                          </div>
                        </td>
                        <td className="p-3 text-xs">
                          <span className="font-mono">{b.category}</span>
                        </td>
                        <td className="p-3">
                          <span
                            className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${
                              b.qualification === 'eligible'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : b.qualification === 'ineligible'
                                  ? 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300'
                                  : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                            }`}
                          >
                            {b.qualification}
                          </span>
                        </td>
                        <td className="p-3 text-xs space-x-1">
                          {b.archived ? (
                            <span className="rounded bg-neutral-200 px-1.5 py-0.5 text-neutral-800 dark:bg-neutral-800 dark:text-neutral-300">
                              Archived
                            </span>
                          ) : null}
                          {b.dnc ? (
                            <span className="rounded bg-red-100 px-1.5 py-0.5 text-red-800 dark:bg-red-950/60 dark:text-red-300">
                              DNC
                            </span>
                          ) : null}
                          {isSuppressed ? (
                            <span className="rounded bg-purple-100 px-1.5 py-0.5 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300">
                              Suppressed
                            </span>
                          ) : null}
                        </td>
                        <td className="p-3 text-right space-x-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(b)}
                            className="rounded px-2.5 py-1 text-xs font-medium border border-border hover:bg-surface-muted transition"
                          >
                            Edit
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="py-8 text-center text-sm text-text-secondary">
              No businesses found matching query.
            </div>
          )}

          {/* Pagination */}
          {businessData && businessData.totalPages > 1 ? (
            <div className="flex items-center justify-between text-xs text-text-secondary pt-2">
              <span>
                Page {businessData.page} of {businessData.totalPages} ({businessData.total} total)
              </span>
              <div className="space-x-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded border border-border px-3 py-1 disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page >= businessData.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded border border-border px-3 py-1 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </Tile>

      {/* 5. Edit Modal Dialog */}
      {editingBusiness ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-border bg-surface p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-lg font-semibold text-text-primary">
                Edit Business: {editingBusiness.name}
              </h3>
              <button
                type="button"
                onClick={() => setEditingBusiness(null)}
                className="text-text-secondary hover:text-text-primary text-xl font-bold"
              >
                ✕
              </button>
            </div>

            {editError ? (
              <div className="rounded border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
                {editError}
              </div>
            ) : null}

            <div className="space-y-3 text-sm">
              <InputField
                label="Business Name"
                value={editForm.name ?? ''}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
              />

              <div className="grid grid-cols-2 gap-3">
                <InputField
                  label="Phone"
                  value={editForm.phone ?? ''}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                />
                <InputField
                  label="Email"
                  value={editForm.email ?? ''}
                  onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                />
              </div>

              <InputField
                label="Website"
                value={editForm.website ?? ''}
                onChange={(e) => setEditForm({ ...editForm, website: e.target.value })}
              />

              <div className="grid grid-cols-2 gap-3">
                <InputField
                  label="City"
                  value={editForm.city ?? ''}
                  onChange={(e) => setEditForm({ ...editForm, city: e.target.value })}
                />
                <InputField
                  label="State"
                  value={editForm.state ?? ''}
                  onChange={(e) => setEditForm({ ...editForm, state: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-text-secondary mb-1">
                    Category
                  </label>
                  <select
                    value={editForm.category ?? 'auto_detailing'}
                    onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                    className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text-primary"
                  >
                    <option value="auto_detailing">auto_detailing</option>
                    <option value="other">other</option>
                    <option value="unknown">unknown</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-text-secondary mb-1">
                    Qualification
                  </label>
                  <select
                    value={editForm.qualification ?? 'unresolved'}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        qualification: e.target.value as Business['qualification'],
                      })
                    }
                    className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text-primary"
                  >
                    <option value="eligible">eligible</option>
                    <option value="ineligible">ineligible</option>
                    <option value="unresolved">unresolved</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-6 pt-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editForm.dnc ?? false}
                    onChange={(e) => setEditForm({ ...editForm, dnc: e.target.checked })}
                    className="rounded border-border text-red-600 focus:ring-red-500"
                  />
                  <span className="text-xs font-medium text-text-primary">Do Not Contact (DNC)</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editForm.archived ?? false}
                    onChange={(e) => setEditForm({ ...editForm, archived: e.target.checked })}
                    className="rounded border-border text-neutral-600"
                  />
                  <span className="text-xs font-medium text-text-primary">Archived</span>
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-border pt-3">
              <SubmitButton
                variant="secondary"
                onClick={() => setEditingBusiness(null)}
              >
                Cancel
              </SubmitButton>
              <SubmitButton
                onClick={saveEdit}
                loading={updateBusinessMutation.isPending}
              >
                Save Changes
              </SubmitButton>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
