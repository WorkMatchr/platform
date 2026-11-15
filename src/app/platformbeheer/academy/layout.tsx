import { notFound } from 'next/navigation'
import { isAcademyAdminReadEnabled } from '@/lib/learning/learning-runtime-policy'
export default function AcademyAdminLayout({children}:{children:React.ReactNode}){if(!isAcademyAdminReadEnabled())notFound();return children}
