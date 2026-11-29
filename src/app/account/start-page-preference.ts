"use server"
import { requireUser } from '@/lib/authorization'
import { getPrisma } from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import { startPages } from '@/lib/account-start-page'
export async function updateStartPage(_previous: { message: string }, form: FormData) {
  const user = await requireUser('/account')
  const startPage = form.get('startPage')
  if (typeof startPage !== 'string' || !Object.hasOwn(startPages, startPage)) return { message: 'Kies een geldige startpagina.' }
  const result = await getPrisma().user.updateMany({ where: { id: user.id, status: 'ACTIVE', emailVerified: true }, data: { startPage } })
  revalidatePath('/account')
  return { message: result.count === 1 ? 'Uw startpagina is opgeslagen.' : 'Uw voorkeur kon niet worden opgeslagen.' }
}
