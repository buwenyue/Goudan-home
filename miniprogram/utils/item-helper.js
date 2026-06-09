// 物品数据辅助工具 — 适配 purchaseRecords + usedQuantity 模型

/**
 * 计算物品的总数量、剩余数量、总花费
 * @param {Object} item - 原始物品数据
 * @returns {Object} { totalQty, remainingQty, usedQty, totalPrice, isDepleted }
 */
function calcItemStats(item) {
  const purchaseRecords = item.purchaseRecords || []
  let usedQty = parseFloat(item.usedQuantity) || 0

  let totalQty = 0
  let totalPrice = 0

  // Compute totals from purchase records
  // totalPrice counts all records regardless of invalid status
  // Invalid records only count their usedQty toward totalQty; unused portion is discarded
  for (const r of purchaseRecords) {
    totalPrice += parseFloat(r.totalPrice) || 0
    if (r.isInvalid) {
      totalQty += parseFloat(r.usedQty) || 0
    } else {
      totalQty += parseFloat(r.quantity) || 0
    }
  }

  // Backward compatibility: if purchaseRecords exist but none have usedQty,
  // treat global usedQuantity as distributed across records FIFO by expirationDate
  if (purchaseRecords.length > 0) {
    const hasBatchTracking = purchaseRecords.some(r => r.usedQty !== undefined && r.usedQty !== null)
    if (!hasBatchTracking && usedQty > 0) {
      const sorted = [...purchaseRecords].sort((a, b) => {
        const dateA = a.expirationDate || a.purchaseDate || '9999-12-31'
        const dateB = b.expirationDate || b.purchaseDate || '9999-12-31'
        return dateA.localeCompare(dateB)
      })
      let remainingToDistribute = usedQty
      for (const r of sorted) {
        const rQty = parseFloat(r.quantity) || 0
        const assign = Math.min(rQty, remainingToDistribute)
        r.usedQty = assign
        remainingToDistribute -= assign
        if (remainingToDistribute <= 0) break
      }
    } else if (hasBatchTracking) {
      usedQty = purchaseRecords.reduce((sum, r) => sum + (parseFloat(r.usedQty) || 0), 0)
    }
  } else {
    // No purchaseRecords: legacy item-level quantity model
    totalQty = parseFloat(item.quantity) || 0
    totalPrice = parseFloat(item.totalPrice) || 0
  }

  const remainingQty = Math.max(0, totalQty - usedQty)
  const isDepleted = item.isDepleted === true

  return { totalQty, remainingQty, usedQty, totalPrice, isDepleted }
}

/**
 * 为物品附加计算后的统计字段
 * @param {Object} item - 原始物品
 * @returns {Object} 附加了 _totalQty, _remainingQty, _usedQty, _totalPrice, _isDepleted 的物品
 */
function enrichItem(item) {
  const stats = calcItemStats(item)
  return {
    ...item,
    _totalQty: stats.totalQty,
    _remainingQty: stats.remainingQty,
    _usedQty: stats.usedQty,
    _totalPrice: stats.totalPrice,
    _isDepleted: stats.isDepleted
  }
}

/**
 * 生成操作日志条目
 * @param {string} type - 'add'|'purchase'|'use'|'edit'|'delete'
 * @param {string} desc - 描述
 * @param {number} quantity - 涉及的数量（可选）
 * @returns {Object} 日志条目
 */
function makeLog(type, desc, quantity) {
  return {
    type,
    desc,
    quantity: quantity !== undefined ? quantity : null,
    createTime: Date.now()
  }
}

/**
 * 创建一条购买记录
 * @param {Object} data - { quantity, unitPrice, totalPrice, purchaseDate, expirationDate, source, remark }
 * @returns {Object} 购买记录
 */
