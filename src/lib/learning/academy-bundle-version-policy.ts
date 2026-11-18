import { isAcademyBundle } from './academy-bundle-contract'
import { internalReleaseSequence } from './academy-internal-review'

/** Only explicitly created working drafts are mutable; imported/historical bundles stay frozen. */
export function bundleVersionPresentation(metadata: unknown, status: string, fallbackTitle: string) {
  const meta = metadata as { authoring?: { mutableDraft?: boolean; state?: string; content?: unknown; removedAt?: string }; academy?: { title?: string } } | null
  const content = meta?.authoring?.content
  const removed = Boolean(meta?.authoring?.removedAt)
  const releaseSequence = internalReleaseSequence(metadata)
  const state = meta?.authoring?.state
  return {
    title: isAcademyBundle(content) ? content.definition.title : meta?.academy?.title || fallbackTitle,
    editable: !removed && status === 'DRAFT' && state === 'DRAFT' && meta?.authoring?.mutableDraft === true,
    managedDraft: !removed && status === 'DRAFT' && meta?.authoring?.mutableDraft === true,
    removed, releaseSequence,
    versionStatus: removed || status === 'RETIRED' ? 'Gearchiveerd' : releaseSequence || state === 'APPROVED' || state === 'PUBLISHED' ? 'Intern vastgesteld' : state === 'REVIEW' ? 'Ter interne beoordeling' : status === 'DRAFT' ? 'Concept' : 'Historische versie',
    publicationStatus: status === 'PUBLISHED' ? 'Gepubliceerd' : 'Niet gepubliceerd',
    label: removed ? 'Verwijderd concept' : status === 'PUBLISHED' ? 'Gepubliceerd' : status === 'RETIRED' ? 'Gearchiveerd' : releaseSequence ? 'Intern vastgesteld' : state === 'REVIEW' ? 'In beoordeling' : state === 'APPROVED' ? 'Goedgekeurd' : state === 'DRAFT' ? 'Concept — in bewerking' : !meta?.authoring ? 'Bestaande versie' : 'Status niet beschikbaar',
  }
}
