import { beforeEach, expect, it, vi } from 'vitest'
const mocks = vi.hoisted(() => ({ updateMany: vi.fn(), requireUser: vi.fn() }))
vi.mock('@/lib/authorization', () => ({ requireUser: mocks.requireUser }))
vi.mock('@/lib/prisma', () => ({ getPrisma: () => ({ user: { updateMany: mocks.updateMany } }) }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
import { updateStartPage } from './start-page-preference'
beforeEach(() => { vi.clearAllMocks(); mocks.requireUser.mockResolvedValue({ id: 'own-user' }); mocks.updateMany.mockResolvedValue({ count: 1 }) })
it('bewaart uitsluitend de eigen voorkeur met actuele accountcontrole', async () => {
 const form = new FormData(); form.set('userId', 'other-user'); form.set('startPage', 'WORK')
 await updateStartPage({ message: '' }, form)
 expect(mocks.updateMany).toHaveBeenCalledWith({ where: { id: 'own-user', status: 'ACTIVE', emailVerified: true }, data: { startPage: 'WORK' } })
})
it.each(['https://example.invalid', '__proto__', '', 'ADMIN'])('weigert ongeldige voorkeur %s', async value => {
 const form = new FormData(); form.set('startPage', value)
 await updateStartPage({ message: '' }, form); expect(mocks.updateMany).not.toHaveBeenCalled()
})
it('weigert zonder geautoriseerde sessie', async () => { mocks.requireUser.mockRejectedValue(new Error('denied')); await expect(updateStartPage({ message: '' }, new FormData())).rejects.toThrow('denied'); expect(mocks.updateMany).not.toHaveBeenCalled() })
