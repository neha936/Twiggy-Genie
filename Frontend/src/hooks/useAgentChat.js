import { useCallback, useMemo, useRef, useState } from 'react'
import { agentApi } from '../services/api'

export function useAgentChat({ onCartChanged, onOrderPlaced } = {}) {
  const [messages, setMessages] = useState([])
  const [conversationId, setConversationId] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [particleState, setParticleState] = useState('idle')
  const [pendingConfirmation, setPendingConfirmation] = useState(null)
  const idRef = useRef(0)
  const languageRef = useRef('auto')
  const nextId = () => `m${++idRef.current}`

  const sendMessage = useCallback(
    async (content, { confirm = false, language } = {}) => {
      const text = content?.trim()
      if (!text || loading) return
      if (language && language !== 'auto') languageRef.current = language
      setLoading(true)
      setError('')
      setParticleState('thinking')
      setMessages((prev) => [...prev, { id: nextId(), role: 'user', content: text, created_at: new Date().toISOString() }])
      try {
        const payload = { message: text }
        if (conversationId) payload.conversation_id = conversationId
        if (confirm) payload.confirm_order = true
        const preferred = language && language !== 'auto' ? language : languageRef.current
        if (preferred && preferred !== 'auto') payload.language = preferred
        const res = await agentApi.chat(payload)
        const toolCalls = (res.tool_calls || res.tool_summaries || []).map((tool) => ({
          tool: tool.name || tool.tool,
          status: tool.status,
          summary: tool.summary || '',
        }))
        const preview = res.confirmation
          ? { ...res.confirmation, items: res.confirmation.items || [] }
          : res.preview_order || null
        const needsConfirmation = res.requires_confirmation ?? res.needs_confirmation ?? false
        const assistant = {
          id: nextId(),
          role: 'assistant',
          content: res.reply || res.message || res.assistant_message || '',
          language: res.language || null,
          action_taken: res.action_taken || [],
          cart: res.cart || null,
          order: res.order || null,
          suggested_dishes: res.suggested_dishes || [],
          tool_summaries: toolCalls,
          preview_order: preview,
          needs_confirmation: needsConfirmation,
          created_at: new Date().toISOString(),
        }
        setMessages((prev) => [...prev, assistant])
        if (res.conversation_id) setConversationId(res.conversation_id)
        if (needsConfirmation && preview) setPendingConfirmation(preview)
        const placed = res.order?.id || toolCalls.some((t) => t.tool === 'place_order' && t.status !== 'error' && t.status !== 'failed')
        if (placed) {
          setPendingConfirmation(null)
          if (res.order?.id) onOrderPlaced?.(res.order)
        }
        onCartChanged?.()
        setParticleState('speaking')
        window.setTimeout(() => setParticleState('idle'), 900)
      } catch (err) {
        setError(err.message || 'Agent request failed')
        setParticleState('error')
        window.setTimeout(() => setParticleState('idle'), 1600)
      } finally {
        setLoading(false)
      }
    },
    [conversationId, loading, onCartChanged, onOrderPlaced],
  )

  const confirmOrder = useCallback(() => {
    if (!pendingConfirmation) return
    const total = pendingConfirmation.grand_total ?? pendingConfirmation.total
    sendMessage(`Confirm order for ₹${total ?? ''}`.trim(), { confirm: true, language: languageRef.current })
  }, [pendingConfirmation, sendMessage])

  const clearPending = useCallback(() => setPendingConfirmation(null), [])

  const reset = useCallback(() => {
    setMessages([])
    setConversationId(null)
    setPendingConfirmation(null)
    setError('')
    setParticleState('idle')
  }, [])

  return useMemo(
    () => ({ messages, conversationId, loading, error, particleState, pendingConfirmation, sendMessage, confirmOrder, clearPending, reset }),
    [messages, conversationId, loading, error, particleState, pendingConfirmation, sendMessage, confirmOrder, clearPending, reset],
  )
}
