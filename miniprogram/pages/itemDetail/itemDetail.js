const dbAPI = require('../../utils/db.js')
const { calcItemStats, enrichItem, makeLog, makePurchaseRecord, formatLogTime, getEarliestExpirationDate, consumeFromBatches } = require('../../utils/item-helper.js')

const SOURCE_STORAGE_KEY = 'source_options'
const DEFAULT_SOURCES = ['淘宝', '京东', '拼多多', '小红书', '抖音', '线下', '赠送']

function loadSourceOptions() {
  const stored = wx.getStorageSync(SOURCE_STORAGE_KEY)
  if (stored && Array.isArray(stored) && stored.length > 0) {
    return stored
  }
  wx.setStorageSync(SOURCE_STORAGE_KEY, DEFAULT_SOURCES)
  return DEFAULT_SOURCES
}

Page({
  data: {
    itemId: '',
    item: {},
    stats: {},
    categoryName: '',
    categoryIcon: '',
    categoryColor: '',
    locationName: '',
    expirationStatus: '',
    createTimeStr: '',
    logs: [],
    showAddPurchase: false,
    purchaseForm: { quantity: '', unitPrice: '', totalPrice: '', purchaseDate: '', expirationDate: '', source: '', remark: '' },
    showPurchaseDetail: false,
    selectedPurchaseRecord: null,
    purchaseEditMode: false,
    editPurchaseForm: {},
    showUsePanel: false,
    useQty: '',
    showEditUsedPanel: false,
    editUsedQty: '',
    sourceOptions: loadSourceOptions()
  },

  async onLoad(options) {
    if (!options.id) {
      wx.showToast({ title: '参数错误', icon: 'none' })
      return wx.navigateBack()
    }
    this.setData({ itemId: options.id })
    this.loadDetail()
  },

  onShow() {
    this.setData({ sourceOptions: loadSourceOptions() })
  },

  onHide() {
    this.setData({
      showAddPurchase: false,
      showPurchaseDetail: false,
      showUsePanel: false,
      showEditUsedPanel: false
    })
  },

  async loadDetail() {
    wx.showLoading({ title: '加载中' })
    try {
      const itemRes = await dbAPI.getItem(this.data.itemId)
      const item = itemRes.data
      const stats = calcItemStats(item)
      const enriched = enrichItem(item)

      let categoryName = ''
      let categoryIcon = ''
      let categoryColor = ''
      let locationName = ''

      if (item.categoryId) {
        try {
          const catRes = await dbAPI.db.collection('categories').doc(item.categoryId).get()
          categoryName = catRes.data.name
          categoryIcon = catRes.data.icon || ''
          categoryColor = catRes.data.color || ''
        } catch (e) {}
      }

      if (item.locationName) {
        locationName = item.locationName
      } else if (item.locationId) {
        try {
          const locRes = await dbAPI.db.collection('locations').doc(item.locationId).get()
          locationName = locRes.data.name
        } catch (e) {}
      }

      const earliestExp = getEarliestExpirationDate(item)
      const expirationStatus = this.calcExpirationStatus(earliestExp)

      // 有效期区间：仅取有效补货记录的非空到期时间
      const expDates = (item.purchaseRecords || [])
        .filter(pr => !pr.isInvalid)
        .map(pr => pr.expirationDate)
        .filter(Boolean)
        .sort()
      let expirationRange = ''
      if (expDates.length === 1) {
        expirationRange = expDates[0]
      } else if (expDates.length > 1) {
        expirationRange = `${expDates[0]} ~ ${expDates[expDates.length - 1]}`
      }

      let createTimeStr = ''
      if (item.createTime) {
        const d = new Date(item.createTime)
        const pad = n => String(n).padStart(2, '0')
        createTimeStr = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
      }

      const logs = (item.logs || []).map(l => ({
        ...l,
        timeStr: formatLogTime(l.createTime)
      })).sort((a, b) => b.createTime - a.createTime)

      // 补货记录按录入时间倒序
      item.purchaseRecords = (item.purchaseRecords || []).sort((a, b) => (b.createTime || 0) - (a.createTime || 0))

      this.setData({
        item,
        stats,
        categoryName, categoryIcon, categoryColor, locationName,
        expirationStatus,
        expirationRange,
        createTimeStr, logs
      })
    } catch (e) {
      wx.showToast({ title: '加载失败', icon: 'none' })
    } finally {
      wx.hideLoading()
    }
  },

  calcExpirationStatus(expirationDate) {
    if (!expirationDate) return ''
    const today = new Date(); today.setHours(0, 0, 0, 0)
    const exp = new Date(expirationDate); exp.setHours(0, 0, 0, 0)
    const diff = Math.round((exp - today) / (24 * 60 * 60 * 1000))
    if (diff < 0) return 'expired'
    if (diff <= 7) return 'near'
    return ''
  },

  previewImage(e) {
    const current = e.currentTarget.dataset.current
    wx.previewImage({ current, urls: this.data.item.images || [] })
  },

  goEdit() {
    wx.navigateTo({ url: `/pages/addItem/addItem?id=${this.data.itemId}` })
  },

  goToLogs() {
    wx.navigateTo({ url: `/pages/itemLogs/itemLogs?id=${this.data.itemId}` })
  },

  onDelete() {
    wx.showModal({
      title: '确认删除',
      content: `确定要删除「${this.data.item.name}」吗？`,
      confirmColor: '#fa5151',
      success: async (res) => {
        if (res.confirm) {
          wx.showLoading({ title: '删除中' })
          try {
            const images = this.data.item.images || []
            for (const fileID of images) { try { await dbAPI.deleteImage(fileID) } catch (e) {} }
            await dbAPI.deleteItem(this.data.itemId)
            wx.showToast({ title: '已删除', icon: 'success' })
            setTimeout(() => {
              const pages = getCurrentPages()
              if (pages.length > 1) wx.navigateBack()
              else wx.reLaunch({ url: '/pages/index/index' })
            }, 800)
          } catch (e) {
            wx.showToast({ title: '删除失败', icon: 'none' })
          } finally {
            wx.hideLoading()
          }
        }
      }
    })
  },

  // ---------- 补货记录 ----------
  openAddPurchase() {
    this.setData({
      showAddPurchase: true,
      purchaseForm: { quantity: '', unitPrice: '', totalPrice: '', purchaseDate: '', expirationDate: '', source: '', remark: '' }
    })
  },

  closeAddPurchase() {
    this.setData({ showAddPurchase: false })
  },

  onPurchaseQtyInput(e) {
    this.setData({ 'purchaseForm.quantity': e.detail.value })
    this.autoCalcPurchase('quantity')
  },

  onPurchaseUnitPriceInput(e) {
    this.setData({ 'purchaseForm.unitPrice': e.detail.value })
    this.autoCalcPurchase('unitPrice')
  },

  onPurchaseTotalPriceInput(e) {
    this.setData({ 'purchaseForm.totalPrice': e.detail.value })
    this.autoCalcPurchase('totalPrice')
  },

  onPurchaseDateChange(e) {
    this.setData({ 'purchaseForm.purchaseDate': e.detail.value })
  },

  onPurchaseExpirationChange(e) {
    this.setData({ 'purchaseForm.expirationDate': e.detail.value })
  },

  onPurchaseSourceChange(e) {
    const idx = parseInt(e.detail.value)
    this.setData({
      'purchaseForm.source': this.data.sourceOptions[idx]
    })
  },

  onPurchaseRemarkInput(e) {
    this.setData({ 'purchaseForm.remark': e.detail.value })
  },

  autoCalcPurchase(changedField) {
    const { quantity, unitPrice, totalPrice } = this.data.purchaseForm
    const q = parseFloat(quantity)
    const up = parseFloat(unitPrice)
    const tp = parseFloat(totalPrice)

    const hasQ = !isNaN(q) && q > 0
    const hasUP = !isNaN(up) && up >= 0
    const hasTP = !isNaN(tp) && tp >= 0

    if (changedField === 'totalPrice') {
      if (hasQ && hasTP) {
        const calc = parseFloat((tp / q).toFixed(2))
        this.setData({ 'purchaseForm.unitPrice': String(calc) })
      }
    } else {
      if (hasQ && hasUP) {
        const calc = parseFloat((q * up).toFixed(2))
        this.setData({ 'purchaseForm.totalPrice': String(calc) })
      }
    }
  },

  async confirmAddPurchase() {
    const { purchaseForm, item } = this.data
    const qty = parseFloat(purchaseForm.quantity)
    if (!qty || qty <= 0) {
      wx.showToast({ title: '请输入补货数量', icon: 'none' })
      return
    }
    const userInfo = wx.getStorageSync('userInfo') || {}
    const record = makePurchaseRecord({
      quantity: qty,
      unitPrice: purchaseForm.unitPrice,
      totalPrice: purchaseForm.totalPrice,
      purchaseDate: purchaseForm.purchaseDate,
      expirationDate: purchaseForm.expirationDate || null,
      source: purchaseForm.source || null,
      creator: userInfo.nickName || '',
      remark: purchaseForm.remark
    })
    wx.showLoading({ title: '保存中' })
    try {
      const newRecords = [...(item.purchaseRecords || []), record]
      const logs = item.logs || []
      logs.push(makeLog('purchase', `补货了 ${qty} ${item.unit || '件'}`, qty))

      const updateData = {
        purchaseRecords: newRecords,
        logs,
        updateTime: dbAPI.db.serverDate()
      }
      if (item.expirationDate) {
        updateData.expirationDate = null
      }

      await dbAPI.db.collection('items').doc(item._id).update({ data: updateData })
      wx.showToast({ title: '补货记录已添加', icon: 'success' })
      this.closeAddPurchase()
      this.loadDetail()
    } catch (e) {
      wx.showToast({ title: '保存失败', icon: 'none' })
    } finally {
      wx.hideLoading()
    }
  },

  // ---------- 使用记录 ----------
  openUsePanel() {
    this.setData({ showUsePanel: true, useQty: '' })
  },

  closeUsePanel() {
    this.setData({ showUsePanel: false, useQty: '' })
  },

  onUseQtyInput(e) {
    this.setData({ useQty: e.detail.value })
  },

  async confirmUse() {
    const { item, useQty, stats } = this.data
    const qty = parseFloat(useQty) || 0
    if (qty <= 0) {
      wx.showToast({ title: '请输入使用数量', icon: 'none' })
      return
    }
    if (stats.remainingQty < qty) {
      wx.showToast({ title: '剩余数量不足', icon: 'none' })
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
      wx.showToast({ title: '使用记录已保存', icon: 'success' })
      this.closeUsePanel()
      this.loadDetail()
    } catch (e) {
      wx.showToast({ title: '操作失败', icon: 'none' })
    } finally {
      wx.hideLoading()
    }
  },

  // ---------- 修改已用数量 ----------
  openEditUsed() {
    this.setData({ showEditUsedPanel: true, editUsedQty: '' })
  },

  closeEditUsed() {
    this.setData({ showEditUsedPanel: false, editUsedQty: '' })
  },

  onEditUsedQtyInput(e) {
    this.setData({ editUsedQty: e.detail.value })
  },

  async confirmEditUsed() {
    const { item, editUsedQty, stats } = this.data
    if (editUsedQty === '') {
      wx.showToast({ title: '请输入已用数量', icon: 'none' })
      return
    }
    const targetQty = parseFloat(editUsedQty) || 0
    if (targetQty < 0) {
      wx.showToast({ title: '已用数量不能为负数', icon: 'none' })
      return
    }
    if (targetQty > stats.totalQty) {
      wx.showToast({ title: '已用数量不能超过总数量', icon: 'none' })
      return
    }
    wx.showLoading({ title: '保存中' })
    try {
      const resetRecords = (item.purchaseRecords || []).map(r => r.isInvalid ? r : { ...r, usedQty: 0 })
      const { newRecords } = consumeFromBatches(resetRecords, targetQty, item.unit)
      const actualUsedQty = newRecords.reduce((sum, r) => sum + (parseFloat(r.usedQty) || 0), 0)
      const diff = actualUsedQty - stats.usedQty
      const logs = item.logs || []
      const actionText = diff > 0 ? `使用了 ${diff}` : (diff < 0 ? `恢复 ${-diff}` : '修改了已用数量')
      logs.push(makeLog('use', `${actionText} ${item.unit || '件'}`, Math.abs(diff)))
      const newStats = calcItemStats({ ...item, purchaseRecords: newRecords })
      const newIsDepleted = newStats.remainingQty <= 0
      await dbAPI.db.collection('items').doc(item._id).update({
        data: {
          purchaseRecords: newRecords,
          usedQuantity: actualUsedQty,
          isDepleted: newIsDepleted,
          logs,
          updateTime: dbAPI.db.serverDate()
        }
      })
      wx.showToast({ title: '已保存', icon: 'success' })
      this.closeEditUsed()
      this.loadDetail()
    } catch (e) {
      wx.showToast({ title: '保存失败', icon: 'none' })
    } finally {
      wx.hideLoading()
    }
  },

  // ---------- 补货记录详情 ----------
  onPurchaseRecordTap(e) {
    const id = e.currentTarget.dataset.id
    const record = (this.data.item.purchaseRecords || []).find(r => r.id === id)
    if (record) {
      this.setData({
        showPurchaseDetail: true,
        purchaseEditMode: false,
        selectedPurchaseRecord: {
          ...record,
          createTimeStr: record.createTime ? formatLogTime(record.createTime) : '-'
        },
        editPurchaseForm: {
          quantity: String(record.quantity || ''),
          unitPrice: record.unitPrice !== null && record.unitPrice !== undefined ? String(record.unitPrice) : '',
          totalPrice: record.totalPrice !== null && record.totalPrice !== undefined ? String(record.totalPrice) : '',
          purchaseDate: record.purchaseDate || '',
          expirationDate: record.expirationDate || '',
          source: record.source || '',
          remark: record.remark || ''
        }
      })
    }
  },

  closePurchaseDetail() {
    this.setData({ showPurchaseDetail: false, selectedPurchaseRecord: null, purchaseEditMode: false })
  },

  togglePurchaseEditMode() {
    this.setData({ purchaseEditMode: !this.data.purchaseEditMode })
  },

  onEditPurchaseQtyInput(e) {
    this.setData({ 'editPurchaseForm.quantity': e.detail.value })
  },
  onEditPurchaseUnitPriceInput(e) {
    this.setData({ 'editPurchaseForm.unitPrice': e.detail.value })
  },
  onEditPurchaseTotalPriceInput(e) {
    this.setData({ 'editPurchaseForm.totalPrice': e.detail.value })
  },
  onEditPurchaseDateChange(e) {
    this.setData({ 'editPurchaseForm.purchaseDate': e.detail.value })
  },
  onEditPurchaseExpChange(e) {
    this.setData({ 'editPurchaseForm.expirationDate': e.detail.value })
  },
  onEditPurchaseSourceChange(e) {
    const idx = parseInt(e.detail.value)
    const source = this.data.sourceOptions[idx] || ''
    this.setData({ 'editPurchaseForm.source': source })
  },
  onEditPurchaseRemarkInput(e) {
    this.setData({ 'editPurchaseForm.remark': e.detail.value })
  },

  async savePurchaseEdit() {
    const { item, selectedPurchaseRecord, editPurchaseForm } = this.data
    if (!selectedPurchaseRecord || !selectedPurchaseRecord.id) return

    const newQty = parseFloat(editPurchaseForm.quantity) || 0
    if (newQty < (selectedPurchaseRecord.usedQty || 0)) {
      wx.showToast({ title: '数量不能小于已用数量', icon: 'none' })
      return
    }

    wx.showLoading({ title: '保存中' })
    try {
      const purchaseRecords = (item.purchaseRecords || []).map(r => {
        if (r.id === selectedPurchaseRecord.id) {
          return {
            ...r,
            quantity: newQty,
            unitPrice: editPurchaseForm.unitPrice !== '' ? parseFloat(editPurchaseForm.unitPrice) : null,
            totalPrice: editPurchaseForm.totalPrice !== '' ? parseFloat(editPurchaseForm.totalPrice) : null,
            purchaseDate: editPurchaseForm.purchaseDate || null,
            expirationDate: editPurchaseForm.expirationDate || null,
            source: editPurchaseForm.source || null,
            remark: editPurchaseForm.remark || ''
          }
        }
        return r
      })

      const newStats = calcItemStats({ ...item, purchaseRecords })
      const newIsDepleted = newStats.remainingQty <= 0

      await dbAPI.db.collection('items').doc(item._id).update({
        data: {
          purchaseRecords,
          usedQuantity: newStats.usedQty,
          isDepleted: newIsDepleted,
          updateTime: dbAPI.db.serverDate()
        }
      })
      wx.showToast({ title: '已保存', icon: 'success' })
      this.setData({
        'item.purchaseRecords': purchaseRecords,
        purchaseEditMode: false
      })
      this.loadDetail()
    } catch (e) {
      wx.showToast({ title: '保存失败', icon: 'none' })
    } finally {
      wx.hideLoading()
    }
  },

  async markPurchaseInvalid() {
    const { item, selectedPurchaseRecord } = this.data
    if (!selectedPurchaseRecord || !selectedPurchaseRecord.id) return
    wx.showModal({
      title: '确认失效',
      content: '',
      editable: true,
      placeholderText: '选填：填写失效原因（如过期、损坏等）',
      confirmText: '确认失效',
      confirmColor: '#D9665B',
      success: async (res) => {
        if (!res.confirm) return
        wx.showLoading({ title: '处理中' })
        try {
          const reason = (res.content || '').trim()
          const invalidQty = selectedPurchaseRecord.quantity - (selectedPurchaseRecord.usedQty || 0)
          const purchaseRecords = (item.purchaseRecords || []).map(r => {
            if (r.id === selectedPurchaseRecord.id) {
              return { ...r, isInvalid: true, invalidReason: reason }
            }
            return r
          })
          const newStats = calcItemStats({ ...item, purchaseRecords })
          const newIsDepleted = newStats.remainingQty <= 0
          const logs = item.logs || []
          logs.push(makeLog('purchase_invalid', `置为失效${reason ? '，原因：' + reason : ''}，失效数量：${invalidQty} ${item.unit || '件'}`, invalidQty))
          await dbAPI.db.collection('items').doc(item._id).update({
            data: {
              purchaseRecords,
              usedQuantity: newStats.usedQty,
              isDepleted: newIsDepleted,
              logs,
              updateTime: dbAPI.db.serverDate()
            }
          })
          wx.showToast({ title: '已标记为失效', icon: 'success' })
          this.setData({ 'item.purchaseRecords': purchaseRecords })
          this.closePurchaseDetail()
          this.loadDetail()
        } catch (e) {
          wx.showToast({ title: '操作失败', icon: 'none' })
        } finally {
          wx.hideLoading()
        }
      }
    })
  },

  async restorePurchaseRecord() {
    const { item, selectedPurchaseRecord } = this.data
    if (!selectedPurchaseRecord || !selectedPurchaseRecord.id) return
    wx.showModal({
      title: '恢复为正常',
      content: '恢复后该批次将重新计入总数与有效期。是否继续？',
      confirmColor: '#D9665B',
      success: async (res) => {
        if (!res.confirm) return
        wx.showLoading({ title: '处理中' })
        try {
          const restoreQty = selectedPurchaseRecord.quantity - (selectedPurchaseRecord.usedQty || 0)
          const purchaseRecords = (item.purchaseRecords || []).map(r => {
            if (r.id === selectedPurchaseRecord.id) {
              const { isInvalid, invalidReason, ...rest } = r
              return rest
            }
            return r
          })
          const newStats = calcItemStats({ ...item, purchaseRecords })
          const newIsDepleted = newStats.remainingQty <= 0
          const logs = item.logs || []
          logs.push(makeLog('purchase_restore', `恢复正常，恢复数量：${restoreQty} ${item.unit || '件'}`, restoreQty))
          await dbAPI.db.collection('items').doc(item._id).update({
            data: {
              purchaseRecords,
              usedQuantity: newStats.usedQty,
              isDepleted: newIsDepleted,
              logs,
              updateTime: dbAPI.db.serverDate()
            }
          })
          wx.showToast({ title: '已恢复为正常', icon: 'success' })
          this.setData({ 'item.purchaseRecords': purchaseRecords })
          this.closePurchaseDetail()
          this.loadDetail()
        } catch (e) {
          wx.showToast({ title: '操作失败', icon: 'none' })
        } finally {
          wx.hideLoading()
        }
      }
    })
  }
})
