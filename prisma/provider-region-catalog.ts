import { createHash } from 'node:crypto'
import type { PrismaClient } from '../src/generated/prisma/client'

export const providerRegionTerms = [
    ['DRENTHE', 'Drenthe'],
    ['FLEVOLAND', 'Flevoland'],
    ['FRIESLAND', 'Fryslân'],
    ['GELDERLAND', 'Gelderland'],
    ['GRONINGEN', 'Groningen'],
    ['LIMBURG', 'Limburg'],
    ['NOORD_BRABANT', 'Noord-Brabant'],
    ['NOORD_HOLLAND', 'Noord-Holland'],
    ['OVERIJSSEL', 'Overijssel'],
    ['UTRECHT', 'Utrecht'],
    ['ZEELAND', 'Zeeland'],
    ['ZUID_HOLLAND', 'Zuid-Holland'],
    ['NATIONWIDE', 'Landelijk'],
    ['REMOTE', 'Op afstand'],
  ] as const

// Provision missing reference data only; never overwrite published terms or historical IDs.
export async function ensureProviderRegionCatalog(prisma: PrismaClient, apply = false) {
  const checksum = createHash('sha256').update(JSON.stringify(providerRegionTerms)).digest('hex')
  return prisma.$transaction(async tx => {
    const existing = await tx.providerTaxonomy.findUnique({ where: { kind: 'REGION' }, include: { versions: { include: { terms: { orderBy: { sortOrder: 'asc' } } } } } })
    if (existing && existing.versions.length > 0) {
      const published = existing.versions.filter(version => version.status === 'PUBLISHED')
      if (published.length !== 1 || published[0].terms.length !== providerRegionTerms.length ||
          !providerRegionTerms.every(([code, label], index) => { const term = published[0].terms[index]; return term.code === code && term.label === label && term.isActive })) {
        throw new Error('REGION_CATALOG_CONFLICT')
      }
      return 'ALREADY_PRESENT'
    }
    if (!apply) return 'MISSING'
    const version = { version: 1, status: 'PUBLISHED' as const, checksum, publishedAt: new Date(), terms: { create: providerRegionTerms.map(([code, label], sortOrder) => ({ code, label, sortOrder })) } }
    if (existing) {
      await tx.providerTaxonomyVersion.create({ data: { ...version, taxonomyId: existing.id } })
    } else {
      await tx.providerTaxonomy.create({ data: { kind: 'REGION', code: 'REGION', name: 'REGION', versions: { create: version } } })
    }
    return 'CREATED'
  }, { isolationLevel: 'Serializable' })
}
