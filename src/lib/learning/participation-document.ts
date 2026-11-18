// New issuance is explicitly versioned; historical certificate snapshots keep their meaning.
export const PARTICIPATION_TEMPLATE = 'ACADEMY-PARTICIPATION-1'
export const PARTICIPATION_DISCLAIMER = 'Dit bewijs bevestigt deelname en afronding. Het is geen wettelijk erkend diploma, beroepscertificering, accreditatie of wettelijke bevoegdheid. Een behaalde eindtoets is een afzonderlijke kenniscontrole.'
export const isParticipationDocument = (templateVersion?: string) => templateVersion === PARTICIPATION_TEMPLATE
export const learningDocumentLabel = (templateVersion?: string) => isParticipationDocument(templateVersion) ? 'Bewijs van deelname' : 'Historisch certificaat'
