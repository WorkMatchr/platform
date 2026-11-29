import { describe, it, expect } from 'vitest'
import { providerAdmissionMessage } from './provider-admission-notice'

type Input = Parameters<typeof providerAdmissionMessage>[0]
const base = { completeness: { isSubmittable: true }, latestSubmission: null,
  statuses: { selectability: 'Nog niet selecteerbaar', platformQualification: 'Nog niet beoordeeld' } } as Input
const message = (status: string | null, complete = true) => providerAdmissionMessage({ ...base,
  completeness: { ...base.completeness, isSubmittable: complete },
  latestSubmission: status ? { status } as Input['latestSubmission'] : null }, false)
describe('zakelijke toelating blijft gescheiden van profielvoltooiing', () => {
  it('vraagt bij 100% zonder indiening expliciet om indienen', () => expect(message(null)).toContain('nog niet ingediend'))
  it('vraagt bij onvolledig profiel om de vier bedrijfsvelden', () => expect(message(null, false)).toContain('werkgebieden'))
  it.each(['SUBMITTED', 'UNDER_REVIEW'])('bewaart de lopende beoordeling %s', status => expect(message(status)).toContain('niet opnieuw'))
  it('verwijst aanvullende informatie naar bestaande herstelpunten', () => expect(message('ADDITIONAL_INFORMATION_REQUIRED')).toContain('herstelpunten'))
  it('ziet een eerdere goedkeuring zonder actuele projectie niet als matchingtoegang', () => expect(message('APPROVED')).toContain('nog niet toegelaten'))
  it('legt uit dat toelating nog geen uitnodiging is', () => expect(providerAdmissionMessage(base, true)).toContain('zodra u hiervoor een uitnodiging'))
  it.each(['Geschorst', 'Niet gekwalificeerd', 'Verlopen'])('verbergt %s niet achter een compleet profiel', qualification => expect(providerAdmissionMessage({ ...base, statuses: { ...base.statuses, platformQualification: qualification } }, false)).toContain('herstel'))
  it('behoudt expliciete blokkering', () => expect(providerAdmissionMessage({ ...base, statuses: { ...base.statuses, selectability: 'Geblokkeerd' } }, false)).toContain('geblokkeerd'))
})
