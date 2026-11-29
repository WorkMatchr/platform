"use client"
import { useActionState } from 'react'
import { updateStartPage } from '@/app/account/start-page-preference'
import { startPages } from '@/lib/account-start-page'
import { Button } from '@/components/ui/button'
export function StartPagePreference({ value }: { value: string }) {
  const [state, action, pending] = useActionState(updateStartPage, { message: '' })
  return <form action={action} className="mb-6 grid gap-3 rounded-card border border-border p-4">
    <label htmlFor="startPage" className="font-semibold">Mijn startpagina</label>
    <select id="startPage" name="startPage" defaultValue={value} className="rounded-control border border-border p-2">{Object.entries(startPages).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>
    <p>U ziet alleen pagina’s waarvoor u toegang heeft.</p>
    <Button type="submit" loading={pending}>Startpagina opslaan</Button>
    {state.message && <p role="status">{state.message}</p>}
  </form>
}