function makePurchaseRecord(data) {
  return {
    id: `pr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    quantity: parseFloat(data.quantity) || 0,
    usedQty: 0,
    unitPrice: data.unitPrice !== undefined && data.unitPrice !== null ? parseFloat(data.unitPrice) : null,
    totalPrice: data.totalPrice !== undefined && data.totalPrice !== null ? parseFloat(data.totalPrice) : null,
    purchaseDate: data.purchaseDate || null,
    expirationDate: data.expirationDate || null,
    source: data.source || null,
    creator: data.creator || null,
    remark: data.remark || '',
    createTime: Date.now()
  }
}

/**
 * 获取物品最早未消耗完的过期日期
 * @param {Object} item
 * @returns {string|null} YYYY-MM-DD
 */
function getEarliestExpirationDate(item) {
  const records = item.purchaseRecords || []
  if (records.length === 0) return item.expirationDate || null
  const dates = records
    .filter(r => {
      if (r.isInvalid) return false
      const rQty = parseFloat(r.quantity) || 0
      const rUsed = parseFloat(r.usedQty) || 0
      return r.expirationDate && rQty > rUsed
    })
    .map(r => r.expirationDate)
  if (dates.length === 0) return item.expirationDate || null
  return dates.sort()[0]
}

/**
 * 按过期日期优先消耗批次（FIFO by expiry）
 * @param {Array} purchaseRecords
 * @param {number} consumeQty
 * @param {string} unit
 * @returns {Object} { newRecords, actuallyConsumed, logs }
 */
function consumeFromBatches(purchaseRecords, consumeQty, unit = '件') {
  if (!consumeQty || consumeQty <= 0) {
    return { newRecords: purchaseRecords, actuallyConsumed: 0, logs: [] }
  }

  // Clone and attach original index for restoring order
  const indexed = purchaseRecords.map((r, idx) => ({ ...r, _originalIdx: idx }))
  const validRecords = indexed.filter(r => !r.isInvalid)
  const invalidRecords = indexed.filter(r => r.isInvalid)
  const sorted = validRecords.sort((a, b) => {
    const expA = a.expirationDate || '9999-12-31'
    const expB = b.expirationDate || '9999-12-31'
    if (expA !== expB) return expA.localeCompare(expB)
    const dateA = a.purchaseDate || '9999-12-31'
    const dateB = b.purchaseDate || '9999-12-31'
    return dateA.localeCompare(dateB)
  })

  let remaining = consumeQty
  const batchLogs = []

  for (const r of sorted) {
    if (remaining <= 0) break
    const rQty = parseFloat(r.quantity) || 0
    const rUsed = parseFloat(r.usedQty) || 0
    const rRem = Math.max(0, rQty - rUsed)
    if (rRem <= 0) continue

    const deduct = Math.min(rRem, remaining)
    r.usedQty = rUsed + deduct
    remaining -= deduct

    batchLogs.push(`从批次(${r.expirationDate || '无到期日'})消耗 ${deduct} ${unit}`)
  }

  // Restore original order (merge valid + invalid)
  const newRecords = [...sorted, ...invalidRecords].sort((a, b) => a._originalIdx - b._originalIdx).map(r => {
    const { _originalIdx, ...rest } = r
    return rest
  })

  const actuallyConsumed = consumeQty - remaining
  return { newRecords, actuallyConsumed, logs: batchLogs }
}

/**
 * 格式化日志类型为中文
 */
function logTypeName(type) {
  const map = {
    add: '添加物品',
    purchase: '补货记录',
    use: '使用记录',
    edit: '编辑物品',
    delete: '删除物品',
    purchase_invalid: '置为失效',
    purchase_restore: '恢复正常'
  }
  return map[type] || type
}

/**
 * 格式化时间戳为日期字符串
 */
function formatLogTime(ts) {
  if (!ts) return ''
  const d = new Date(ts)
  const pad = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

module.exports = {
  calcItemStats,
  enrichItem,
  makeLog,
  makePurchaseRecord,
  getEarliestExpirationDate,
  consumeFromBatches,
  logTypeName,
  formatLogTime
}
