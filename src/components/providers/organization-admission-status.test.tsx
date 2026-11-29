// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
const refresh = vi.hoisted(() => vi.fn())
vi.mock('@/app/organisatie/onboarding-actions', () => ({ refreshOwnOrganizationAdmission: refresh }))
import { OrganizationAdmissionStatus } from './organization-admission-status'
afterEach(() => { cleanup(); vi.clearAllMocks() })
it('toont matchbaarheid pas na bevestiging door de server', async () => {
 refresh.mockResolvedValue({ eligible: true, reasons: [] })
 render(<OrganizationAdmissionStatus initial={{ eligible: false, reasons: [] }} canManage />)
 await waitFor(() => expect(screen.getByText(/Uw organisatie komt in aanmerking/)).toBeTruthy())
 expect(refresh).toHaveBeenCalledOnce()
})
it('toont de concrete ontbrekende stap en vereist geen algemeen dossier', () => {
 render(<OrganizationAdmissionStatus initial={{ eligible: false, reasons: ['WORK_AREAS_REQUIRED'] }} canManage={false} />)
 expect(screen.getByText('Kies uw provincies of Heel Nederland.')).toBeTruthy()
 expect(refresh).not.toHaveBeenCalled()
 expect(screen.queryByText(/indienen/i)).toBeNull()
})
it('claimt geen geschiktheid als de controle faalt', async () => {
 refresh.mockRejectedValue(new Error('synthetic failure'))
 render(<OrganizationAdmissionStatus initial={{ eligible: true, reasons: [] }} canManage />)
 await waitFor(() => expect(screen.getByText(/kon niet worden bevestigd/)).toBeTruthy())
 expect(screen.queryByText(/komt in aanmerking/)).toBeNull()
})
