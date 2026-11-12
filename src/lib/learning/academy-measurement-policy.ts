import 'server-only'
import { getPrisma } from '@/lib/prisma'

export const measurablePilot = { measurementObjectedAt: null, measurementsPurgedAt: null } as const

export async function canMeasureEnrollment(enrollmentId: string, userId: string) {
  return Boolean(await getPrisma().learningPilotAssignment.findFirst({
    where: { enrollmentId, userId, ...measurablePilot },
    select: { id: true },
  }))
}
