import mitt, { type EventType } from 'mitt'

interface EmitterEvents {
    'no-auth': void
    'need-login': void
    'api-error': string
    'cancel-interval': void
    'nprogress-reset': void
    'nprogress-start': { type: string, url: string }
    'nprogress-done': { type: string, url: string }
}

/** 满足 mitt 的 Record 约束，同时保留各事件载荷的具体类型 */
type EmitterEventsMap = EmitterEvents & Record<EventType, unknown>

const emitter = mitt<EmitterEventsMap>()

// 创建并暴露mitt
export default emitter

// 监听事件
// emitter.on('change-category', (categoryId) => { })

// 触发事件
// emitter.emit('change-category', 1)

// 清理事件
// emitter.all.clear()

// 移除事件
// emitter.off('change-category')
