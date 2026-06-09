const dbAPI = require('../../utils/db.js')
const { calcItemStats, enrichItem, makeLog, makePurchaseRecord, getEarliestExpirationDate, consumeFromBatches } = require('../../utils/item-helper.js')

function parsePurchaseText(text) {
  const unitList = ['包','袋','瓶','盒','个','件','kg','斤','升','L','ml','支','罐','桶','箱','双','套','把','张','条','根','块','片','粒','颗','杯','碗','盘','卷','提']
  const cnNumMap = { '一':1, '二':2, '两':2, '三':3, '四':4, '五':5, '六':6, '七':7, '八':8, '九':9, '十':10 }

  // 1. 去掉常见前缀（买/添加/送/给/拿/收到/囤等）
  let clean = text
    .replace(/^(买了|买|新增|添加|加|增加|补充|进货|别人送我|别人送|送我|送|给|拿来|收到|搞了|搞|囤了|囤|朋友送|朋友给我|老公买|老婆买)\s*/, '')
    .trim()

  // 2. 在整个文本中搜索 "数字/中文数字 + 量词"
  const unitPattern = unitList.join('|')
  const numUnitRegex = new RegExp(`(\\d+|[一二两三四五六七八九十]+)\\s*(${unitPattern})`)
  const match = clean.match(numUnitRegex)

  if (match) {
    const rawNum = match[1]
    const unit = match[2]
    const quantity = /^\d+$/.test(rawNum) ? parseInt(rawNum) : (cnNumMap[rawNum] || 1)

    const before = clean.substring(0, match.index).trim()
    const after = clean.substring(match.index + match[0].length).trim()

    if (after) {
      // "买了一包 盐" / "别人送我1包 盐"
      return { name: after, quantity, unit }
    } else if (before) {
      // "盐 买了1包"
      return { name: before, quantity, unit }
    }
    // 只有 "1包" 没有名称
    return { name: clean, quantity, unit }
  }

  // 3. 没有量词，尝试搜索纯数字
  const numMatch = clean.match(/(\d+)/)
  if (numMatch) {
    const quantity = parseInt(numMatch[1])
    const before = clean.substring(0, numMatch.index).trim()
    const after = clean.substring(numMatch.index + numMatch[0].length).trim()
    if (after) return { name: after, quantity, unit: '件' }
    if (before) return { name: before, quantity, unit: '件' }
  }

  // 4. 默认：整个文本作为名称
  return { name: clean || text, quantity: 1, unit: '件' }
}

const DEFAULT_CATEGORIES = [
  { name: '衣物', icon: '👕', color: '#e6f7ff' },
  { name: '药品', icon: '💊', color: '#fff1f0' },
  { name: '护肤品', icon: '🫧', color: '#f0f5ff' },
  { name: '厨房用品', icon: '🍳', color: '#fff7e6' },
  { name: '电子产品', icon: '💻', color: '#f9f0ff' }
]

const DEFAULT_LOCATIONS = [
  { name: '卧室', sort: 1 },
  { name: '客厅', sort: 2 },
  { name: '厨房', sort: 3 },
  { name: '杂物箱', sort: 4 }
]

