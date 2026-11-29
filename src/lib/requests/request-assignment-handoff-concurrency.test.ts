import { describe, expect, it, vi } from 'vitest'
import { createHandoffAssignmentSpecialisms, resolveHandoffSpecialismReferences } from './request-assignment-handoff'
import { expertiseSpecialismSlugs } from './expertise-specialism-reference'

const reference = (code: keyof typeof expertiseSpecialismSlugs) => ({ slug: expertiseSpecialismSlugs[code], specialismId: `specialism:${code}`, termId: `term:${code}`, capabilityCode: code, taxonomyVersionId: 'taxonomy-v3' })

describe('request assignment handoff bounded transaction queries', () => {
  it('does not query references for UNKNOWN', async () => {
    const query = vi.fn()
    expect(await resolveHandoffSpecialismReferences({ $queryRaw: query } as never, [])).toEqual([])
    expect(query).not.toHaveBeenCalled()
  })
  it('resolves all references in one parameterized statement and preserves primary order', async () => {
    const query = vi.fn().mockResolvedValue([reference('ARBEIDSHYGIENIST'), reference('HVK'), reference('MVK')])
    const result = await resolveHandoffSpecialismReferences({ $queryRaw: query } as never, ['HVK', 'MVK', 'ARBEIDSHYGIENIST'])
    expect(query).toHaveBeenCalledOnce()
    expect(query.mock.calls[0][0].values).toEqual(['HVK', 'MVK', 'ARBEIDSHYGIENIST'].map(code => expertiseSpecialismSlugs[code as keyof typeof expertiseSpecialismSlugs]))
    expect(result.map(row => [row.expertiseId, row.tier])).toEqual([['HVK', 'PRIMARY'], ['MVK', 'ADDITIONAL'], ['ARBEIDSHYGIENIST', 'ADDITIONAL']])
    expect(query.mock.calls[0][0].sql).toContain('s."isActive" AND t."isActive" AND v."status" = \'PUBLISHED\'')
  })
  it('rejects any missing, inactive or unpublished reference', async () => {
    const query = vi.fn().mockResolvedValue([reference('HVK')])
    await expect(resolveHandoffSpecialismReferences({ $queryRaw: query } as never, ['HVK', 'MVK'])).rejects.toMatchObject({ code: 'REFERENCE_MISSING' })
  })
  it('writes assignment specialisms once without nested writes or skipDuplicates', async () => {
    const createMany = vi.fn().mockResolvedValue({ count: 2 })
    await createHandoffAssignmentSpecialisms({ assignmentSpecialism: { createMany } } as never, 'assignment', [
      { ...reference('HVK'), expertiseId: 'HVK', tier: 'PRIMARY' },
      { ...reference('MVK'), expertiseId: 'MVK', tier: 'ADDITIONAL' },
    ])
    expect(createMany).toHaveBeenCalledExactlyOnceWith({ data: [
      { assignmentId: 'assignment', specialismId: 'specialism:HVK', isRequired: true },
      { assignmentId: 'assignment', specialismId: 'specialism:MVK', isRequired: false },
    ] })
  })
  it('does not write empty specialisms', async () => {
    const createMany = vi.fn()
    await createHandoffAssignmentSpecialisms({ assignmentSpecialism: { createMany } } as never, 'assignment', [])
    expect(createMany).not.toHaveBeenCalled()
  })
})
