import {
  createError,
  defineEventHandler,
  readBody,
  sendStream,
  setResponseHeaders
} from 'h3'

// 前端传过来的消息结构
interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

interface ChatRequestBody {
  messages: ChatMessage[]
}

// Wegent 网关的接口地址和模型名
const API_URL = 'https://ai.intra.weibo.com/api/v1/wegent/v1/chat/completions'
const MODEL_NAME = 'weibo-deepseek-v4.1-flash'

export default defineEventHandler(async (event) => {
  // 1. 读取前端提交的 messages
  const body = await readBody<ChatRequestBody>(event)
  const messages = body?.messages

  // 简单校验，避免空请求打到模型
  if (!Array.isArray(messages) || messages.length === 0) {
    throw createError({
      statusCode: 400,
      statusMessage: 'messages 不能为空'
    })
  }

  // 2. 只在服务端读取 API Key，前端永远拿不到这个值
  const apiKey = process.env.WEGENT_API_KEY

  if (!apiKey || apiKey === 'sk-xxxxxxxxxxxxxxxxxxxx') {
    throw createError({
      statusCode: 500,
      statusMessage: '请先在 .env 中配置 WEGENT_API_KEY'
    })
  }

  // 3. 把前端的消息转换成 Wegent 网关要求的 content 数组格式
  const gatewayMessages = messages.map(({ role, content }) => ({
    role,
    content: [
      {
        type: 'text',
        text: content
      }
    ]
  }))

  // 4. 请求 Wegent 网关，并开启流式输出
  const response = await fetch(API_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: MODEL_NAME,
      stream: true,
      messages: gatewayMessages
    })
  })

  // 5. 如果网关返回错误，这里直接转成 HTTP 错误给前端
  if (!response.ok) {
    const errorText = await response.text()
    console.error('Wegent API error:', errorText)

    throw createError({
      statusCode: response.status,
      statusMessage: `模型 API 请求失败: ${response.statusText}`
    })
  }

  // 6. 转发流式响应时，必须显式设置这些响应头
  const contentType = response.headers.get('content-type') || 'text/event-stream'

  setResponseHeaders(event, {
    'Content-Type': contentType,
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive'
  })

  // 7. 把网关返回的流原样转发给前端
  if (!response.body) {
    throw createError({
      statusCode: 500,
      statusMessage: '模型接口未返回流式内容'
    })
  }

  return sendStream(event, response.body)
})
