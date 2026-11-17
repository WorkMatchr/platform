import { isAcademyBundle } from './academy-bundle-contract'

/** Only explicitly created working drafts are mutable; imported/historical bundles stay frozen. */
export function bundleVersionPresentation(metadata: unknown, status: string, fallbackTitle: string) {
  const meta = metadata as { authoring?: { mutableDraft?: boolean; state?: string; content?: unknown }; academy?: { title?: string } } | null
  const content = meta?.authoring?.content
  return {
    title: isAcademyBundle(content) ? content.definition.title : meta?.academy?.title || fallbackTitle,
    editable: status === 'DRAFT' && meta?.authoring?.state === 'DRAFT' && meta.authoring.mutableDraft === true,
    label: status === 'PUBLISHED' ? 'Gepubliceerd' : status === 'RETIRED' ? 'Gearchiveerd' : meta?.authoring ? 'Concept — in bewerking' : 'Bestaande versie',
  }
}
