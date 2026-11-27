'use server'

import { revalidatePath } from 'next/cache'
import { requirePlatformOperator } from '@/lib/platform-admin/platform-admin-authorization'
import { createDiscountCode, setDiscountCodeStatus } from '@/lib/finance/discount-code-service'
import { parseCreditDiscountForm } from '@/lib/finance/credit-discount-admin-input'
import { z } from 'zod'

export type CreditDiscountState = { ok?: boolean; message?: string }
const path = '/platformbeheer/financien/kortingen'
export async function createCreditDiscountAction(_: CreditDiscountState, form: FormData): Promise<CreditDiscountState> {
  const actor = await requirePlatformOperator(path)
  try {
    await createDiscountCode({ actorUserId: actor.id, ...parseCreditDiscountForm(form) })
    revalidatePath(path)
    return { ok: true, message: 'Creditkorting aangemaakt. Open de code in het overzicht.' }
  } catch {
    return { ok: false, message: 'Aanmaken is niet gelukt. Controleer de velden en of de code al bestaat.' }
  }
}
export async function changeCreditDiscountStatusAction(_: CreditDiscountState, form: FormData): Promise<CreditDiscountState> {
  const actor = await requirePlatformOperator(path)
  try {
    const input = z.object({ discountCodeId: z.uuid(), status: z.enum(['ACTIVE', 'BLOCKED']), reason: z.string().trim().min(3).max(500) }).parse(Object.fromEntries(form))
    await setDiscountCodeStatus({ actorUserId: actor.id, ...input })
    revalidatePath(path)
    return { ok: true, message: 'Status opgeslagen. Geldigheid en aankoopvoorwaarden blijven gelden.' }
  } catch {
    return { ok: false, message: 'Status wijzigen is niet gelukt. Controleer de reden en vernieuw de pagina.' }
  }
}
