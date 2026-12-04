import { it, expect, vi } from 'vitest'
vi.mock('@/lib/providers/organization-admission', () => ({ assessOrganizationAdmission: async () => ({ reasons: [] }) }))
import { eligibleForScopedExpertise, type Scope } from './assignment-scope-service'
import type { Prisma } from '@/generated/prisma/client'
const at = new Date('2026-12-04T10:00:00Z')
const scope = { state: 'BINNEN_SCOPE', service: 'SAFETY_ADVICE', serviceTermId: 'safety', configId: 'config', approvedExpertiseCodes: ['HVK'], requiredExpertiseCodes: ['HVK'] } as Scope
const tx = { providerCapability: { findMany: async () => [{ version: 1, revisions: [{ version: 1, serviceTermId: 'other', specialismTerm: { code: 'HVK', isActive: true, version: { status: 'PUBLISHED' } }, validFrom: null, validUntil: null }], qualificationDecisions: [] }] } } as unknown as Prisma.TransactionClient
it('accepts an explicitly scope-covered specialist registered under another service', async () => expect(await eligibleForScopedExpertise(tx, 'p', scope, 'HVK', at)).toBe(true))
it('rejects a specialist without explicit scope coverage', async () => expect(await eligibleForScopedExpertise(tx, 'p', { ...scope, approvedExpertiseCodes: [] }, 'HVK', at)).toBe(false))
it('rejects a rejected scope', async () => expect(await eligibleForScopedExpertise(tx, 'p', { ...scope, state: 'BUITEN_SCOPE' }, 'HVK', at)).toBe(false))
it('does not satisfy missing mandatory expertise using a service', async () => expect(await eligibleForScopedExpertise(tx, 'p', { ...scope, requiredExpertiseCodes: ['MVK'] }, 'HVK', at)).toBe(false))
it('does not turn a specialist into a generic service permission', async () => expect(await eligibleForScopedExpertise(tx, 'p', scope, 'SAFETY_ADVICE', at)).toBe(false))
