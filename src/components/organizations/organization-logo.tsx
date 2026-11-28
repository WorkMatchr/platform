import Image from 'next/image'
import { getOrganizationLogoPublicUrl } from '@/lib/organizations/logo-url'

type OrganizationLogoProps = {
  name: string
  storageKey?: string | null
  width?: number | null
  height?: number | null
  size?: 'small' | 'large'
}

export function OrganizationLogo({ name, storageKey, width, height, size = 'large' }: OrganizationLogoProps) {
  const className = size === 'large' ? 'size-24 sm:size-28' : 'size-12'
  if (!storageKey) {
    return <div role="img" aria-label={`Bedrijfsicoon voor ${name}`} className={`${className} flex shrink-0 items-center justify-center rounded-card border border-border bg-surface-subtle text-brand-primary`}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="size-8"><path d="M5 21V3h14v18M3 21h18M9 21v-4h6v4M9 7h1m4 0h1M9 11h1m4 0h1" /></svg></div>
  }
  return <Image src={getOrganizationLogoPublicUrl(storageKey)} alt={`Logo van ${name}`} width={width ?? 256} height={height ?? 256} className={`${className} rounded-card border border-border bg-surface object-contain p-2`} unoptimized />
}
