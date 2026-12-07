import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import apiClient from '@/infra/axios/axios'
import { Tile, SubmitButton, InputField } from '@/infra/ui'

interface Audience {
  id: string
  name: string
  memberCount: number
  businessIds: string[]
  createdAt: string
  updatedAt: string
}

interface Campaign {
  id: string
  name: string
  audienceIds: string[]
  audiences: Array<{ id: string; name: string }>
  createdAt: string
  updatedAt: string
}

interface Business {
  id: string
  name: string
  email: string | null
  phone: string | null
  category: string
  qualification: string
  archived: boolean
}

interface EligibilityPreview {
  campaignId: string
  campaignName: string
  totalAudienceMembers: number
  eligibleCount: number
  excludedCounts: {
    archived: number
    unqualified: number
    dnc: number
    missing_email: number
    invalid_email: number
    suppressed: number
    duplicate_email: number
  }
  recipients: Array<{
    businessId: string
    businessName: string
    email: string
  }>
}

export function CampaignsPage() {
  const queryClient = useQueryClient()

  // Audience State
  const [isCreatingAudience, setIsCreatingAudience] = useState(false)
  const [audienceName, setAudienceName] = useState('')
  const [selectedBusinessIds, setSelectedBusinessIds] = useState<string[]>([])
  const [editingAudience, setEditingAudience] = useState<Audience | null>(null)
  const [audienceError, setAudienceError] = useState<string | null>(null)
  const [businessSearch, setBusinessSearch] = useState('')

  // Campaign State
  const [isCreatingCampaign, setIsCreatingCampaign] = useState(false)
  const [campaignName, setCampaignName] = useState('')
  const [selectedAudienceIds, setSelectedAudienceIds] = useState<string[]>([])
  const [campaignError, setCampaignError] = useState<string | null>(null)

  // Preview & Export State
  const [selectedCampaignId, setSelectedCampaignId] = useState<string | null>(null)
  const [exportNotice, setExportNotice] = useState<string | null>(null)

  // Queries
  const { data: audienceData, isLoading: isLoadingAudiences } = useQuery<{ audiences: Audience[] }>({
    queryKey: ['audiences'],
    queryFn: async () => {
      const res = await apiClient.get<{ audiences: Audience[] }>('/audiences')
      return res.data
    },
  })

  const { data: campaignData, isLoading: isLoadingCampaigns } = useQuery<{ campaigns: Campaign[] }>({
    queryKey: ['campaigns'],
    queryFn: async () => {
      const res = await apiClient.get<{ campaigns: Campaign[] }>('/campaigns')
      return res.data
    },
  })

  const { data: availableBusinesses } = useQuery<{ items: Business[] }>({
    queryKey: ['businessesForAudience', businessSearch],
    queryFn: async () => {
      const res = await apiClient.get<{ items: Business[] }>('/businesses', {
        params: { search: businessSearch, archived: 'all', pageSize: 50 },
      })
      return res.data
    },
  })

  const {
    data: previewData,
    isLoading: isLoadingPreview,
    refetch: refetchPreview,
  } = useQuery<EligibilityPreview>({
    queryKey: ['campaignPreview', selectedCampaignId],
    queryFn: async () => {
      if (!selectedCampaignId) throw new Error('No campaign selected')
      const res = await apiClient.get<EligibilityPreview>(`/campaigns/${selectedCampaignId}/preview`)
      return res.data
    },
    enabled: Boolean(selectedCampaignId),
  })

  // Create Audience Mutation
  const createAudienceMutation = useMutation({
    mutationFn: async ({ name, businessIds }: { name: string; businessIds: string[] }) => {
      const res = await apiClient.post('/audiences', { name, businessIds })
      return res.data
    },
    onSuccess: () => {
      setIsCreatingAudience(false)
      setAudienceName('')
      setSelectedBusinessIds([])
      setAudienceError(null)
      queryClient.invalidateQueries({ queryKey: ['audiences'] })
    },
    onError: (err: any) => {
      setAudienceError(err.response?.data?.error?.message || err.message || 'Failed to create audience')
    },
  })

  // Update Audience Mutation
  const updateAudienceMutation = useMutation({
    mutationFn: async ({ id, name, businessIds }: { id: string; name: string; businessIds: string[] }) => {
      const res = await apiClient.patch(`/audiences/${id}`, { name, businessIds })
      return res.data
    },
    onSuccess: () => {
      setEditingAudience(null)
      setAudienceName('')
      setSelectedBusinessIds([])
      setAudienceError(null)
      queryClient.invalidateQueries({ queryKey: ['audiences'] })
    },
    onError: (err: any) => {
      setAudienceError(err.response?.data?.error?.message || err.message || 'Failed to update audience')
    },
  })

  // Create Campaign Mutation
  const createCampaignMutation = useMutation({
    mutationFn: async ({ name, audienceIds }: { name: string; audienceIds: string[] }) => {
      const res = await apiClient.post('/campaigns', { name, audienceIds })
      return res.data
    },
    onSuccess: (data: any) => {
      setIsCreatingCampaign(false)
      setCampaignName('')
      setSelectedAudienceIds([])
      setCampaignError(null)
      queryClient.invalidateQueries({ queryKey: ['campaigns'] })
      if (data?.campaign?.id) {
        setSelectedCampaignId(data.campaign.id)
      }
    },
    onError: (err: any) => {
      setCampaignError(err.response?.data?.error?.message || err.message || 'Failed to create campaign')
    },
  })

  const openEditAudience = (aud: Audience) => {
    setEditingAudience(aud)
    setAudienceName(aud.name)
    setSelectedBusinessIds([...aud.businessIds])
    setAudienceError(null)
  }

  const toggleBusinessSelection = (id: string) => {
    setSelectedBusinessIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
  }

  const toggleAudienceSelection = (id: string) => {
    setSelectedAudienceIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
  }

  const handleDownloadCsv = () => {
    if (!selectedCampaignId) return
    window.location.href = `/api/campaigns/${selectedCampaignId}/export.csv`
    setExportNotice('CSV download initiated.')
  }

  return (
    <div className="space-y-8">
      {/* 1. Header */}
      <Tile
        eyebrow="Stage 0 Workflows (POC-W03, POC-W04, POC-W05)"
        title="Campaigns & Audience Management"
        description="Construct static prospect audiences, configure multi-audience campaigns, verify live eligibility criteria, and safely export recipients as CSV."
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 2. Static Audiences Tile */}
        <Tile
          eyebrow="Workflow POC-W03"
          title="Static Audiences"
          description="Create named lists of selected business IDs. Zero-member audiences allowed; duplicate IDs normalized."
        >
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-sm font-medium text-text-primary">
                Total Audiences: {audienceData?.audiences.length ?? 0}
              </span>
              <SubmitButton
                variant="secondary"
                onClick={() => {
                  setIsCreatingAudience(true)
                  setAudienceName('')
                  setSelectedBusinessIds([])
                  setAudienceError(null)
                }}
              >
                + Create Audience
              </SubmitButton>
            </div>

            {isLoadingAudiences ? (
              <div className="py-4 text-center text-xs text-text-secondary">Loading audiences...</div>
            ) : audienceData && audienceData.audiences.length > 0 ? (
              <div className="divide-y divide-border rounded-xl border border-border">
                {audienceData.audiences.map((aud) => (
                  <div key={aud.id} className="flex items-center justify-between p-3 text-sm">
                    <div>
                      <div className="font-semibold text-text-primary">{aud.name}</div>
                      <div className="text-xs text-text-secondary">
                        {aud.memberCount} member{aud.memberCount === 1 ? '' : 's'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => openEditAudience(aud)}
                      className="rounded border border-border px-2.5 py-1 text-xs font-medium hover:bg-surface-muted transition"
                    >
                      Edit
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-text-secondary py-2">No static audiences created yet.</p>
            )}
          </div>
        </Tile>

        {/* 3. Campaigns List Tile */}
        <Tile
          eyebrow="Workflow POC-W04"
          title="Campaigns"
          description="Campaigns reference at least one existing audience. Overlapping members across audiences are deduplicated."
        >
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-sm font-medium text-text-primary">
                Total Campaigns: {campaignData?.campaigns.length ?? 0}
              </span>
              <SubmitButton
                variant="secondary"
                onClick={() => {
                  setIsCreatingCampaign(true)
                  setCampaignName('')
                  setSelectedAudienceIds([])
                  setCampaignError(null)
                }}
              >
                + Create Campaign
              </SubmitButton>
            </div>

            {isLoadingCampaigns ? (
              <div className="py-4 text-center text-xs text-text-secondary">Loading campaigns...</div>
            ) : campaignData && campaignData.campaigns.length > 0 ? (
              <div className="divide-y divide-border rounded-xl border border-border">
                {campaignData.campaigns.map((camp) => (
                  <div
                    key={camp.id}
                    onClick={() => {
                      setSelectedCampaignId(camp.id)
                      setExportNotice(null)
                    }}
                    className={`flex items-center justify-between p-3 text-sm cursor-pointer transition ${
                      selectedCampaignId === camp.id
                        ? 'bg-surface-muted border-l-4 border-l-text-primary'
                        : 'hover:bg-surface-muted/50'
                    }`}
                  >
                    <div>
                      <div className="font-semibold text-text-primary">{camp.name}</div>
                      <div className="text-xs text-text-secondary">
                        {camp.audiences?.map((a) => a.name).join(', ') || 'No audiences'}
                      </div>
                    </div>
                    <span className="text-xs text-emerald-600 font-medium">
                      {selectedCampaignId === camp.id ? 'Viewing' : 'Select'}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-text-secondary py-2">No campaigns created yet.</p>
            )}
          </div>
        </Tile>
      </div>

      {/* 4. Campaign Eligibility Preview & CSV Export Tile (POC-W05) */}
      {selectedCampaignId ? (
        <Tile
          eyebrow="Workflow POC-W05"
          title={`Live Eligibility Preview: ${previewData?.campaignName || 'Campaign'}`}
          description="Preview evaluates live qualification, archives, business DNC, email validity, global suppressions, and normalized duplicate emails."
        >
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div>
                  <span className="block text-xs uppercase tracking-wider text-text-secondary">
                    Total In Audiences
                  </span>
                  <span className="text-2xl font-bold text-text-primary">
                    {isLoadingPreview ? '...' : previewData?.totalAudienceMembers ?? 0}
                  </span>
                </div>
                <div className="border-l border-border pl-4">
                  <span className="block text-xs uppercase tracking-wider text-emerald-600">
                    Eligible Recipients
                  </span>
                  <span className="text-2xl font-bold text-emerald-600">
                    {isLoadingPreview ? '...' : previewData?.eligibleCount ?? 0}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <SubmitButton
                  variant="secondary"
                  onClick={() => refetchPreview()}
                  loading={isLoadingPreview}
                >
                  Re-check Live Eligibility
                </SubmitButton>
                <SubmitButton
                  onClick={handleDownloadCsv}
                  disabled={!previewData || previewData.eligibleCount === 0}
                >
                  Download Recipients CSV
                </SubmitButton>
              </div>
            </div>

            {exportNotice ? (
              <div className="rounded border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
                {exportNotice}
              </div>
            ) : null}

            {/* Excluded counts breakdown */}
            {previewData ? (
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                  Exclusion Breakdown
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2 text-xs">
                  <div className="rounded-lg border border-border bg-surface p-2.5">
                    <span className="text-text-secondary block">Archived</span>
                    <span className="text-base font-bold text-text-primary">
                      {previewData.excludedCounts.archived}
                    </span>
                  </div>
                  <div className="rounded-lg border border-border bg-surface p-2.5">
                    <span className="text-text-secondary block">Unqualified</span>
                    <span className="text-base font-bold text-text-primary">
                      {previewData.excludedCounts.unqualified}
                    </span>
                  </div>
                  <div className="rounded-lg border border-border bg-surface p-2.5">
                    <span className="text-text-secondary block">DNC</span>
                    <span className="text-base font-bold text-text-primary">
                      {previewData.excludedCounts.dnc}
                    </span>
                  </div>
                  <div className="rounded-lg border border-border bg-surface p-2.5">
                    <span className="text-text-secondary block">Missing Email</span>
                    <span className="text-base font-bold text-text-primary">
                      {previewData.excludedCounts.missing_email}
                    </span>
                  </div>
                  <div className="rounded-lg border border-border bg-surface p-2.5">
                    <span className="text-text-secondary block">Invalid Email</span>
                    <span className="text-base font-bold text-text-primary">
                      {previewData.excludedCounts.invalid_email}
                    </span>
                  </div>
                  <div className="rounded-lg border border-border bg-surface p-2.5">
                    <span className="text-text-secondary block">Suppressed</span>
                    <span className="text-base font-bold text-text-primary">
                      {previewData.excludedCounts.suppressed}
                    </span>
                  </div>
                  <div className="rounded-lg border border-border bg-surface p-2.5">
                    <span className="text-text-secondary block">Duplicate Email</span>
                    <span className="text-base font-bold text-text-primary">
                      {previewData.excludedCounts.duplicate_email}
                    </span>
                  </div>
                </div>
              </div>
            ) : null}

            {/* Recipients Table */}
            {previewData && previewData.recipients.length > 0 ? (
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                  Eligible Export List ({previewData.recipients.length})
                </h4>
                <div className="max-h-60 overflow-y-auto rounded-xl border border-border bg-surface text-xs">
                  <table className="w-full text-left">
                    <thead className="bg-surface-muted border-b border-border text-text-secondary sticky top-0">
                      <tr>
                        <th className="p-2.5">Business Name</th>
                        <th className="p-2.5">Recipient Email</th>
                        <th className="p-2.5">Business ID</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {previewData.recipients.map((r) => (
                        <tr key={r.businessId} className="hover:bg-surface-muted/50">
                          <td className="p-2.5 font-medium text-text-primary">{r.businessName}</td>
                          <td className="p-2.5 font-mono text-emerald-600">{r.email}</td>
                          <td className="p-2.5 text-text-secondary font-mono">{r.businessId}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : previewData ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
                No eligible recipients in this campaign. All members are either unqualified, archived, do-not-contact, missing emails, or globally suppressed. Export is disabled.
              </div>
            ) : null}
          </div>
        </Tile>
      ) : null}

      {/* 5. Create / Edit Audience Modal */}
      {isCreatingAudience || editingAudience ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-xl rounded-2xl border border-border bg-surface p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-lg font-semibold text-text-primary">
                {editingAudience ? `Edit Audience: ${editingAudience.name}` : 'Create Static Audience'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setIsCreatingAudience(false)
                  setEditingAudience(null)
                }}
                className="text-text-secondary hover:text-text-primary text-xl font-bold"
              >
                ✕
              </button>
            </div>

            {audienceError ? (
              <div className="rounded border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
                {audienceError}
              </div>
            ) : null}

            <InputField
              label="Audience Name"
              placeholder="e.g., Seattle Mobile Detailers"
              value={audienceName}
              onChange={(e) => setAudienceName(e.target.value)}
            />

            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="text-xs font-medium text-text-secondary">
                  Select Member Businesses ({selectedBusinessIds.length} selected)
                </label>
                <span className="text-[11px] text-text-secondary">
                  Zero members allowed (empty audience)
                </span>
              </div>

              <InputField
                placeholder="Filter businesses by name..."
                value={businessSearch}
                onChange={(e) => setBusinessSearch(e.target.value)}
              />

              <div className="max-h-52 overflow-y-auto rounded-xl border border-border bg-surface-muted/30 divide-y divide-border text-xs">
                {availableBusinesses?.items.map((b) => {
                  const isChecked = selectedBusinessIds.includes(b.id)
                  return (
                    <label
                      key={b.id}
                      className="flex items-center justify-between p-2.5 hover:bg-surface-muted cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleBusinessSelection(b.id)}
                          className="rounded border-border text-text-primary"
                        />
                        <div>
                          <span className="font-medium text-text-primary">{b.name}</span>
                          <span className="ml-2 text-text-secondary font-mono">{b.category}</span>
                          {b.archived ? (
                            <span className="ml-2 text-neutral-500 font-semibold">[Archived]</span>
                          ) : null}
                        </div>
                      </div>
                      <span className="text-text-secondary text-[11px]">{b.email || 'No email'}</span>
                    </label>
                  )
                })}
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-border pt-3">
              <SubmitButton
                variant="secondary"
                onClick={() => {
                  setIsCreatingAudience(false)
                  setEditingAudience(null)
                }}
              >
                Cancel
              </SubmitButton>
              <SubmitButton
                onClick={() => {
                  if (editingAudience) {
                    updateAudienceMutation.mutate({
                      id: editingAudience.id,
                      name: audienceName,
                      businessIds: selectedBusinessIds,
                    })
                  } else {
                    createAudienceMutation.mutate({
                      name: audienceName,
                      businessIds: selectedBusinessIds,
                    })
                  }
                }}
                loading={createAudienceMutation.isPending || updateAudienceMutation.isPending}
                disabled={!audienceName.trim()}
              >
                {editingAudience ? 'Save Membership' : 'Create Audience'}
              </SubmitButton>
            </div>
          </div>
        </div>
      ) : null}

      {/* 6. Create Campaign Modal */}
      {isCreatingCampaign ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-border bg-surface p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-lg font-semibold text-text-primary">Create New Campaign</h3>
              <button
                type="button"
                onClick={() => setIsCreatingCampaign(false)}
                className="text-text-secondary hover:text-text-primary text-xl font-bold"
              >
                ✕
              </button>
            </div>

            {campaignError ? (
              <div className="rounded border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
                {campaignError}
              </div>
            ) : null}

            <InputField
              label="Campaign Name"
              placeholder="e.g., Summer Detailing Outreach 2026"
              value={campaignName}
              onChange={(e) => setCampaignName(e.target.value)}
            />

            <div className="space-y-2">
              <label className="text-xs font-medium text-text-secondary block">
                Select Audiences (At least 1 required)
              </label>

              {audienceData && audienceData.audiences.length > 0 ? (
                <div className="max-h-48 overflow-y-auto rounded-xl border border-border divide-y divide-border text-xs">
                  {audienceData.audiences.map((aud) => {
                    const isChecked = selectedAudienceIds.includes(aud.id)
                    return (
                      <label
                        key={aud.id}
                        className="flex items-center justify-between p-2.5 hover:bg-surface-muted cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleAudienceSelection(aud.id)}
                            className="rounded border-border text-text-primary"
                          />
                          <span className="font-medium text-text-primary">{aud.name}</span>
                        </div>
                        <span className="text-text-secondary">{aud.memberCount} members</span>
                      </label>
                    )
                  })}
                </div>
              ) : (
                <p className="text-xs text-text-secondary">Please create an audience first.</p>
              )}
            </div>

            <div className="flex justify-end gap-3 border-t border-border pt-3">
              <SubmitButton
                variant="secondary"
                onClick={() => setIsCreatingCampaign(false)}
              >
                Cancel
              </SubmitButton>
              <SubmitButton
                onClick={() => {
                  createCampaignMutation.mutate({
                    name: campaignName,
                    audienceIds: selectedAudienceIds,
                  })
                }}
                loading={createCampaignMutation.isPending}
                disabled={!campaignName.trim() || selectedAudienceIds.length === 0}
              >
                Create Campaign
              </SubmitButton>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
