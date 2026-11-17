import { describe, expect, it } from 'vitest'
import { bundleVersionPresentation } from './academy-bundle-version-policy'

describe('version-local course presentation', () => {
 it('retains imported and historical versions as frozen sources', () => {
  expect(bundleVersionPresentation({ academy: { title: 'Oorspronkelijke titel' } }, 'DRAFT', 'Catalogus')).toEqual({ title: 'Oorspronkelijke titel', editable: false, label: 'Bestaande versie' })
 })
 it('uses the actual working draft title and never unlocks a published version', () => {
  const metadata = { authoring: { mutableDraft: true, state: 'DRAFT', content: { formatVersion: 1, definition: { title: 'Concepttitel' } } } }
  expect(bundleVersionPresentation(metadata, 'DRAFT', 'Catalogus')).toEqual({ title: 'Concepttitel', editable: true, label: 'Concept — in bewerking' })
  expect(bundleVersionPresentation(metadata, 'PUBLISHED', 'Catalogus')).toMatchObject({ editable: false, label: 'Gepubliceerd' })
  expect(bundleVersionPresentation({ authoring: { ...metadata.authoring, state: 'REVIEW' } }, 'DRAFT', 'Catalogus').editable).toBe(false)
 })
})
