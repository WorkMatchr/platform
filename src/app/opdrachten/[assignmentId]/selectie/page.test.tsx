import {it,expect,vi,beforeEach} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import type {ReactNode} from 'react'
const m=vi.hoisted(()=>({status:vi.fn(),view:vi.fn()}))
vi.mock('@/lib/organizations/organization-authorization',()=>({requireOrganizationMembership:async()=>({user:{id:'user'},activeMembership:{organization:{id:'org'}}})}))
vi.mock('@/lib/marketplace/automatic-matching-client',()=>({assignmentMatchingStatus:m.status}))
vi.mock('@/lib/marketplace/dashboard-query-service',()=>({getAssignmentSelectionView:m.view}))
vi.mock('@/app/marktplaats/actions',()=>({confirmAssignmentMatchingAction:vi.fn()}))
vi.mock('@/components/ui/action-form',()=>({ActionForm:({children}:{children:ReactNode})=><form>{children}</form>,SubmitButton:({children}:{children:ReactNode})=><button>{children}</button>}))
import Page from './page'
beforeEach(()=>{m.view.mockResolvedValue({assignment:{title:'Synthetische opdracht',version:1,marketplaceMatchRuns:[]}});m.status.mockResolvedValue({message:'Uw opdracht wordt beoordeeld.',canConfirm:false})})
it('shows a plain review status without a second service selector',async()=>{const html=renderToStaticMarkup(await Page({params:Promise.resolve({assignmentId:'id'})}));expect(html).toContain('Uw opdracht wordt beoordeeld.');expect(html).not.toContain('<select');expect(html).not.toContain('name="service"');expect(html).not.toContain('name="consent"')})
it('offers legacy consent explicitly, unchecked and required, without republishing',async()=>{m.status.mockResolvedValue({message:'Geef toestemming.',canConfirm:true});const html=renderToStaticMarkup(await Page({params:Promise.resolve({assignmentId:'id'})}));expect(html).toContain('name="consent"');expect(html).toContain('required=""');expect(html).not.toContain('checked=""');expect(html).toContain('Zoek passende professionals');expect(html).not.toContain('Publiceren')})
