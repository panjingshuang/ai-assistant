<script setup lang="ts">
// 消息角色类型
interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

// 消息列表，页面加载时先显示一条欢迎语
const messages = ref<ChatMessage[]>([
  {
    role: 'assistant',
    content: '你好，我是 AI 助手，请输入你的问题。'
  }
])

// 输入框内容
const inputValue = ref('')

// 是否正在等待或接收模型回复
const isLoading = ref(false)

// 聊天列表容器，用于自动滚动到底部
const chatListRef = ref<HTMLElement | null>(null)

// 自动滚动到最新消息
async function scrollToBottom() {
  await nextTick()
  if (chatListRef.value) {
    chatListRef.value.scrollTo({
      top: chatListRef.value.scrollHeight
    })
  }
}

// 发送消息，并处理流式响应
async function sendMessage() {
  const text = inputValue.value.trim()

  // 空内容或加载中时不发送
  if (!text || isLoading.value) return

  // 1. 先把用户消息加入列表
  messages.value.push({
    role: 'user',
    content: text
  })

  // 2. 清空输入框，进入加载状态
  inputValue.value = ''
  isLoading.value = true

  // 3. 先创建一个空的 AI 消息，后续流式内容会实时追加到这里
  const assistantMessage = reactive<ChatMessage>({
    role: 'assistant',
    content: ''
  })
  messages.value.push(assistantMessage)

  try {
    // 4. 请求服务端流式接口
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        // 把当前对话历史一起发给模型，让模型可以理解上下文
        messages: messages.value
          .filter(item => item.content)
          .map(item => ({
            role: item.role,
            content: item.content
          }))
      })
    })

    // 5. 如果服务端返回错误，抛出异常，交给 catch 处理
    if (!response.ok) {
      const errorData = await response.json().catch(() => null)
      throw new Error(errorData?.message || '请求失败，请稍后重试')
    }

    // 6. 读取流式响应
    const reader = response.body?.getReader()

    if (!reader) {
      throw new Error('当前浏览器不支持流式读取')
    }

    const decoder = new TextDecoder()
    // SSE 数据可能被网络分包切开，所以要用 buffer 拼接
    let buffer = ''

    // 逐块读取流
    while (true) {
      const { done, value } = await reader.read()

      if (done) {
        break
      }

      // 把二进制数据解码成文本，并追加到缓冲区
      buffer += decoder.decode(value, { stream: true })

      // SSE 按行解析，每行形如：data: {...}
      const lines = buffer.split('\n')
      // 最后一行可能不完整，先留在 buffer 里，等下一块数据再处理
      buffer = lines.pop() ?? ''

      for (const line of lines) {
        const trimmedLine = line.trim()

        // 只处理 data: 开头的行
        if (!trimmedLine.startsWith('data:')) {
          continue
        }

        // 取出 data: 后面的 JSON 字符串
        const data = trimmedLine.slice(5).trim()

        // 流结束标记
        if (data === '[DONE]') {
          continue
        }

        try {
          const parsed = JSON.parse(data)
          const content = parsed.choices?.[0]?.delta?.content

          // 只有真正有内容时才追加，避免插入空字符串
          if (content) {
            assistantMessage.content += content
            await scrollToBottom()
          }
        } catch {
          // 忽略无法解析的行，避免因为单个异常导致整个流中断
        }
      }
    }

    // 8. 把 decoder 中可能残留的字符也读出来，避免最后一段内容丢失
    buffer += decoder.decode()

    // 7. 处理最后一段没有换行符结尾的数据
    if (buffer.trim().startsWith('data:')) {
      const data = buffer.trim().slice(5).trim()

      if (data !== '[DONE]') {
        try {
          const parsed = JSON.parse(data)
          const content = parsed.choices?.[0]?.delta?.content

          if (content) {
            assistantMessage.content += content
          }
        } catch {
          // 忽略最后一段解析失败的数据
        }
      }
    }
  } catch (error) {
    // 8. 出错时，在 AI 气泡里显示错误信息
    assistantMessage.content =
      error instanceof Error ? error.message : '请求失败，请稍后重试'
  } finally {
    // 9. 无论成功或失败，都结束加载状态
    isLoading.value = false
    await scrollToBottom()
  }
}
</script>

<template>
  <main class="chat-page">
    <h1 class="chat-title">AI 助手</h1>

    <!-- 消息列表 -->
    <section ref="chatListRef" class="chat-list" aria-live="polite">
      <article
        v-for="(message, index) in messages"
        :key="index"
        class="chat-message"
        :class="message.role"
      >
        <!-- 正在流式输出时，如果内容还是空，就显示加载提示 -->
        <p v-if="message.content">{{ message.content }}</p>
        <p v-else-if="isLoading" class="chat-loading">正在思考…</p>
      </article>
    </section>

    <!-- 输入区 -->
    <form class="chat-form" @submit.prevent="sendMessage">
      <input
        v-model="inputValue"
        type="text"
        placeholder="请输入你的问题"
        :disabled="isLoading"
        autocomplete="off"
      >

      <button
        type="submit"
        :disabled="isLoading || !inputValue.trim()"
      >
        发送
      </button>
    </form>
  </main>
</template>

<style scoped>
.chat-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
  width: 100%;
  max-width: 720px;
  height: 100vh;
  margin: 0 auto;
  padding: 24px;
  box-sizing: border-box;
}

.chat-title {
  margin: 0;
  font-size: 24px;
  font-weight: 700;
  color: #111827;
}

.chat-list {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  overflow-y: auto;
  background-color: #f9fafb;
  border: 1px solid #e5e7eb;
  border-radius: 12px;
}

.chat-message {
  display: flex;
  max-width: 80%;
  padding: 10px 14px;
  border-radius: 12px;
  font-size: 14px;
  line-height: 1.6;
  color: #111827;
  background-color: #ffffff;
  border: 1px solid #e5e7eb;
}

.chat-message.user {
  align-self: flex-end;
  color: #ffffff;
  background-color: #2563eb;
  border-color: #2563eb;
}

.chat-message.assistant {
  align-self: flex-start;
}

.chat-loading {
  margin: 0;
  font-size: 14px;
  color: #6b7280;
}

.chat-form {
  display: flex;
  gap: 12px;
}

.chat-form input {
  flex: 1;
  padding: 10px 14px;
  font-size: 14px;
  color: #111827;
  background-color: #ffffff;
  border: 1px solid #d1d5db;
  border-radius: 8px;
  outline: none;
}

.chat-form input:focus {
  border-color: #2563eb;
}

.chat-form button {
  padding: 10px 20px;
  font-size: 14px;
  color: #ffffff;
  background-color: #2563eb;
  border: none;
  border-radius: 8px;
  cursor: pointer;
}

.chat-form button:disabled {
  color: #9ca3af;
  background-color: #e5e7eb;
  cursor: not-allowed;
}
</style>
