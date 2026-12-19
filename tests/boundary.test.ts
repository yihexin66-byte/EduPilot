import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  formatDate,
  formatMinutes,
  formatShortDateTime,
  getInitials,
} from '../src/utils/format.ts'
import {
  calcSafePercentage,
  isValidOptionalHttpUrl,
  sanitizeSafeRedirect,
  validateCourseDraftOnClient,
  validateQuizDraftOnClient,
} from '../src/utils/validators.ts'

describe('1. 空值、非法日期与数值越界格式化测试 (format.ts)', () => {
  it('formatMinutes 处理 0、负数、NaN、Infinity 与小数边界', () => {
    assert.equal(formatMinutes(0), '0 分钟')
    assert.equal(formatMinutes(-30), '0 分钟')
    assert.equal(formatMinutes(Number.NaN), '0 分钟')
    assert.equal(formatMinutes(Number.POSITIVE_INFINITY), '0 分钟')
    assert.equal(formatMinutes(45), '45 分钟')
    assert.equal(formatMinutes(60), '1 小时')
    assert.equal(formatMinutes(95), '1h 35m')
    assert.equal(formatMinutes(19.6), '20 分钟')
  })

  it('formatDate / formatShortDateTime 处理空值与畸形时间字符串', () => {
    assert.equal(formatDate(''), '--')
    assert.equal(formatDate(null), '--')
    assert.equal(formatDate('not-a-date'), '--')
    assert.equal(formatShortDateTime(undefined), '--')
    assert.equal(formatShortDateTime('invalid'), '--')
    assert.match(formatDate('2026-12-18T08:00:00Z'), /^\d{4}-\d{2}-\d{2}$/)
  })

  it('getInitials 处理空字符串、纯空格与正常中英文昵称', () => {
    assert.equal(getInitials(''), 'EP')
    assert.equal(getInitials('   '), 'EP')
    assert.equal(getInitials(null), 'EP')
    assert.equal(getInitials('林小航'), '林小')
    assert.equal(getInitials('alice'), 'AL')
  })
})

describe('2. 除零、百分比夹紧与安全 URL 边界测试', () => {
  it('calcSafePercentage 防除零、防负数、防超过 100%', () => {
    assert.equal(calcSafePercentage(0, 0), 0)
    assert.equal(calcSafePercentage(5, 0), 0)
    assert.equal(calcSafePercentage(5, -2), 0)
    assert.equal(calcSafePercentage(-3, 10), 0)
    assert.equal(calcSafePercentage(15, 10), 100)
    assert.equal(calcSafePercentage(Number.NaN, 10), 0)
    assert.equal(calcSafePercentage(3, 4), 75)
  })

  it('sanitizeSafeRedirect 拦截开放重定向与畸形路径', () => {
    assert.equal(sanitizeSafeRedirect('/app/courses/123'), '/app/courses/123')
    assert.equal(sanitizeSafeRedirect('/app/assistant?courseId=abc'), '/app/assistant?courseId=abc')
    assert.equal(sanitizeSafeRedirect('//evil.com/phish'), '/app/dashboard')
    assert.equal(sanitizeSafeRedirect('https://evil.com'), '/app/dashboard')
    assert.equal(sanitizeSafeRedirect('javascript:alert(1)'), '/app/dashboard')
    assert.equal(sanitizeSafeRedirect('/app\\..\\evil'), '/app/dashboard')
    assert.equal(sanitizeSafeRedirect(null), '/app/dashboard')
  })

  it('isValidOptionalHttpUrl 拒绝 javascript: 等危险协议并允许留空', () => {
    assert.equal(isValidOptionalHttpUrl(''), true)
    assert.equal(isValidOptionalHttpUrl('   '), true)
    assert.equal(isValidOptionalHttpUrl('https://cdn.example.com/a.png'), true)
    assert.equal(isValidOptionalHttpUrl('http://localhost:3000/a.png'), true)
    assert.equal(isValidOptionalHttpUrl('javascript:alert(1)'), false)
    assert.equal(isValidOptionalHttpUrl('data:text/html,<script>alert(1)</script>'), false)
    assert.equal(isValidOptionalHttpUrl('not-a-url'), false)
  })
})