function makeTestRecord(data) {
  return {
    id: `pr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    quantity: data.quantity || 0,
    usedQty: data.usedQty || 0,
    unitPrice: data.unitPrice !== undefined ? data.unitPrice : null,
    totalPrice: data.totalPrice !== undefined ? data.totalPrice : null,
    purchaseDate: data.purchaseDate || null,
    expirationDate: data.expirationDate || null,
    source: data.source || null,
    remark: data.remark || '',
    createTime: Date.now()
  }
}

const TEST_ITEMS = [
  {
    name: '羽绒服',
    categoryName: '衣物',
    locationName: '卧室',
    unit: '件',
    alertThreshold: 1,
    remark: '黑色长款，波司登',
    purchaseRecords: [{ quantity: 2, usedQty: 0, purchaseDate: '2024-11-15', totalPrice: 899 }],
    usedQuantity: 0
  },
  {
    name: '布洛芬缓释胶囊',
    categoryName: '药品',
    locationName: '客厅',
    unit: '盒',
    alertThreshold: 1,
    remark: '24粒装，发烧止痛用',
    purchaseRecords: [{ quantity: 1, usedQty: 0, purchaseDate: '2025-01-10', expirationDate: '2025-01-01', totalPrice: 28 }],
    usedQuantity: 0
  },
  {
    name: '生抽酱油',
    categoryName: '厨房用品',
    locationName: '厨房',
    unit: '瓶',
    alertThreshold: 1,
    remark: '海天金标，500ml',
    purchaseRecords: [{ quantity: 1, usedQty: 0, purchaseDate: '2025-05-20', expirationDate: '2026-08-23', totalPrice: 12 }],
    usedQuantity: 0
  },
  {
    name: '充电宝',
    categoryName: '电子产品',
    locationName: '杂物箱',
    unit: '个',
    alertThreshold: 1,
    remark: '小米20000mAh',
    purchaseRecords: [{ quantity: 2, usedQty: 0, purchaseDate: '2024-08-08', totalPrice: 99 }],
    usedQuantity: 0
  },
  {
    name: '洗面奶',
    categoryName: '护肤品',
    locationName: '卧室',
    unit: '瓶',
    alertThreshold: 2,
    remark: '氨基酸洁面，120g',
    purchaseRecords: [{ quantity: 3, usedQty: 2, purchaseDate: '2025-03-10', totalPrice: 158 }],
    usedQuantity: 2
  },
  {
    name: '大米',
    categoryName: '厨房用品',
    locationName: '厨房',
    unit: 'kg',
    alertThreshold: 2,
    remark: '五常稻花香',
    purchaseRecords: [{ quantity: 10, usedQty: 3, purchaseDate: '2025-04-01', totalPrice: 68 }],
    usedQuantity: 3
  },
  {
    name: '洗发水',
    categoryName: '护肤品',
    locationName: '卧室',
    unit: '瓶',
    alertThreshold: 1,
    remark: '控油去屑，750ml',
    purchaseRecords: [{ quantity: 2, usedQty: 2, purchaseDate: '2024-12-01', totalPrice: 45 }],
    usedQuantity: 2
  },
  {
    name: '电池',
    categoryName: '电子产品',
    locationName: '杂物箱',
    unit: '节',
    alertThreshold: 2,
    remark: '南孚5号碱性电池',
    purchaseRecords: [{ quantity: 8, usedQty: 1, purchaseDate: '2025-02-20', totalPrice: 24 }],
    usedQuantity: 1
  },
  {
    name: '纯牛奶',
    categoryName: '药品',
    locationName: '客厅',
    unit: '盒',
    alertThreshold: 3,
    remark: '全脂250ml，整箱',
    purchaseRecords: [{ quantity: 6, usedQty: 0, purchaseDate: '2025-01-01', expirationDate: '2025-01-01', totalPrice: 72 }],
    usedQuantity: 0
  },
  {
    name: '口罩',
    categoryName: '药品',
    locationName: '客厅',
    unit: '包',
    alertThreshold: 3,
    remark: 'N95，独立包装',
    purchaseRecords: [{ quantity: 5, usedQty: 4, purchaseDate: '2025-06-01', totalPrice: 35 }],
    usedQuantity: 4
  }
]

Page({
  data: {
    items: [],
    keyword: '',
    categories: [],
    locationOptions: [{ _id: '', name: '全部' }],
    activeCategory: '',
    locationIndex: 0,
    locationFilter: '',
    locationFilterName: '',
    filterExpired: false,
    filterLowStock: false,
    filterDepleted: false,
    touchStartX: 0,
    touchStartY: 0,
    startTranslateX: 0,
    showAddPanel: false,
    showAIPanel: false,
    aiMessages: [{ type: 'ai', text: '您可以对我说"盐用完了"' }],
    aiInput: '',
    showDeleteModal: false,
    deleteItem: {},
    deleteActionText: '删除',
    isRecording: false,
    showQuickUseModal: false,
    quickUseItem: {},
    quickUseQty: '',
    showStickyFilter: false,
    showBackToTop: false,
    pageHeight: 0
  },

  onLoad() {
    this.swipeState = { isSwiping: false }
    const sys = wx.getSystemInfoSync()
    this.setData({ pageHeight: sys.windowHeight })
    this.initRecorder()
  },

  onPageScroll(e) {
    const threshold = (this.data.pageHeight || 600) * 0.5
    const show = e.scrollTop > threshold
    if (show !== this.data.showStickyFilter) {
      this.setData({ showStickyFilter: show, showBackToTop: show })
    }
  },

  backToTop() {
    wx.pageScrollTo({ scrollTop: 0, duration: 300 })
  },

  async onShow() {
    await this.initCategories()
    await this.initLocations()
    await this.loadItems()
    if (this.data.items.length === 0) {
      await this.seedTestItems()
      await this.loadItems()
    }
  },

  onHide() {
    this.setData({
      showAddPanel: false,
      showAIPanel: false,
      showDeleteModal: false,
      showQuickUseModal: false,
      isRecording: false
    })
    if (this.recorder && this.data.isRecording) {
      try { this.recorder.stop() } catch (e) {}
    }
  },

  async initCategories() {
    try {
      let res = await dbAPI.getCategories()
      const seen = new Set()
      const unique = []
      for (const cat of res.data) {
        if (!seen.has(cat.name)) {
          seen.add(cat.name)
          unique.push(cat)
        }
      }
      res.data = unique

      if (res.data.length === 0) {
        for (const cat of DEFAULT_CATEGORIES) {
          await dbAPI.addCategory({ ...cat, sort: Date.now() })
        }
        res = await dbAPI.getCategories()
      }
      this.setData({ categories: res.data })
    } catch (e) {
      console.error('初始化分类失败', e)
      this.setData({ categories: DEFAULT_CATEGORIES })
    }
  },

  async initLocations() {
    try {
      const res = await dbAPI.getLocations()
      const existingNames = new Set(res.data.map(l => l.name))
      for (const loc of DEFAULT_LOCATIONS) {
        if (!existingNames.has(loc.name)) {
          await dbAPI.addLocation({ ...loc })
        }
      }
      const finalRes = await dbAPI.getLocations()
      this.setData({
        locationOptions: [{ _id: '', name: '全部' }, ...finalRes.data]
      })
    } catch (e) {
      console.error('加载位置失败', e)
    }
  },

  async loadItems() {
    wx.showLoading({ title: '加载中' })
    try {
      const where = {}
      if (this.data.activeCategory) where.categoryId = this.data.activeCategory
      if (this.data.locationFilter) where.locationId = this.data.locationFilter

      const res = await dbAPI.getItems(where)
      const categories = this.data.categories
      const locations = this.data.locationOptions

      let items = res.data.map(item => {
        const cat = categories.find(c => c._id === item.categoryId)
        const loc = locations.find(l => l._id === item.locationId)
        let expirationStatus = ''
        const earliestExp = getEarliestExpirationDate(item)
        if (earliestExp) {
          const today = new Date(); today.setHours(0, 0, 0, 0)
          const exp = new Date(earliestExp); exp.setHours(0, 0, 0, 0)
          const diff = Math.round((exp - today) / (24 * 60 * 60 * 1000))
          if (diff < 0) expirationStatus = 'expired'
          else if (diff <= 7) expirationStatus = 'near'
        }
        const enriched = enrichItem(item)
        return {
          ...item,
          categoryName: cat ? cat.name : '',
          categoryIcon: cat ? (cat.icon || '📦') : '',
          categoryColor: cat ? cat.color : '',
          locationName: item.locationName || (loc ? loc.name : ''),
          expirationStatus,
          translateX: 0,
          transition: '',
          _remainingQty: enriched._remainingQty,
          _totalQty: enriched._totalQty,
          _usedQty: enriched._usedQty,
          _isDepleted: enriched._isDepleted
        }
      })

      if (this.data.filterExpired) {
        items = items.filter(i => i.expirationStatus === 'expired' || i.expirationStatus === 'near')
      }
      if (this.data.filterLowStock) {
        items = items.filter(i => i.alertThreshold && i._remainingQty <= i.alertThreshold)
      }
      if (this.data.filterDepleted) {
        items = items.filter(i => i._isDepleted)
      }

      // 按状态排序：库存不足 → 使用中 → 已用完
      items.sort((a, b) => {
        const getPriority = (item) => {
          if (item.alertThreshold && item._remainingQty <= item.alertThreshold && item._remainingQty > 0) return 0
          if (item._isDepleted) return 2
          return 1
        }
        return getPriority(a) - getPriority(b)
      })

      this.setData({ items })
    } catch (e) {
      console.error('加载物品失败', e)
      wx.showToast({ title: '加载失败', icon: 'none' })
    } finally {
      wx.hideLoading()
    }
  },

  async seedTestItems() {
    try {
      const cats = this.data.categories
      const locs = this.data.locationOptions.slice(1) // 去掉"全部"

      for (const t of TEST_ITEMS) {
        const cat = cats.find(c => c.name === t.categoryName)
        const loc = locs.find(l => l.name === t.locationName)
        if (!cat || !loc) continue

        // 删除同名旧数据（避免格式不兼容）
        const exist = await dbAPI.db.collection('items').where({ name: t.name }).get()
        for (const old of exist.data) {
          await dbAPI.db.collection('items').doc(old._id).remove()
        }

        const purchaseRecords = (t.purchaseRecords || []).map(r => makeTestRecord(r))
        const data = {
          name: t.name,
          categoryId: cat._id,
          locationId: loc._id,
          locationName: loc.name,
          unit: t.unit,
          alertThreshold: t.alertThreshold || null,
          remark: t.remark || '',
          images: [],
          isDepleted: t.usedQuantity >= (purchaseRecords.reduce((s, r) => s + r.quantity, 0)),
          usedQuantity: t.usedQuantity || 0,
          purchaseRecords,
          createTime: dbAPI.db.serverDate(),
          updateTime: dbAPI.db.serverDate()
        }

        await dbAPI.db.collection('items').add({ data })
      }
    } catch (e) {
      console.error('插入测试数据失败', e)
    }
  },

  onInput(e) {
    this.setData({ keyword: e.detail.value })
  },

  async onSearch() {
    const keyword = this.data.keyword.trim()
    if (!keyword) {
      this.loadItems()
      return
    }
    wx.showLoading({ title: '搜索中' })
    try {
      const res = await dbAPI.searchItems(keyword)
      const categories = this.data.categories
      const locations = this.data.locationOptions
      const items = res.data.map(item => {
        const cat = categories.find(c => c._id === item.categoryId)
        const loc = locations.find(l => l._id === item.locationId)
        let expirationStatus = ''
        const earliestExp = getEarliestExpirationDate(item)
        if (earliestExp) {
          const today = new Date(); today.setHours(0, 0, 0, 0)
          const exp = new Date(earliestExp); exp.setHours(0, 0, 0, 0)
          const diff = Math.round((exp - today) / (24 * 60 * 60 * 1000))
          if (diff < 0) expirationStatus = 'expired'
          else if (diff <= 7) expirationStatus = 'near'
        }
        const enriched = enrichItem(item)
        return { ...item, categoryName: cat ? cat.name : '', categoryIcon: cat ? cat.icon : '', categoryColor: cat ? cat.color : '', locationName: loc ? loc.name : '', expirationStatus, translateX: 0, transition: '', _remainingQty: enriched._remainingQty, _totalQty: enriched._totalQty, _usedQty: enriched._usedQty, _isDepleted: enriched._isDepleted }
      })
      // 按状态排序：库存不足 → 使用中 → 已用完
      items.sort((a, b) => {
        const getPriority = (item) => {
          if (item.alertThreshold && item._remainingQty <= item.alertThreshold && item._remainingQty > 0) return 0
          if (item._isDepleted) return 2
          return 1
        }
        return getPriority(a) - getPriority(b)
      })

      this.setData({ items })
    } catch (e) {
      wx.showToast({ title: '搜索失败', icon: 'none' })
    } finally {
      wx.hideLoading()
    }
  },

  filterByCategory(e) {
    const id = e.currentTarget.dataset.id
    this.setData({ activeCategory: id })
    this.loadItems()
  },

  onLocationChange(e) {
    const index = e.detail.value
    const item = this.data.locationOptions[index]
    this.setData({
      locationIndex: index,
      locationFilter: item._id,
      locationFilterName: item._id ? item.name : ''
    })
    this.loadItems()
  },

  toggleFilterExpired() {
    this.setData({ filterExpired: !this.data.filterExpired })
    this.loadItems()
  },

  toggleFilterLowStock() {
    this.setData({ filterLowStock: !this.data.filterLowStock })
    this.loadItems()
  },

  toggleFilterDepleted() {
    this.setData({ filterDepleted: !this.data.filterDepleted })
    this.loadItems()
  },

  goToAdd() {
    this.setData({ showAddPanel: false })
    wx.navigateTo({ url: '/pages/addItem/addItem' })
  },

  goToDetail(e) {
    if (this.swipeState.isSwiping) return
    const index = parseInt(e.currentTarget.dataset.index)
    const item = this.data.items[index]
    if (item && item.translateX < 0) {
      const items = [...this.data.items]
      items[index] = { ...items[index], translateX: 0, transition: 'transform 0.3s ease' }
      this.setData({ items })
      return
    }
    const id = e.currentTarget.dataset.id
    wx.navigateTo({ url: `/pages/itemDetail/itemDetail?id=${id}` })
  },

  onTouchStart(e) {
    const index = e.currentTarget.dataset.index
    const touch = e.touches[0]
    const items = this.data.items.map((item, i) => ({
      ...item,
      transition: i !== index && item.translateX < 0 ? 'transform 0.3s ease' : 'none',
      translateX: i !== index && item.translateX < 0 ? 0 : item.translateX
    }))
    this.setData({
      touchStartX: touch.clientX,
      touchStartY: touch.clientY,
      startTranslateX: items[index] ? (items[index].translateX || 0) : 0,
      items
    })
    this.swipeState.isSwiping = false
  },

  onTouchMove(e) {
    const index = e.currentTarget.dataset.index
    const touch = e.touches[0]
    const dx = touch.clientX - this.data.touchStartX
    const dy = touch.clientY - this.data.touchStartY
    if (Math.abs(dy) > Math.abs(dx)) return
    if (Math.abs(dx) > 5) this.swipeState.isSwiping = true
    const maxSwipe = -240
    let translateX = this.data.startTranslateX + dx
    translateX = Math.max(maxSwipe, Math.min(0, translateX))
    const items = [...this.data.items]
    items[index] = { ...items[index], translateX }
    this.setData({ items })
  },

  onTouchEnd(e) {
    const index = e.currentTarget.dataset.index
    const item = this.data.items[index]
    const maxSwipe = -240
    const threshold = -80
    let translateX = item.translateX < threshold ? maxSwipe : 0
    const items = [...this.data.items]
    items[index] = { ...items[index], translateX, transition: 'transform 0.3s ease' }
    this.setData({ items })
    setTimeout(() => { this.swipeState.isSwiping = false }, 100)
  },

  onEdit(e) {
    const id = e.currentTarget.dataset.id
    wx.navigateTo({ url: `/pages/addItem/addItem?id=${id}` })
  },

  openAddPanel() {
    this.setData({ showAddPanel: true })
  },

  closeAddPanel() {
    this.setData({ showAddPanel: false })
  },

  onVoiceInput() {
    this.setData({ showAddPanel: false, showAIPanel: true })
  },
  openAIPanel() {
    this.setData({ showAIPanel: true })
  },

  closeAIPanel() {
    this.setData({ showAIPanel: false })
  },

  onAIInput(e) {
    this.setData({ aiInput: e.detail.value })
  },

  async sendAICommand(text) {
    const commandText = (typeof text === 'string' ? text : this.data.aiInput || '').trim()
    console.log('[sendAICommand] commandText=', commandText, 'aiInput=', this.data.aiInput)
    if (!commandText) return
    const msgs = [...this.data.aiMessages, { type: 'user', text: commandText }]
    console.log('[sendAICommand] msgs=', msgs)
    this.setData({ aiMessages: msgs, aiInput: '' })
    console.log('[sendAICommand] setData done')
    await this.processAICommand(commandText, msgs)
    console.log('[sendAICommand] processAICommand done')
  },

  // ===== AI 辅助方法 =====
  localParse(text) {
    let intent = ''
    let quantity = 1
    let unit = '件'
    let itemName = ''

    const numMatch = text.match(/(\d+)/)
    if (numMatch) quantity = parseInt(numMatch[1])

    if (/买了|买|新增|添加|加|增加|补充|进货|抽到|抽中|中奖|得到|获得|赢到|兑换|积分换|别人送我|别人送|送我|送|朋友送|收到|拿来|搞到|囤/.test(text)) {
      intent = 'purchase'
    } else if (/吃完|喝完|用完|用光|没了|少|减|减少|消耗|吃掉|喝掉|用掉/.test(text)) {
      intent = 'use'
    } else if (/删除|扔掉|丢掉|清空|移除/.test(text)) {
      intent = 'delete'
    } else if (/还剩|剩多少|查|查询|找|看看/.test(text)) {
      intent = 'query'
    }

    // 用 parsePurchaseText 提取名称和单位
    const p = parsePurchaseText(text)
    itemName = p.name
    if (p.quantity > 1 || p.unit !== '件') {
      quantity = p.quantity
      unit = p.unit
    }

    return { intent, itemName, quantity, unit }
  },

  findBestMatch(items, searchText) {
    if (!searchText) return null
    let bestMatch = null
    let bestLen = 0
    const lower = searchText.toLowerCase()
    for (const item of items) {
      const name = item && item.name
      if (!name) continue
      if (lower.includes(name.toLowerCase()) || searchText.includes(name)) {
        if (name.length > bestLen) {
          bestLen = name.length
          bestMatch = item
        }
      }
    }
    if (!bestMatch) {
      const cleanText = lower.replace(/(买|吃了|用完|用光|没了|喝完|喝光|扔掉|丢了|新增|添加|加|减|减少|删除)/g, '').trim()
      for (const item of items) {
        const name = item && item.name
        if (!name) continue
        if (cleanText.includes(name.toLowerCase()) || cleanText.includes(name)) {
          if (name.length > bestLen) {
            bestLen = name.length
            bestMatch = item
          }
        }
      }
    }
    return bestMatch
  },

  showAIConfirmModal({ title, fields, onConfirm }) {
    const fieldLines = fields.map(f => `${f.label}：${f.value}`).join('\n')
    wx.showModal({
      title,
      content: fieldLines,
      confirmText: '确认',
      cancelText: '取消',
      confirmColor: '#D9665B',
      success: (res) => {
        if (res.confirm) {
          onConfirm.call(this)
        }
      }
    })
  },

  async callAIParse(text) {
    return new Promise((resolve) => {
      wx.cloud.callFunction({
        name: 'aiParse',
        data: { text },
        success: (res) => {
          console.log('[callAIParse] res=', res.result)
          if (res.result && res.result.success && res.result.data) {
            resolve({ ok: true, data: res.result.data })
          } else {
            resolve({ ok: false, error: (res.result && res.result.error) || '解析失败' })
          }
        },
        fail: (err) => {
          console.error('[callAIParse] fail', err)
          resolve({ ok: false, error: err.errMsg || '云函数调用失败' })
        }
      })
      // 本地兜底超时
      setTimeout(() => resolve({ ok: false, error: '云函数调用超时' }), 12000)
    })
  },

  async processAICommand(text, baseMsgs) {
    console.log('[processAICommand] text=', text, 'items.length=', (this.data.items || []).length)
    try {
    const items = this.data.items || []
    let parsed = null
    let bestMatch = null

    // ===== 阶段1：优先 DeepSeek =====
    try {
      console.log('[processAICommand] calling deepseek...')
      const parseRes = await this.callAIParse(text)
      if (parseRes.ok && parseRes.data) {
        const aiResult = parseRes.data
        console.log('[processAICommand] aiResult=', aiResult)
        parsed = {
          intent: aiResult.intent || '',
          itemName: aiResult.itemName || '',
          quantity: parseInt(aiResult.quantity) || 1,
          unit: aiResult.unit || '件',
          source: aiResult.source || null,
          purchaseDate: aiResult.purchaseDate || null,
          expirationDate: aiResult.expirationDate || null
        }
        bestMatch = this.findBestMatch(items, parsed.itemName || text)
      } else {
        console.log('[processAICommand] deepseek returned not ok', parseRes.error)
      }
    } catch (e) {
      console.log('[processAICommand] ai parse failed', e)
    }

    // ===== 阶段2：DeepSeek 失败/无效时，本地正则兜底 =====
    if (!parsed || !parsed.intent) {
      parsed = this.localParse(text)
      console.log('[processAICommand] local fallback parsed=', parsed)
      bestMatch = this.findBestMatch(items, parsed.itemName || text)
    }

    // 最终兜底
    if (!parsed.intent) {
      parsed.intent = (parsed.quantity > 1 || parsed.unit !== '件') ? 'purchase' : 'use'
    }
    if (!parsed.itemName) {
      parsed.itemName = text.trim()
    }

    console.log('[processAICommand] final parsed=', parsed, 'bestMatch=', bestMatch ? bestMatch.name : null)

    // ===== 查询意图：直接回复 =====
    if (parsed.intent === 'query') {
      if (!bestMatch) {
        this.setData({
          aiMessages: [...baseMsgs, { type: 'ai', text: '抱歉，没找到对应的物品。' }]
        })
        return
      }
      const stats = calcItemStats(bestMatch)
      this.setData({
        aiMessages: [...baseMsgs, { type: 'ai', text: `「${bestMatch.name}」当前剩余 ${stats.remainingQty} ${bestMatch.unit || '件'}，总数量 ${stats.totalQty} ${bestMatch.unit || '件'}。` }]
      })
      return
    }

    // ===== 无匹配物品 =====
    if (!bestMatch) {
      if (parsed.intent === 'purchase') {
        this.showAIConfirmModal({
          title: '确认新增物品',
          fields: [
            { label: '物品名称', value: parsed.itemName },
            { label: '数量', value: parsed.quantity + ' ' + parsed.unit },
            { label: '操作', value: '新增' }
          ],
          async onConfirm() {
            await this.executeAIAddItem(parsed, baseMsgs)
          }
        })
      } else {
        this.setData({
          aiMessages: [...baseMsgs, { type: 'ai', text: '抱歉，没找到对应的物品。请确认物品名称是否正确，或者先添加该物品。' }]
        })
      }
      return
    }

    // ===== 有匹配物品 =====
    const stats = calcItemStats(bestMatch)

    if (parsed.intent === 'purchase') {
      this.showAIConfirmModal({
        title: '确认补货',
        fields: [
          { label: '物品名称', value: bestMatch.name },
          { label: '补货数量', value: parsed.quantity + ' ' + (bestMatch.unit || '件') },
          { label: '当前剩余', value: stats.remainingQty + ' ' + (bestMatch.unit || '件') },
          { label: '操作', value: '补货' }
        ],
        async onConfirm() {
          await this.executeAIPurchase(bestMatch, parsed.quantity, baseMsgs)
        }
      })
    } else if (parsed.intent === 'use') {
      if (stats.remainingQty < parsed.quantity) {
        this.setData({
          aiMessages: [...baseMsgs, { type: 'ai', text: `「${bestMatch.name}」剩余数量不足（剩余 ${stats.remainingQty}，需使用 ${parsed.quantity}）。` }]
        })
        return
      }
      this.showAIConfirmModal({
        title: '确认使用',
        fields: [
          { label: '物品名称', value: bestMatch.name },
          { label: '使用数量', value: parsed.quantity + ' ' + (bestMatch.unit || '件') },
          { label: '当前剩余', value: stats.remainingQty + ' ' + (bestMatch.unit || '件') },
          { label: '使用后剩余', value: (stats.remainingQty - parsed.quantity) + ' ' + (bestMatch.unit || '件') },
          { label: '操作', value: '使用' }
        ],
        async onConfirm() {
          await this.executeAIUse(bestMatch, parsed.quantity, baseMsgs)
        }
      })
    } else if (parsed.intent === 'delete') {
      this.showAIConfirmModal({
        title: '确认删除',
        fields: [
          { label: '物品名称', value: bestMatch.name },
          { label: '当前剩余', value: stats.remainingQty + ' ' + (bestMatch.unit || '件') },
          { label: '操作', value: '删除（不可恢复）' }
        ],
        async onConfirm() {
          await this.executeAIDelete(bestMatch, baseMsgs)
        }
      })
    }
    } catch (err) {
      console.error('[AI] processAICommand error', err)
      this.setData({
        aiMessages: [...baseMsgs, { type: 'ai', text: `处理出错：${err.message || '未知错误'}` }]
      })
    }
  },

  async executeAIPurchase(bestMatch, changeAmount, baseMsgs) {
    const itemName = bestMatch.name
    const stats = calcItemStats(bestMatch)
    const record = makePurchaseRecord({ quantity: changeAmount, purchaseDate: this.todayStr() })
    const newRecords = [...(bestMatch.purchaseRecords || []), record]
    const newTotal = stats.totalQty + changeAmount
    wx.showLoading({ title: '处理中' })
    try {
      const logs = bestMatch.logs || []
      logs.push(makeLog('purchase', `购买了 ${changeAmount} ${bestMatch.unit || '件'}`, changeAmount))
      await dbAPI.db.collection('items').doc(bestMatch._id).update({
        data: {
          purchaseRecords: newRecords,
          logs,
          updateTime: dbAPI.db.serverDate()
        }
      })
      this.setData({
        aiMessages: [...baseMsgs, { type: 'ai', text: `已记录「${itemName}」补货 ${changeAmount} ${bestMatch.unit || '件'}，总数量变为 ${newTotal}` }]
      })
      this.loadItems()
    } catch (e) {
      this.setData({ aiMessages: [...baseMsgs, { type: 'ai', text: '操作失败，请重试。' }] })
    } finally {
      wx.hideLoading()
    }
  },

  async executeAIUse(bestMatch, changeAmount, baseMsgs) {
    const itemName = bestMatch.name
    const stats = calcItemStats(bestMatch)
    wx.showLoading({ title: '处理中' })
    try {
      const purchaseRecords = bestMatch.purchaseRecords || []
      const { newRecords, actuallyConsumed } = consumeFromBatches(purchaseRecords, changeAmount, bestMatch.unit)
      const newUsedQuantity = newRecords.reduce((sum, r) => sum + (parseFloat(r.usedQty) || 0), 0)
      const newRemaining = stats.totalQty - newUsedQuantity
      const logs = bestMatch.logs || []
      logs.push(makeLog('use', `使用了 ${actuallyConsumed} ${bestMatch.unit || '件'}`, actuallyConsumed))
      await dbAPI.db.collection('items').doc(bestMatch._id).update({
        data: {
          purchaseRecords: newRecords,
          usedQuantity: newUsedQuantity,
          logs,
          updateTime: dbAPI.db.serverDate()
        }
      })
      this.setData({
        aiMessages: [...baseMsgs, { type: 'ai', text: `已记录「${itemName}」使用 ${actuallyConsumed} ${bestMatch.unit || '件'}，剩余 ${newRemaining} ${bestMatch.unit || '件'}。` }]
      })
      this.loadItems()
    } catch (e) {
      this.setData({ aiMessages: [...baseMsgs, { type: 'ai', text: '操作失败，请重试。' }] })
    } finally {
      wx.hideLoading()
    }
  },

  async executeAIDelete(bestMatch, baseMsgs) {
    const itemName = bestMatch.name
    wx.showLoading({ title: '删除中' })
    try {
      const images = bestMatch.images || []
      for (const fileID of images) { try { await dbAPI.deleteImage(fileID) } catch (e) {} }
      await dbAPI.deleteItem(bestMatch._id)
      this.setData({
        aiMessages: [...baseMsgs, { type: 'ai', text: `「${itemName}」已删除。` }]
      })
      this.loadItems()
    } catch (e) {
      this.setData({ aiMessages: [...baseMsgs, { type: 'ai', text: '删除失败，请重试。' }] })
    } finally {
      wx.hideLoading()
    }
  },

  async executeAIAddItem(parsed, baseMsgs) {
    wx.showLoading({ title: '保存中' })
    try {
      const userInfo = wx.getStorageSync('userInfo') || {}
      const record = makePurchaseRecord({
        quantity: parsed.quantity,
        purchaseDate: parsed.purchaseDate || this.todayStr(),
        expirationDate: parsed.expirationDate || null,
        source: parsed.source || null,
        creator: userInfo.nickName || ''
      })
      const logs = [makeLog('add', `新增物品 ${parsed.itemName}，数量 ${parsed.quantity} ${parsed.unit}`, parsed.quantity)]
      await dbAPI.addItem({
        name: parsed.itemName,
        unit: parsed.unit,
        quantity: parsed.quantity,
        purchaseRecords: [record],
        logs,
        images: []
      })
      this.setData({
        aiMessages: [...baseMsgs, { type: 'ai', text: `已新增物品「${parsed.itemName}」（${parsed.quantity} ${parsed.unit}）` }]
      })
      this.loadItems()
    } catch (e) {
      console.error('[AI] executeAIAddItem error', e)
      this.setData({ aiMessages: [...baseMsgs, { type: 'ai', text: '新增失败，请重试。' }] })
    } finally {
      wx.hideLoading()
    }
  },

  todayStr() {
    const d = new Date()
    const pad = n => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
  },

  closeDeleteModal() {
    this.setData({ showDeleteModal: false, deleteItem: {} })
  },

  async confirmDeleteAction() {
    const item = this.data.deleteItem
    if (!item._id) return
    wx.showLoading({ title: '处理中' })
    try {
      if (item.newQuantity !== undefined && item.newQuantity > 0) {
        // 只是减少数量
        await dbAPI.db.collection('items').doc(item._id).update({
          data: { quantity: item.newQuantity, updateTime: dbAPI.db.serverDate() }
        })
        wx.showToast({ title: '数量已更新', icon: 'success' })
      } else {
        // 删除
        await dbAPI.deleteItem(item._id)
        wx.showToast({ title: '已删除', icon: 'success' })
      }
      this.setData({ showDeleteModal: false, deleteItem: {} })
      this.loadItems()
    } catch (err) {
      wx.showToast({ title: '操作失败', icon: 'none' })
    } finally {
      wx.hideLoading()
    }
  },

  // ---------- 快捷使用 ----------
  openQuickUse(e) {
    const id = e.currentTarget.dataset.id
    const item = this.data.items.find(i => i._id === id)
    if (!item) return
    this.setData({
      showQuickUseModal: true,
      quickUseItem: item,
      quickUseQty: ''
    })
  },

  closeQuickUse() {
    this.setData({ showQuickUseModal: false, quickUseItem: {}, quickUseQty: '' })
  },

  onQuickUseQtyInput(e) {
    this.setData({ quickUseQty: e.detail.value })
  },

  setQuickUseQty(e) {
    const qty = parseFloat(e.currentTarget.dataset.qty)
    this.setData({ quickUseQty: qty })
  },

  async confirmQuickUse() {
    const item = this.data.quickUseItem
    const qty = parseFloat(this.data.quickUseQty) || 1
    if (!item._id || qty <= 0) {
      this.closeQuickUse()
      return
    }
    const stats = calcItemStats(item)
    if (stats.remainingQty < qty) {
      wx.showToast({ title: '使用数量不能超过剩余数量', icon: 'none' })
      return
    }
    wx.showLoading({ title: '处理中' })
    try {
      const purchaseRecords = item.purchaseRecords || []
      const { newRecords, actuallyConsumed } = consumeFromBatches(purchaseRecords, qty, item.unit)
      if (actuallyConsumed <= 0) {
        wx.showToast({ title: '消耗失败', icon: 'none' })
        return
      }
      const newUsedQuantity = newRecords.reduce((sum, r) => sum + (parseFloat(r.usedQty) || 0), 0)
      const logs = item.logs || []
      logs.push(makeLog('use', `使用了 ${actuallyConsumed} ${item.unit || '件'}`, actuallyConsumed))
      await dbAPI.db.collection('items').doc(item._id).update({
        data: {
          purchaseRecords: newRecords,
          usedQuantity: newUsedQuantity,
          logs,
          updateTime: dbAPI.db.serverDate()
        }
      })
      wx.showToast({ title: '已记录使用', icon: 'success' })
      this.closeQuickUse()
      this.loadItems()
    } catch (err) {
      wx.showToast({ title: '操作失败', icon: 'none' })
    } finally {
      wx.hideLoading()
    }
  },

  async onQuickDepleted() {
    const item = this.data.quickUseItem
    if (!item._id) return
    const stats = calcItemStats(item)
    const remaining = stats.remainingQty
    wx.showModal({
      title: '确认标记已用完？',
      content: `${item.name}\n剩余数量：${remaining} ${item.unit || '件'}\n\n确认后剩余数量将变为 0，该物品会被移入「已用完」。`,
      confirmColor: '#ff4d4f',
      success: async (res) => {
        if (res.confirm) {
          wx.showLoading({ title: '处理中' })
          try {
            const purchaseRecords = item.purchaseRecords || []
            const { newRecords } = consumeFromBatches(purchaseRecords, remaining, item.unit)
            const newUsedQuantity = newRecords.reduce((sum, r) => sum + (parseFloat(r.usedQty) || 0), 0)
            const logs = item.logs || []
            logs.push(makeLog('use', `标记已用完，使用了 ${remaining} ${item.unit || '件'}`, remaining))
            await dbAPI.db.collection('items').doc(item._id).update({
              data: {
                purchaseRecords: newRecords,
                usedQuantity: newUsedQuantity,
                isDepleted: true,
                logs,
                updateTime: dbAPI.db.serverDate()
              }
            })
            wx.showToast({ title: '已标记用完', icon: 'success' })
            this.closeQuickUse()
            this.loadItems()
          } catch (err) {
            wx.showToast({ title: '操作失败', icon: 'none' })
          } finally {
            wx.hideLoading()
          }
        }
      }
    })
  },

  onMarkDepleted(e) {
    const id = e.currentTarget.dataset.id
    const item = this.data.items.find(i => i._id === id)
    if (!item) return
    const stats = calcItemStats(item)
    const remaining = stats.remainingQty
    wx.showModal({
      title: '确认标记已用完？',
      content: `${item.name}\n剩余数量：${remaining} ${item.unit || '件'}\n\n确认后该物品会被移入「已用完」。`,
      confirmColor: '#ff4d4f',
      success: async (res) => {
        if (res.confirm) {
          wx.showLoading({ title: '处理中' })
          try {
            const purchaseRecords = item.purchaseRecords || []
            const { newRecords } = consumeFromBatches(purchaseRecords, remaining, item.unit)
            const newUsedQuantity = newRecords.reduce((sum, r) => sum + (parseFloat(r.usedQty) || 0), 0)
            const logs = item.logs || []
            logs.push(makeLog('use', `标记已用完，使用了 ${remaining} ${item.unit || '件'}`, remaining))
            await dbAPI.db.collection('items').doc(id).update({
              data: {
                purchaseRecords: newRecords,
                usedQuantity: newUsedQuantity,
                isDepleted: true,
                logs,
                updateTime: dbAPI.db.serverDate()
              }
            })
            wx.showToast({ title: '已标记用完', icon: 'success' })
            this.loadItems()
          } catch (err) {
            wx.showToast({ title: '操作失败', icon: 'none' })
          } finally {
            wx.hideLoading()
          }
        }
      }
    })
  },

  onDelete(e) {
    const id = e.currentTarget.dataset.id
    const item = this.data.items.find(i => i._id === id)
    wx.showModal({
      title: '确认删除',
      content: `确定要删除「${item ? item.name : ''}」吗？`,
      confirmColor: '#ff4d4f',
      success: async (res) => {
        if (res.confirm) {
          wx.showLoading({ title: '删除中' })
          try {
            await dbAPI.deleteItem(id)
            wx.showToast({ title: '已删除', icon: 'success' })
            this.loadItems()
          } catch (err) {
            wx.showToast({ title: '删除失败', icon: 'none' })
          } finally {
            wx.hideLoading()
          }
        }
      }
    })
  },

  // ---------- AI 面板语音输入（百度语音识别） ----------
  initRecorder() {
    const recorder = wx.getRecorderManager()
    recorder.onStart(() => {
      this.setData({ isRecording: true })
    })
    recorder.onStop(async (res) => {
      this.setData({ isRecording: false })
      if (!res.tempFilePath) return
      const { baiduApiKey, baiduSecretKey } = getApp().globalData
      if (!baiduApiKey || !baiduSecretKey) {
        wx.showModal({
          title: '需要配置百度语音 API',
          content: '语音输入使用百度语音识别（个人主体可用）。\n\n1. 前往 https://ai.baidu.com/tech/speech 创建应用\n2. 获取 API Key 和 Secret Key\n3. 在 app.js 中填入 baiduApiKey 和 baiduSecretKey',
          showCancel: false,
          confirmText: '知道了'
        })
        return
      }
      wx.showLoading({ title: '识别中', mask: true })
      try {
        const token = await this.getBaiduAccessToken(baiduApiKey, baiduSecretKey)
        const text = await this.recognizeBaiduVoice(res.tempFilePath, token)
        if (text) {
          this.setData({ aiInput: text })
          // 自动发送识别结果
          await this.sendAICommand(text)
        } else {
          wx.showToast({ title: '未识别到语音', icon: 'none' })
        }
      } catch (err) {
        console.error('语音识别失败', err)
        wx.showToast({ title: '识别失败: ' + (err.message || '未知错误'), icon: 'none' })
      } finally {
        wx.hideLoading()
      }
    })
    recorder.onError((res) => {
      this.setData({ isRecording: false })
      wx.showToast({ title: '录音失败: ' + (res.errMsg || ''), icon: 'none' })
    })
    this.recorder = recorder
  },

  toggleVoiceInput() {
    console.log('[voice] toggle, isRecording=', this.data.isRecording, 'recorder=', !!this.recorder)
    if (this.data.isRecording) {
      this.stopVoiceInput()
    } else {
      this.startVoiceInput()
    }
  },

  startVoiceInput() {
    console.log('[voice] startVoiceInput called, recorder=', !!this.recorder)
    if (!this.recorder) {
      wx.showToast({ title: '语音功能未就绪', icon: 'none' })
      return
    }
    try {
      this.recorder.start({
        duration: 30000,
        sampleRate: 16000,
        numberOfChannels: 1,
        encodeBitRate: 48000,
        format: 'pcm'
      })
    } catch (e) {
      console.error('[voice] recorder.start error', e)
      wx.showToast({ title: '录音启动失败', icon: 'none' })
    }
  },

  stopVoiceInput() {
    console.log('[voice] stopVoiceInput called, isRecording=', this.data.isRecording)
    if (this.recorder && this.data.isRecording) {
      try {
        this.recorder.stop()
      } catch (e) {
        console.error('[voice] recorder.stop error', e)
      }
    }
  },

  async getBaiduAccessToken(apiKey, secretKey) {
    const cacheKey = 'baidu_access_token'
    const cached = wx.getStorageSync(cacheKey)
    if (cached && cached.expires_at && Date.now() < cached.expires_at) {
      return cached.token
    }
    return new Promise((resolve, reject) => {
      wx.request({
        url: `https://aip.baidubce.com/oauth/2.0/token?grant_type=client_credentials&client_id=${encodeURIComponent(apiKey)}&client_secret=${encodeURIComponent(secretKey)}`,
        method: 'POST',
        header: { 'Content-Type': 'application/json' },
        data: {},
        success: (res) => {
          if (res.data && res.data.access_token) {
            wx.setStorageSync(cacheKey, {
              token: res.data.access_token,
              expires_at: Date.now() + (res.data.expires_in || 2592000) * 1000 - 60000
            })
            resolve(res.data.access_token)
          } else {
            reject(new Error('获取 access_token 失败'))
          }
        },
        fail: (err) => reject(new Error(err.errMsg || '网络请求失败'))
      })
    })
  },

  async recognizeBaiduVoice(filePath, token) {
    const fs = wx.getFileSystemManager()
    const buffer = fs.readFileSync(filePath)
    const base64 = wx.arrayBufferToBase64(buffer)
    return new Promise((resolve, reject) => {
      wx.request({
        url: `https://vop.baidu.com/server_api?dev_pid=1537&cuid=${wx.getSystemInfoSync().deviceId || 'goudan_device'}&token=${token}`,
        method: 'POST',
        header: { 'Content-Type': 'application/json' },
        data: {
          format: 'pcm',
          rate: 16000,
          channel: 1,
          cuid: wx.getSystemInfoSync().deviceId || 'goudan_device',
          token,
          speech: base64,
          len: buffer.byteLength
        },
        success: (res) => {
          if (res.data && res.data.result && res.data.result.length > 0) {
            resolve(res.data.result[0].replace(/[，。！？、；：""''（）【】《》]/g, '').trim())
          } else if (res.data && res.data.err_msg) {
            reject(new Error(res.data.err_msg))
          } else {
            resolve('')
          }
        },
        fail: (err) => reject(new Error(err.errMsg || '网络请求失败'))
      })
    })
  }
})
