// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { OrganizationOnboardingSteps } from './organization-onboarding-steps'
afterEach(cleanup)
it('toont ook bij eerste login de vier stappen, met alleen bedrijfsgegevens open', () => {
 render(<OrganizationOnboardingSteps organizationExists={false} />)
 for (const name of ['A. Bedrijfsgegevens','B. Sectoren','C. Diensten en specialismen','D. Werkgebieden']) expect(screen.getByText(name)).toBeTruthy()
 expect(screen.getAllByRole('link')).toHaveLength(1)
 expect(screen.getByRole('link').getAttribute('href')).toBe('#bedrijfsgegevens')
})
it('opent na organisatieaanmaak de bestaande vier onderdelen', () => {
 render(<OrganizationOnboardingSteps organizationExists />)
 expect(screen.getAllByRole('link')).toHaveLength(4)
 expect(screen.getByRole('link', { name: 'D. Werkgebieden' }).getAttribute('href')).toBe('/aanbiedersdossier/diensten-en-ervaring#werkgebied')
})
