import { execFileSync } from 'node:child_process'
import { describe, expect, it } from 'vitest'
import manifest from './academy-review-transfer-manifest.json'
import { planAcademyReviewTransfer } from './academy-review-transfer'
const sources = manifest.files.map(f => execFileSync('git',['show',`${manifest.sourceCommit}:${f.file}`],{maxBuffer:8*1024*1024}))
describe('pinned existing Academy review sources', () => {
  it('validates all chapters, lessons and 150 original final questions without altering any source', () => {
    const plans = planAcademyReviewTransfer(sources)
    expect(plans.map(p => p.bundle.definition.courseCode)).toEqual(['WL-001','WL-002','WL-003'])
    expect(plans.map(p => p.bundle.chapters.length)).toEqual([10,10,10])
    expect(plans.map(p => p.bundle.chapters.reduce((n,c) => n+c.blocks.length,0))).toEqual([457,342,321])
    expect(plans.map(p => p.bundle.examQuestions.length)).toEqual([50,50,50])
    expect(plans.map(p => p.bundle.retentionQuestions.length)).toEqual([100,100,100])
  })
  it('refuses missing, reordered and byte-modified source files before database access', () => {
    expect(() => planAcademyReviewTransfer(sources.slice(1))).toThrow('ACADEMY_TRANSFER_SOURCE_COUNT')
    expect(() => planAcademyReviewTransfer([...sources].reverse())).toThrow('ACADEMY_TRANSFER_SOURCE_DRIFT')
    expect(() => planAcademyReviewTransfer([Buffer.concat([sources[0],Buffer.from(' ')]),...sources.slice(1)])).toThrow('ACADEMY_TRANSFER_SOURCE_DRIFT')
  })
})