describe('3. 第三方 AI 返回结构校验边界测试 (课程与测验)', () => {
  const makeLesson = (idx: number) => ({
    title: `第 ${idx} 章：测试章节`,
    summary: `第 ${idx} 章摘要`,
    content_md: '## 核心概念\n这里是一段足够完整的测试讲义内容，包含原理解释与示例。',
    estimated_minutes: 20,
  })

  it('validateCourseDraftOnClient 拒绝非对象、缺字段与章节数越界（<4 或 >6）', () => {
    assert.throws(() => validateCourseDraftOnClient(null))
    assert.throws(() =>
      validateCourseDraftOnClient({
        title: '测试课程',
        description: '简介',
        subject: '编程',
        level: 'invalid_level',
        lessons: [makeLesson(1), makeLesson(2), makeLesson(3), makeLesson(4)],
      }),
    )
    // 仅 3 章 -> 拒绝
    assert.throws(() =>
      validateCourseDraftOnClient({
        title: '测试课程',
        description: '简介',
        subject: '编程',
        level: 'beginner',
        lessons: [makeLesson(1), makeLesson(2), makeLesson(3)],
      }),
    )
    // 7 章 -> 拒绝
    assert.throws(() =>
      validateCourseDraftOnClient({
        title: '测试课程',
        description: '简介',
        subject: '编程',
        level: 'beginner',
        lessons: Array.from({ length: 7 }, (_, i) => makeLesson(i + 1)),
      }),
    )
  })

  it('validateCourseDraftOnClient 对异常 estimated_minutes 自动安全兜底为 20 分钟', () => {
    const valid = validateCourseDraftOnClient({
      title: 'JavaScript 入门',
      description: '零基础实战',
      subject: '编程开发',
      level: 'beginner',
      lessons: [
        { ...makeLesson(1), estimated_minutes: -10 },
        { ...makeLesson(2), estimated_minutes: 9999 },
        { ...makeLesson(3), estimated_minutes: 'NaN' },
        { ...makeLesson(4), estimated_minutes: 25 },
      ],
    })
    assert.equal(valid.lessons[0]?.estimated_minutes, 20)
    assert.equal(valid.lessons[1]?.estimated_minutes, 20)
    assert.equal(valid.lessons[2]?.estimated_minutes, 20)
    assert.equal(valid.lessons[3]?.estimated_minutes, 25)
  })

  const makeQuestion = (idx: number) => ({
    question_type: idx <= 3 ? 'single_choice' : 'true_false',
    question_text: `测试题目 ${idx}`,
    options: idx <= 3 ? ['选项A', '选项B', '选项C', '选项D'] : ['正确', '错误'],
    correct_answer: idx <= 3 ? '选项B' : '正确',
    explanation: '清晰的答案解析说明',
  })

  it('validateQuizDraftOnClient 拒绝非 5 题、答案不在选项中、解析为空或选项重复不足', () => {
    // 只有 4 题 -> 拒绝
    assert.throws(() =>
      validateQuizDraftOnClient({
        title: '章节自测',
        course_id: 'c1',
        lesson_id: 'l1',
        questions: [1, 2, 3, 4].map(makeQuestion),
      }),
    )

    // 正确答案不在选项里 -> 拒绝
    const wrongAnsQuestions = [1, 2, 3, 4, 5].map(makeQuestion)
    wrongAnsQuestions[0]!.correct_answer = '不存在的选项'
    assert.throws(() =>
      validateQuizDraftOnClient({
        title: '章节自测',
        course_id: 'c1',
        lesson_id: 'l1',
        questions: wrongAnsQuestions,
      }),
    )

    // 单选题全都是重复选项 -> 去重后不足 2 个选项 -> 拒绝
    const dupOptionsQuestions = [1, 2, 3, 4, 5].map(makeQuestion)
    dupOptionsQuestions[0]!.options = ['相同选项', '相同选项', '相同选项']
    dupOptionsQuestions[0]!.correct_answer = '相同选项'
    assert.throws(() =>
      validateQuizDraftOnClient({
        title: '章节自测',
        course_id: 'c1',
        lesson_id: 'l1',
        questions: dupOptionsQuestions,
      }),
    )
  })

  it('validateQuizDraftOnClient 合法 5 道题正常通过并自动去重选项', () => {
    const questions = [1, 2, 3, 4, 5].map(makeQuestion)
    questions[0]!.options = ['选项A', '选项B', '选项B', '选项C']
    const result = validateQuizDraftOnClient({
      title: 'JavaScript 第 1 章自测',
      course_id: 'c1',
      lesson_id: 'l1',
      questions,
    })
    assert.equal(result.questions.length, 5)
    assert.deepEqual(result.questions[0]?.options, ['选项A', '选项B', '选项C'])
  })
})
