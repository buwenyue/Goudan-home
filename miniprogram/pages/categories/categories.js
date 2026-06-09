const dbAPI = require('../../utils/db.js')

const ICON_OPTIONS = [
  '📦', '👕', '💊', '🍳', '💻', '📱', '📚', '🫧',
  '🧹', '🔧', '🪛', '🛋️', '🛏️', '🚿', '🧻', '🍜',
  '🥤', '🍬', '🧃', '🥛', '🍚', '🥢', '🥣', '🍴',
  '🥡', '🧂', '🛒', '🎁', '🔑', '💡', '🔌', '🔋',
  '🖨️', '📷', '🎧', '🎮', '🧸', '🧩', '🎨', '📝',
  '✂️', '📏', '📎', '📌', '📐', '🗂️', '📁', '📂',
  '🧷', '🔖', '📋', '📑', '📜', '📄', '📰', '📆',
  '🗓️', '⏰', '⏳', '🧭', '🌡️', '☂️', '🧤', '🧣',
  '🧢', '👟', '👜', '💼', '🎒', '👓', '🕶️', '🥽'
]

Page({
  data: {
    list: [],
    inputValue: '',
    addIcon: '📦',
    showAddIconPicker: false,
    iconOptions: ICON_OPTIONS,
    editId: '',
    editName: '',
    editIcon: '📦',
    editCount: 0
  },

  onShow() {
    this.loadList()
  },

  async loadList() {
    try {
      const res = await dbAPI.getCategories()
      const list = await Promise.all(res.data.map(async (item) => {
        try {
          const countRes = await dbAPI.countItemsByCategory(item._id)
          return { ...item, itemCount: countRes.total || 0 }
        } catch (e) {
          return { ...item, itemCount: 0 }
        }
      }))
      this.setData({ list })
    } catch (e) {
      wx.showToast({ title: '加载失败', icon: 'none' })
    }
  },

  onInput(e) {
    this.setData({ inputValue: e.detail.value })
  },

  async addCategory() {
    const name = this.data.inputValue.trim()
    if (!name) {
      wx.showToast({ title: '请输入分类名称', icon: 'none' })
      return
    }
    try {
      await dbAPI.addCategory({ name, icon: this.data.addIcon, sort: Date.now() })
      this.setData({ inputValue: '', addIcon: '📦', showAddIconPicker: false })
      this.loadList()
    } catch (e) {
      wx.showToast({ title: '添加失败', icon: 'none' })
    }
  },

  startEdit(e) {
    const item = e.currentTarget.dataset.item
    this.setData({ editId: item._id, editName: item.name, editIcon: item.icon || '📦', editCount: item.itemCount || 0 })
  },

  cancelEdit() {
    this.setData({ editId: '', editName: '', editIcon: '📦', editCount: 0 })
  },

  toggleAddIconPicker() {
    this.setData({ showAddIconPicker: !this.data.showAddIconPicker })
  },

  onEditInput(e) {
    this.setData({ editName: e.detail.value })
  },

  selectAddIcon(e) {
    const icon = e.currentTarget.dataset.icon
    this.setData({ addIcon: icon })
  },

  selectEditIcon(e) {
    const icon = e.currentTarget.dataset.icon
    this.setData({ editIcon: icon })
  },

  async saveEdit() {
    const name = this.data.editName.trim()
    if (!name) {
      wx.showToast({ title: '名称不能为空', icon: 'none' })
      return
    }
    const { editId, editCount } = this.data
    if (editCount > 0) {
      wx.showModal({
        title: '确认更新',
        content: `该分类正在被 ${editCount} 个物品使用，确认更新将同步更新这些物品的关联信息`,
        confirmColor: '#07c160',
        success: async (res) => {
          if (res.confirm) {
            await this.doSaveEdit(editId, name, this.data.editIcon)
          }
        }
      })
    } else {
      await this.doSaveEdit(editId, name, this.data.editIcon)
    }
  },

  async doSaveEdit(id, name, icon) {
    wx.showLoading({ title: '保存中' })
    try {
      await dbAPI.updateCategory(id, { name, icon })
      try {
        await dbAPI.updateItemsCategoryName(id, name)
      } catch (e) {
        console.error('同步更新物品分类名称失败', e)
      }
      this.setData({ editId: '', editName: '', editIcon: '📦', editCount: 0 })
      this.loadList()
    } catch (e) {
      wx.showToast({ title: '保存失败', icon: 'none' })
    } finally {
      wx.hideLoading()
    }
  },

  deleteCategory(e) {
    const item = e.currentTarget.dataset.item
    if (item.itemCount > 0) {
      wx.showModal({
        title: '无法删除',
        content: `该分类正在被 ${item.itemCount} 个物品使用，无法删除`,
        showCancel: false,
        confirmColor: '#fa5151'
      })
      return
    }
    wx.showModal({
      title: '确认删除',
      content: '删除后不可恢复，确定要删除吗？',
      confirmColor: '#fa5151',
      success: async (res) => {
        if (res.confirm) {
          try {
            await dbAPI.deleteCategory(item._id)
            this.loadList()
          } catch (e) {
            wx.showToast({ title: '删除失败', icon: 'none' })
          }
        }
      }
    })
  }
})
