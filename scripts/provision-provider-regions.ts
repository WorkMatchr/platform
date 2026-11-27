import { ensureProviderRegionCatalog } from '../prisma/provider-region-catalog'
import { getPrisma } from '../src/lib/prisma'

async function main() {
  const args = process.argv.slice(2)
  if (args.some(arg => arg !== '--apply')) throw new Error('Alleen --apply is toegestaan.')
  const target = new URL(process.env.DATABASE_URL ?? '')
  // This local preparation command never provisions a shared or production database.
  if (!['localhost', '127.0.0.1', '[::1]'].includes(target.hostname) ||
      !target.pathname.startsWith('/workmatchr_b4_')) throw new Error('ISOLATED_TEST_DATABASE_REQUIRED')
  const db = getPrisma()
  try { console.log(await ensureProviderRegionCatalog(db, args.includes('--apply'))) }
  finally { await db.$disconnect() }
}
main().catch(() => { console.error('REGION_PROVISIONING_FAILED: controleer de lokale testdatabase en catalogus.'); process.exitCode = 1 })
