import { beforeEach, describe, expect, it, vi } from 'vitest'

const m = vi.hoisted(() => ({
  runtime: vi.fn(), enabled: vi.fn(), authorize: vi.fn(), courses: vi.fn(), version: vi.fn(),
}))
vi.mock('server-only', () => ({}))
vi.mock('./learning-runtime-policy', () => ({ isAcademyAdminReadEnabled: m.enabled, isLearningRuntimeEnabled: m.runtime }))
vi.mock('@/lib/platform-admin/platform-admin-authorization', () => ({ requirePlatformOperator: m.authorize }))
vi.mock('@/lib/prisma', () => ({ getPrisma: () => ({
  learningCourse: { findMany: m.courses }, learningCourseVersion: { findUnique: m.version },
}) }))
import { readAcademyCourseIndex, readAcademyCourseResults } from './academy-course-results'

const id = '12345678-1234-4567-abcd-abcdef012345'
describe('Academy-beheer per cursusversie', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    m.enabled.mockReturnValue(true); m.runtime.mockReturnValue(false)
    m.authorize.mockResolvedValue({ membershipRole: 'OWNER' })
  })
  it('sluit beide leesroutes vóór het opvragen van cursistgegevens als LMS uit staat', async () => {
    m.enabled.mockReturnValue(false)
    await expect(readAcademyCourseIndex()).rejects.toThrow()
    await expect(readAcademyCourseResults(id, 1)).rejects.toThrow()
    expect(m.authorize).not.toHaveBeenCalled()
    expect(m.courses).not.toHaveBeenCalled()
    expect(m.version).not.toHaveBeenCalled()
  })
  it('controleert de actuele beheerbevoegdheid bij beide queries', async () => {
    m.authorize.mockRejectedValue(new Error('geen toegang'))
    await expect(readAcademyCourseIndex()).rejects.toThrow('geen toegang')
    await expect(readAcademyCourseResults(id, 1)).rejects.toThrow('geen toegang')
    expect(m.courses).not.toHaveBeenCalled()
    expect(m.version).not.toHaveBeenCalled()
  })
  it.each([0, 1.5, NaN, 100001])('weigert ongeldige pagina %s', async page => {
    await expect(readAcademyCourseResults(id, page)).rejects.toThrow()
    expect(m.version).not.toHaveBeenCalled()
  })
  it('laadt alleen de gevraagde cursusversie met een begrensde deelnemerspagina en ingeleverde toetsen', async () => {
    m.version.mockResolvedValue({ version: 'v1', enrollments: [] })
    await readAcademyCourseResults(id, 2)
    expect(m.version).toHaveBeenCalledWith(expect.objectContaining({
      where: { id }, select: expect.objectContaining({ enrollments: expect.objectContaining({
        take: 25, skip: 25, select: expect.objectContaining({ examAttempts: expect.objectContaining({
          where: { submittedAt: { not: null } },
        }) }),
      }) }),
    }))
  })
})

it('separates internal release, publication, runtime and real historical enrollment counts', async () => {
  m.enabled.mockReturnValue(true); m.authorize.mockResolvedValue({ membershipRole: 'OWNER' })
  const release = { authoring: { state:'APPROVED',hash:'h',internalRelease:{sequence:1,hash:'h'} } }
  const version = (id:string,status:string,metadata:unknown,count=0) => ({id,version:id,status,sourceMetadata:metadata,_count:{enrollments:count},enrollments:count?[{id:'active'}]:[]})
  m.courses.mockResolvedValue([{id:'course',title:'Test',code:'WL-001',status:'PUBLISHED',versions:[version('new','DRAFT',release),version('prototype-0.17','PUBLISHED',null),version('historical','RETIRED',null,2)]}])
  m.runtime.mockReturnValue(false)
  let rows = (await readAcademyCourseIndex())[0].versions
  expect(rows.find(v=>v.id==='new')).toMatchObject({currentInternal:true,versionStatus:'Intern vastgesteld',publicationStatus:'Niet gepubliceerd',available:false,offered:false})
  expect(rows.every(v=>!v.available&&!v.offered)).toBe(true)
  m.runtime.mockReturnValue(true); rows=(await readAcademyCourseIndex())[0].versions
  expect(rows.find(v=>v.id==='prototype-0.17')).toMatchObject({publicationStatus:'Gepubliceerd',available:true,offered:true})
  expect(rows.find(v=>v.id==='historical')).toMatchObject({versionStatus:'Gearchiveerd',participantCount:2,available:true,offered:false})
  expect(rows.find(v=>v.id==='new')?.available).toBe(false)
})
