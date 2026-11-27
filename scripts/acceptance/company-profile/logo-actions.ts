// Browser-only synthetic actions. Real validation/storage/auth is covered by service tests.
export async function uploadOrganizationLogoAction(_state: unknown, data: FormData) {
  const file = data.get('logo') as File
  if (!file || !['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 2 * 1024 * 1024)
    return { success: false, message: 'Ongeldig testbestand.' }
  return { success: true, message: 'Synthetisch logo ontvangen.' }
}
export async function removeOrganizationLogoAction() { return {success:true,message:'Synthetisch logo verwijderd.'} }
