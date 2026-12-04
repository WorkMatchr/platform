import {describe,it,expect} from 'vitest'
import {relevantServices,standardTasks,classifyTask} from './assignment-scope'
import {automaticSelectionLimit} from './matching-routes'
import {automaticMatchingConsent} from './automatic-matching'
import {vi} from 'vitest'
vi.mock('@/lib/prisma',()=>({getPrisma:vi.fn()}))
vi.mock('./matching-service',()=>({runMarketplaceMatching:vi.fn()}))
describe('service suggestions never grant scope',()=>{
 it('includes safety and incident for HVK, MVK and investigator',()=>expect(relevantServices('Onderzoek','Onderzoek het incident en geef veiligheidsadvies.',['hogere-veiligheidskundige','middelbare-veiligheidskundige','incidentonderzoek'])).toEqual(['SAFETY_ADVICE','INCIDENT_INVESTIGATION']))
 it('preserves exact existing standard task',()=>expect(relevantServices(standardTasks.SAFETY_ADVICE.title,standardTasks.SAFETY_ADVICE.task,['hogere-veiligheidskundige'])).toEqual(['SAFETY_ADVICE']))
 it('does not silently approve free text',()=>{for(const s of relevantServices('Onderzoek','Onderzoek het incident en geef veiligheidsadvies.',['hogere-veiligheidskundige','incidentonderzoek'])) expect(classifyTask(s,'Onderzoek','Onderzoek het incident en geef veiligheidsadvies.',[],['hogere-veiligheidskundige','incidentonderzoek']).state).toBe('BEOORDELING_NODIG')})
 it('does not bypass excluded investigations',()=>expect(classifyTask('INCIDENT_INVESTIGATION','Onderzoek','Persoonsgericht onderzoek uitvoeren.',[],['incidentonderzoek']).state).toBe('BUITEN_SCOPE'))
 it('does not invent a service for unknown expertise',()=>expect(relevantServices('Vraag','Vraag', ['unknown'])).toEqual([]))
 it('accepts explicit consent without client classification',()=>expect(automaticMatchingConsent.safeParse({consentVersion:2}).success).toBe(true))
 it('rejects client supplied multi-service approval',()=>expect(automaticMatchingConsent.safeParse({consentVersion:2,services:['SAFETY_ADVICE']}).success).toBe(false))
})

it.each([3,4,5])('caps automatic selection at three for configured %s',configured=>expect(automaticSelectionLimit(configured)).toBe(3))
