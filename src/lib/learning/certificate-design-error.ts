export class CertificateDesignError extends Error {
  constructor(public readonly code: 'ASSET_UNAVAILABLE' | 'UNSUPPORTED_CHARACTER' | 'TEXT_OVERFLOW') {
    super({
      ASSET_UNAVAILABLE: 'Een afbeelding ontbreekt of is gewijzigd.',
      UNSUPPORTED_CHARACTER: 'Een teken wordt niet ondersteund door dit lettertype. Gebruik een ondersteund teken.',
      TEXT_OVERFLOW: 'Tekst past niet. Vergroot het tekstblok of verkort de tekst.',
    }[code])
    this.name = 'CertificateDesignError'
  }
}
