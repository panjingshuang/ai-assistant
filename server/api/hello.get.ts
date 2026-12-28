// 最简单的 GET 接口，返回固定 JSON
export default defineEventHandler(() => {
  return { message: 'hello' }
})
