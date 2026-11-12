'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'
import { getPrisma } from '@/lib/prisma'
import { requireLearningUser } from '@/lib/learning/learning-authorization'
import { paidPilotEnabled } from '@/lib/learning/learning-exam-runtime-version'

export async function objectToPilotMeasurement(data: FormData) {
  const user = await requireLearningUser('/e-learnings/pilot')
  const id = z.uuid().safeParse(data.get('grant'))
  if (!paidPilotEnabled() || !id.success) return
  await getPrisma().learningPilotAssignment.updateMany({
    where: { id: id.data, userId: user.id, paidSlot: { not: null }, measurementObjectedAt: null },
    data: { measurementObjectedAt: new Date() },
  })
  redirect('/e-learnings/pilot')
}
