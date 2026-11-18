import { beforeEach, expect, it, vi } from 'vitest'
const m=vi.hoisted(()=>({db:{},find:vi.fn(),create:vi.fn(),outbox:vi.fn(),design:vi.fn()}))
vi.mock('server-only',()=>({}))
vi.mock('@/lib/prisma',()=>({getPrisma:()=>m.db}))
vi.mock('./certificate-design-issue',()=>({certificateDesignForIssue:m.design}))
import { ensureCertificateForPassedExam } from './learning-certificate-service'
import { PARTICIPATION_TEMPLATE } from './participation-document'
import { certificateDesignChecksum } from './certificate-design-pdf'
import { standardCertificateDesign } from './certificate-design-contract'
beforeEach(()=>{
 vi.resetAllMocks(); m.find.mockResolvedValue(null); m.create.mockImplementation(async({data})=>({id:'synthetic-document',...data}));m.design.mockResolvedValue(null)
 const tx={learningCertificate:{findUnique:m.find,create:m.create},notificationOutbox:{upsert:m.outbox}}
 m.db={...tx,$transaction:async(fn:(tx:unknown)=>unknown)=>fn(tx),learningExamAttempt:{findFirst:async()=>({id:'exam',enrollmentId:'enrollment',courseVersionId:'version',submittedAt:new Date('2026-11-18T12:00:00Z'),examVersion:{version:'exam-1',courseVersion:{version:'course-1',sourceMetadata:{},course:{id:'course',code:'WL-003',title:'Testopleiding',slug:'test'}}}})},learningChapterProgress:{count:async()=>10},learningChapter:{count:async()=>10},learningProfile:{findUnique:async()=>({firstName:'Synthetische',lastName:'Deelnemer'})}}
})
it('uses a snapshot and explicit participation version only for new eligible issuance',async()=>{
 const result=await ensureCertificateForPassedExam('user','WL-003','version')
 expect(result.certificate).toMatchObject({templateVersion:PARTICIPATION_TEMPLATE,courseTitle:'Testopleiding',courseVersion:'course-1'})
 const data=m.create.mock.calls[0][0].data
 expect(data.designSnapshot.checksum).toBe(certificateDesignChecksum(data.designSnapshot.definition))
 expect(m.outbox).toHaveBeenCalledOnce()
})
it('never replaces a previously issued certificate or requeues its mail',async()=>{
 const historical={id:'historic',enrollmentId:'enrollment',templateVersion:'ACADEMY-CERT-2.0'};m.find.mockResolvedValue(historical)
 expect((await ensureCertificateForPassedExam('user','WL-003','version')).certificate).toEqual(historical)
 expect(m.create).not.toHaveBeenCalled();expect(m.outbox).not.toHaveBeenCalled()
})
it('does not silently reinterpret an active old custom certificate design for new issuance',async()=>{
 const old=structuredClone(standardCertificateDesign);const heading=old.elements.find(e=>e.id==='title')!;if(heading.kind==='text')heading.text='CERTIFICAAT'
 m.design.mockResolvedValue({definition:old,courseCode:'WL-003',checksum:certificateDesignChecksum(old)})
 await expect(ensureCertificateForPassedExam('user','WL-003','version')).rejects.toThrow('CERTIFICATE_DESIGN_NOT_APPROVED')
 expect(m.create).not.toHaveBeenCalled();expect(m.outbox).not.toHaveBeenCalled()
})
