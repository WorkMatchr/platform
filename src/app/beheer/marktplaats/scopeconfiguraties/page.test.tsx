import {beforeEach,it,expect,vi} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
const m=vi.hoisted(()=>({dashboard:vi.fn()}))
vi.mock('@/lib/authorization',()=>({requireUser:async()=>({id:'admin'})}))
vi.mock('@/lib/marketplace/scope-configuration',()=>({scopeConfigurationDashboard:m.dashboard}))
vi.mock('./actions',()=>({scopeConfigurationAction:vi.fn()}))
import Page from './page'
beforeEach(()=>{m.dashboard.mockResolvedValue({configs:[],services:[],references:[],events:[]})})
it('missing canon blocks preparation without creating references',async()=>{const html=renderToStaticMarkup(await Page({searchParams:Promise.resolve({})}));expect(html).toContain('scopegrondslag ontbreken');expect(html).not.toContain('Concept vastleggen');expect(html).toContain('Matching blijft geblokkeerd')})
it('requires explicit service and policy choices',async()=>{m.dashboard.mockResolvedValue({configs:[],services:[{id:'service',label:'Incidentonderzoek'}],references:[{id:'ref',label:'Grondslag',version:{version:1}}],events:[]});const html=renderToStaticMarkup(await Page({searchParams:Promise.resolve({})}));expect(html).toContain('name="serviceTermId"');expect(html).toContain('name="policyAcknowledged"');expect(html).not.toContain('checked=""');expect(html).toContain('Concept vastleggen')})
it('rejected versions have no publication button',async()=>{m.dashboard.mockResolvedValue({configs:[{id:'id',version:1,status:'DRAFT',checksum:'a'.repeat(64),requirements:[]}],services:[],references:[],events:[{id:'event',entityId:'id',action:'SCOPE_CONFIG_REVIEWED',metadata:{approved:false},createdAt:new Date(),actorUserId:'reviewer'}]});const html=renderToStaticMarkup(await Page({searchParams:Promise.resolve({})}));expect(html).toContain('Afgewezen');expect(html).not.toContain('Goedgekeurde versie publiceren')})
it('access failures are not swallowed as empty dashboards',async()=>{m.dashboard.mockRejectedValue(new Error('DB_UNAVAILABLE'));await expect(Page({searchParams:Promise.resolve({})})).rejects.toThrow('DB_UNAVAILABLE')})
