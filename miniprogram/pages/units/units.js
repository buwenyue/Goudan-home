const dbAPI = require('../../utils/db.js')

const STORAGE_KEY = 'unit_options'
const DEFAULT_UNITS = ['个','包','瓶','盒','袋','罐','箱','支','卷','件','桶','条','双','对','套','台','升','毫升','克','千克','斤','颗','粒','片','根','把','块','包/提','盒/板']

function loadUnits() {
  const stored = wx.getStorageSync(STORAGE_KEY)
  if (stored && Array.isArray(stored) && stored.length > 0) {
    return stored
  }
  wx.setStorageSync(STORAGE_KEY, DEFAULT_UNITS)
  return DEFAULT_UNITS
}

function saveUnits(list) {
  wx.setStorageSync(STORAGE_KEY, list)
}

async function countItemsByUnit(unit) {
  try {
    const res = await dbAPI.db.collection('items').where({ unit }).count()
    return res.total || 0
  } catch (e) {
    console.error('查询单位使用数量失败', e)
    return 0
  }
}

async function updateItemsUnit(oldUnit, newUnit) {
  const res = await dbAPI.db.collection('items').where({ unit: oldUnit }).get()
  const items = res.data || []
  if (items.length === 0) return 0
  const tasks = items.map(item =>
    dbAPI.db.collection('items').doc(item._id).update({
      data: { unit: newUnit }
    })
  )
  await Promise.all(tasks)
  return items.length
}

Page({
  data: {
    units: [],
    inputValue: '',
    editIndex: -1,
    editValue: '',
    dragIndex: -1,
    dragOffset: 0,
    itemHeight: 0,
    startY: 0,
    currentY: 0
  },

  onShow() {
    this.setData({ units: loadUnits() })
  },

  onInput(e) {
    this.setData({ inputValue: e.detail.value })
  },

  addUnit() {
    const name = this.data.inputValue.trim()
    if (!name) {
      wx.showToast({ title: '请输入单位名称', icon: 'none' })
      return
    }
    const units = [...this.data.units]
    if (units.includes(name)) {
      wx.showToast({ title: '该单位已存在', icon: 'none' })
      return
    }
    units.push(name)
    saveUnits(units)
    this.setData({ units, inputValue: '' })
    wx.showToast({ title: '已添加', icon: 'success' })
  },

  async deleteUnit(e) {
    const index = parseInt(e.currentTarget.dataset.index)
    const name = this.data.units[index]

    wx.showLoading({ title: '检查中' })
    const count = await countItemsByUnit(name)
    wx.hideLoading()

    if (count > 0) {
      wx.showModal({
        title: '无法删除',
        content: `有 ${count} 个物品正在使用「${name}」，请先修改这些物品的单位后再删除。`,
        showCancel: false,
        confirmText: '知道了'
      })
      return
    }

    wx.showModal({
      title: '确认删除',
      content: `删除单位「${name}」？`,
      confirmColor: '#fa5151',
      success: (res) => {
        if (res.confirm) {
          const units = [...this.data.units]
          units.splice(index, 1)
          saveUnits(units)
          this.setData({ units })
          wx.showToast({ title: '已删除', icon: 'success' })
        }
      }
    })
  },

  startEdit(e) {
    const index = parseInt(e.currentTarget.dataset.index)
    this.setData({
      editIndex: index,
      editValue: this.data.units[index]
    })
  },

  onEditInput(e) {
    this.setData({ editValue: e.detail.value })
  },

  async saveEdit() {
    const { editIndex, editValue, units } = this.data
    const newName = editValue.trim()
    if (!newName) {
      wx.showToast({ title: '名称不能为空', icon: 'none' })
      return
    }
    const dupIdx = units.findIndex((u, i) => u === newName && i !== editIndex)
    if (dupIdx >= 0) {
      wx.showToast({ title: '该单位已存在', icon: 'none' })
      return
    }

    const oldName = units[editIndex]
    if (oldName === newName) {
      this.setData({ editIndex: -1, editValue: '' })
      return
    }

    wx.showLoading({ title: '检查中' })
    const count = await countItemsByUnit(oldName)
    wx.hideLoading()

    if (count > 0) {
      wx.showModal({
        title: '确认修改单位？',
        content: `有 ${count} 个物品正在使用「${oldName}」，修改后这些物品的单位将自动变为「${newName}」。`,
        confirmColor: '#D9665B',
        success: async (res) => {
          if (res.confirm) {
            wx.showLoading({ title: '更新中' })
            try {
              const updated = await updateItemsUnit(oldName, newName)
              const newUnits = [...units]
              newUnits[editIndex] = newName
              saveUnits(newUnits)
              this.setData({ units: newUnits, editIndex: -1, editValue: '' })
              wx.showToast({ title: `已更新 ${updated} 个物品`, icon: 'success' })
            } catch (e) {
              wx.showToast({ title: '更新失败', icon: 'none' })
            } finally {
              wx.hideLoading()
            }
          }
        }
      })
    } else {
      const newUnits = [...units]
      newUnits[editIndex] = newName
      saveUnits(newUnits)
      this.setData({ units: newUnits, editIndex: -1, editValue: '' })
      wx.showToast({ title: '已保存', icon: 'success' })
    }
  },

  cancelEdit() {
    this.setData({ editIndex: -1, editValue: '' })
  },

  // ---------- 拖动排序 ----------
  onLongPress(e) {
    const index = parseInt(e.currentTarget.dataset.index)
    const query = wx.createSelectorQuery().in(this)
    query.select('.source-item').boundingClientRect()
    query.exec((res) => {
      if (res && res[0]) {
        this.setData({
          dragIndex: index,
          itemHeight: res[0].height,
          startY: e.touches[0].clientY,
          currentY: e.touches[0].clientY,
          dragOffset: 0
        })
      }
    })
  },

  onTouchMove(e) {
    if (this.data.dragIndex < 0) return
    const y = e.touches[0].clientY
    const offset = y - this.data.startY
    this.setData({ currentY: y, dragOffset: offset })
  },

  onTouchEnd(e) {
    const { dragIndex, itemHeight, units, dragOffset } = this.data
    if (dragIndex < 0 || itemHeight <= 0) {
      this.setData({ dragIndex: -1, dragOffset: 0 })
      return
    }
    const moveCount = Math.round(dragOffset / itemHeight)
    if (moveCount !== 0) {
      let targetIndex = dragIndex + moveCount
      targetIndex = Math.max(0, Math.min(units.length - 1, targetIndex))
      if (targetIndex !== dragIndex) {
        const newUnits = [...units]
        const [item] = newUnits.splice(dragIndex, 1)
        newUnits.splice(targetIndex, 0, item)
        saveUnits(newUnits)
        this.setData({ units: newUnits })
      }
    }
    this.setData({ dragIndex: -1, dragOffset: 0 })
  }
})
