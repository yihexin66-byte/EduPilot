import { requireSupabase } from '@/lib/supabase'
import type { Conversation, Message, MessageRole } from '@/types/models'

/** 获取当前已登录用户 ID */
async function getCurrentUserId(): Promise<string> {
  const client = requireSupabase()
  const { data, error } = await client.auth.getUser()
  if (error || !data.user) {
    throw new Error('登录状态已失效，请重新登录后再操作。')
  }
  return data.user.id
}

/**
 * 查询当前用户的全部历史对话会话（按创建时间倒序，受 RLS 自动隔离）
 */
export async function fetchConversations(): Promise<Conversation[]> {
  const client = requireSupabase()

  const { data, error } = await client
    .from('conversations')
    .select('id, user_id, course_id, title, created_at')
    .order('created_at', { ascending: false })

  if (error) {
    throw new Error(`加载历史会话失败：${error.message}`)
  }

  return (data ?? []) as Conversation[]
}

/**
 * 创建新的 AI 对话会话并写入 conversations 表
 */
export async function createConversation(params: {
  title?: string
  courseId?: string | null
}): Promise<Conversation> {
  const client = requireSupabase()
  const userId = await getCurrentUserId()

  const { data, error } = await client
    .from('conversations')
    .insert({
      user_id: userId,
      course_id: params.courseId || null,
      title: params.title?.trim() || '新建学习对话',
    })
    .select('id, user_id, course_id, title, created_at')
    .single<Conversation>()

  if (error || !data) {
    throw new Error(`创建新对话失败：${error?.message ?? '未知错误'}`)
  }

  return data
}

/**
 * 更新会话标题或关联课程上下文
 */
export async function updateConversation(
  conversationId: string,
  payload: { title?: string; course_id?: string | null },
): Promise<Conversation> {
  const client = requireSupabase()

  const updates: Record<string, unknown> = {}
  if (payload.title !== undefined) updates.title = payload.title.trim() || '新建学习对话'
  if (payload.course_id !== undefined) updates.course_id = payload.course_id || null

  const { data, error } = await client
    .from('conversations')
    .update(updates)
    .eq('id', conversationId)
    .select('id, user_id, course_id, title, created_at')
    .single<Conversation>()

  if (error || !data) {
    throw new Error(`更新对话信息失败：${error?.message ?? '未知错误'}`)
  }

  return data
}

/**
 * 删除整个会话（messages 表外键已设置 ON DELETE CASCADE，将自动清理该会话全部消息）
 */
export async function deleteConversation(conversationId: string): Promise<void> {
  const client = requireSupabase()
  const { error } = await client.from('conversations').delete().eq('id', conversationId)
  if (error) {
    throw new Error(`删除会话失败：${error.message}`)
  }
}

/**
 * 加载指定会话的全部历史消息（按时间升序排列）
 */
export async function fetchMessages(conversationId: string): Promise<Message[]> {
  const client = requireSupabase()

  const { data, error } = await client
    .from('messages')
    .select('id, conversation_id, user_id, role, content, created_at')
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: true })

  if (error) {
    throw new Error(`加载对话消息失败：${error.message}`)
  }

  return (data ?? []) as Message[]
}

/**
 * 保存一条新消息（user 或 assistant）到 PostgreSQL messages 表
 */
export async function createMessage(params: {
  conversationId: string
  role: MessageRole
  content: string
}): Promise<Message> {
  const client = requireSupabase()
  const userId = await getCurrentUserId()

  const { data, error } = await client
    .from('messages')
    .insert({
      conversation_id: params.conversationId,
      user_id: userId,
      role: params.role,
      content: params.content,
    })
    .select('id, conversation_id, user_id, role, content, created_at')
    .single<Message>()

  if (error || !data) {
    throw new Error(`保存消息失败：${error?.message ?? '未知错误'}`)
  }

  return data
}

/**
 * 清空指定会话下的全部消息（保留会话本身，方便用户重新开始提问）
 */
export async function clearConversationMessages(conversationId: string): Promise<void> {
  const client = requireSupabase()
  const { error } = await client
    .from('messages')
    .delete()
    .eq('conversation_id', conversationId)

  if (error) {
    throw new Error(`清空对话消息失败：${error.message}`)
  }
}
