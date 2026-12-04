import { beforeEach, expect, it, vi } from 'vitest'
const mocks = vi.hoisted(() => ({ db: vi.fn(), admin: vi.fn(), permission: vi.fn() }))
vi.mock('@/lib/prisma', () => ({ getPrisma: mocks.db }))
vi.mock('./marketplace-authorization', () => ({ requireMarketplacePlatformAdmin: mocks.admin }))
vi.mock('@/lib/providers/provider-authorization', () => ({ requireProviderPlatformPermission: mocks.permission }))
import { foundationDraftSchema, foundationChecksum, reviewScopeFoundation, publishScopeFoundation, isFoundationWriteConflict } from './scope-foundation'
import { scopeReference } from './assignment-scope'
const id = '00000000-0000-4000-8000-000000000001'
const input = { requestId: id, decisionReference: 'V3.0-LAUNCH-01', decisionDate: '2026-12-04', acknowledged: true, reason: 'Synthetische besluitregistratie.' }
function version() { return { id, taxonomyId: id, version: 1, status: 'DRAFT', checksum: '', taxonomy: { kind: 'QUALIFICATION', code: 'QUALIFICATION' }, terms: [{ id, code: 'STANDARD_SERVICE_SCOPE', label: scopeReference, description: null, aliases: [], parentId: null, sortOrder: 0, isActive: true }] } }
const digest = (v: ReturnType<typeof version>) => foundationChecksum(v as unknown as Parameters<typeof foundationChecksum>[0])
let v: ReturnType<typeof version>
let reviewed: object | null
let tx: ReturnType<typeof transaction>
function transaction() { return { $queryRaw: vi.fn(), providerTaxonomyVersion: { findUniqueOrThrow: vi.fn(), findFirst: vi.fn(), update: vi.fn() }, marketplaceAuditEvent: { findUnique: vi.fn(), create: vi.fn() } } }
beforeEach(() => {
  vi.clearAllMocks(); reviewed = null
  mocks.admin.mockResolvedValue({}); mocks.permission.mockResolvedValue({})
  v = version(); v.checksum = digest(v); tx = transaction()
  tx.providerTaxonomyVersion.findUniqueOrThrow.mockResolvedValue(v)
  tx.marketplaceAuditEvent.findUnique.mockImplementation(async ({ where }: { where: { correlationKey: string } }) => where.correlationKey.startsWith('SCOPE_FOUNDATION_PREPARED:') ? { id: 'prepared', entityType: 'ScopeFoundationVersion', entityId: id, actorUserId: 'preparer', metadata: { checksum: v.checksum, decisionReference: 'V3.0-LAUNCH-01', decisionDate: '2026-12-04' } } : where.correlationKey.startsWith('SCOPE_FOUNDATION_REVIEWED:') ? reviewed : null)
  mocks.db.mockReturnValue({ $transaction: (fn: (value: typeof tx) => unknown) => fn(tx) })
})
it('accepts only explicit fixed policy acknowledgment', () => { expect(foundationDraftSchema.safeParse(input).success).toBe(true); expect(foundationDraftSchema.safeParse({ ...input, acknowledged: false }).success).toBe(false) })
it('recognizes only proven serialization conflicts, including raw SQL locks', () => {
  expect(isFoundationWriteConflict(Object.assign(new Error(), {code:'P2034'}))).toBe(true)
  expect(isFoundationWriteConflict(Object.assign(new Error(), {code:'P2010',meta:{code:'40001'}}))).toBe(true)
  expect(isFoundationWriteConflict(Object.assign(new Error(), {code:'P2010',meta:{driverAdapterError:{cause:{originalCode:'40001'}}}}))).toBe(true)
  expect(isFoundationWriteConflict(Object.assign(new Error(), {code:'P2010',meta:{code:'42501'}}))).toBe(false)
  expect(isFoundationWriteConflict(new Error('40001'))).toBe(false)
})
it.each(['', 'V3.0-LAUNCH-02', undefined])('rejects incorrect or absent decision %s', decisionReference => expect(foundationDraftSchema.safeParse({ ...input, decisionReference }).success).toBe(false))
it('rejects another decision date and arbitrary term fields', () => { expect(foundationDraftSchema.safeParse({ ...input, decisionDate: '2026-12-05' }).success).toBe(false); expect(foundationDraftSchema.safeParse({ ...input, code: 'OTHER' }).success).toBe(false) })
it('blocks non-admin before reading data', async () => { mocks.admin.mockRejectedValue(new Error('ACCESS_DENIED')); await expect(reviewScopeFoundation('x', id, v.checksum, true, input.reason)).rejects.toThrow('ACCESS_DENIED'); expect(tx.$queryRaw).not.toHaveBeenCalled() })
it('requires reviewer grant', async () => { mocks.permission.mockRejectedValue(new Error('ACCESS_DENIED')); await expect(reviewScopeFoundation('x', id, v.checksum, true, input.reason)).rejects.toThrow('ACCESS_DENIED') })
it('blocks self review', async () => { await expect(reviewScopeFoundation('preparer', id, v.checksum, true, input.reason)).rejects.toThrow('andere bevoegde') })
it('blocks changed checksum', async () => { await expect(reviewScopeFoundation('reviewer', id, '0'.repeat(64), true, input.reason)).rejects.toThrow('checksum') })
it('blocks changed contents even with recomputed checksum', async () => { v.terms[0].label = 'Changed'; v.checksum = digest(v); await expect(reviewScopeFoundation('reviewer', id, v.checksum, true, input.reason)).rejects.toThrow('wijkt af') })
it('records rejection without publication', async () => { await reviewScopeFoundation('reviewer', id, v.checksum, false, input.reason); expect(tx.marketplaceAuditEvent.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ metadata: expect.objectContaining({ approved: false }) }) })); expect(tx.providerTaxonomyVersion.update).not.toHaveBeenCalled() })
it('requires approval before publishing', async () => { await expect(publishScopeFoundation('publisher', id, v.checksum, input.reason)).rejects.toThrow('goedkeuring') })
function approve() { reviewed = { id: 'review', entityId: id, entityType: 'ScopeFoundationVersion', actorUserId: 'reviewer', metadata: { approved: true, checksum: v.checksum, preparationId: 'prepared' } } }
it('rejects preparer publication even when approved', async () => { approve(); await expect(publishScopeFoundation('preparer', id, v.checksum, input.reason)).rejects.toThrow('goedkeuring') })
it('rechecks reviewer rights at publication', async () => { approve(); mocks.permission.mockImplementation(async (_tx: unknown, user: string) => { if (user === 'reviewer') throw new Error('REVOKED') }); await expect(publishScopeFoundation('publisher', id, v.checksum, input.reason)).rejects.toThrow('REVOKED'); expect(tx.providerTaxonomyVersion.update).not.toHaveBeenCalled() })
it('never replaces another published qualification catalogue', async () => { approve(); tx.providerTaxonomyVersion.findFirst.mockResolvedValue({ id: 'other' }); await expect(publishScopeFoundation('publisher', id, v.checksum, input.reason)).rejects.toThrow('bestaat al'); expect(tx.providerTaxonomyVersion.update).not.toHaveBeenCalled() })
it('publishes the independently reviewed exact version', async () => { approve(); await publishScopeFoundation('publisher', id, v.checksum, input.reason); expect(tx.providerTaxonomyVersion.update).toHaveBeenCalledWith({ where: { id }, data: { status: 'PUBLISHED', publishedAt: expect.any(Date) } }); expect(tx.marketplaceAuditEvent.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ action: 'SCOPE_FOUNDATION_PUBLISHED', metadata: expect.objectContaining({ reviewId: 'review', preparationId: 'prepared' }) }) })) })
