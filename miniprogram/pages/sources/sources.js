const STORAGE_KEY = 'source_options'
const DEFAULT_SOURCES = ['淘宝', '京东', '拼多多', '小红书', '抖音', '线下', '赠送']

function loadSources() {
  const stored = wx.getStorageSync(STORAGE_KEY)
  if (stored && Array.isArray(stored) && stored.length > 0) {
    return stored
  }
  wx.setStorageSync(STORAGE_KEY, DEFAULT_SOURCES)
  return DEFAULT_SOURCES
}

function saveSources(list) {
  wx.setStorageSync(STORAGE_KEY, list)
}

Page({
  data: {
    sources: [],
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
    this.setData({ sources: loadSources() })
  },

  onInput(e) {
    this.setData({ inputValue: e.detail.value })
  },

  addSource() {
    const name = this.data.inputValue.trim()
    if (!name) {
      wx.showToast({ title: '请输入来源名称', icon: 'none' })
      return
    }
    const sources = [...this.data.sources]
    if (sources.includes(name)) {
      wx.showToast({ title: '该来源已存在', icon: 'none' })
      return
    }
    sources.push(name)
    saveSources(sources)
    this.setData({ sources, inputValue: '' })
    wx.showToast({ title: '已添加', icon: 'success' })
  },

  deleteSource(e) {
    const index = parseInt(e.currentTarget.dataset.index)
    const name = this.data.sources[index]
    wx.showModal({
      title: '确认删除',
      content: `删除来源「${name}」？`,
      confirmColor: '#fa5151',
      success: (res) => {
        if (res.confirm) {
          const sources = [...this.data.sources]
          sources.splice(index, 1)
          saveSources(sources)
          this.setData({ sources })
          wx.showToast({ title: '已删除', icon: 'success' })
        }
      }
    })
  },

  startEdit(e) {
    const index = parseInt(e.currentTarget.dataset.index)
    this.setData({
      editIndex: index,
      editValue: this.data.sources[index]
    })
  },

  onEditInput(e) {
    this.setData({ editValue: e.detail.value })
  },

  saveEdit() {
    const { editIndex, editValue, sources } = this.data
    const name = editValue.trim()
    if (!name) {
      wx.showToast({ title: '名称不能为空', icon: 'none' })
      return
    }
    const idx = sources.findIndex((s, i) => s === name && i !== editIndex)
    if (idx >= 0) {
      wx.showToast({ title: '该来源已存在', icon: 'none' })
      return
    }
    const newSources = [...sources]
    newSources[editIndex] = name
    saveSources(newSources)
    this.setData({ sources: newSources, editIndex: -1, editValue: '' })
    wx.showToast({ title: '已保存', icon: 'success' })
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
    const { dragIndex, itemHeight, sources, dragOffset } = this.data
    if (dragIndex < 0 || itemHeight <= 0) {
      this.setData({ dragIndex: -1, dragOffset: 0 })
      return
    }
    const moveCount = Math.round(dragOffset / itemHeight)
    if (moveCount !== 0) {
      let targetIndex = dragIndex + moveCount
      targetIndex = Math.max(0, Math.min(sources.length - 1, targetIndex))
      if (targetIndex !== dragIndex) {
        const newSources = [...sources]
        const [item] = newSources.splice(dragIndex, 1)
        newSources.splice(targetIndex, 0, item)
        saveSources(newSources)
        this.setData({ sources: newSources })
      }
    }
    this.setData({ dragIndex: -1, dragOffset: 0 })
  }
})
