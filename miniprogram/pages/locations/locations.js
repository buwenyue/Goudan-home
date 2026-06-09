const dbAPI = require('../../utils/db.js')

function genId() {
  return 'sub_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6)
}

Page({
  data: {
    list: [],
    showAddForm: false,
    addName: '',
    addSubs: [],
    editId: '',
    editName: '',
    editCount: 0,
    editSubs: [],
    editSubInput: ''
  },

  onShow() {
    this.loadList()
  },

  async loadList() {
    try {
      const res = await dbAPI.getLocations()
      const list = await Promise.all(res.data.map(async (item) => {
        let itemCount = 0
        try {
          const countRes = await dbAPI.countItemsByLocation(item._id)
          itemCount = countRes.total || 0
        } catch (e) {}
        const children = item.children || []
        const childrenWithCount = await Promise.all(children.map(async (child) => {
          let childCount = 0
          try {
            const cRes = await dbAPI.countItemsBySubLocation(item._id, child.name)
            childCount = cRes.total || 0
          } catch (e) {}
          return { ...child, itemCount: childCount }
        }))
        return { ...item, itemCount, children: childrenWithCount }
      }))
      this.setData({ list })
    } catch (e) {
      wx.showToast({ title: '加载失败', icon: 'none' })
    }
  },

  // ---------- 添加 ----------
  toggleAddForm() {
    this.setData({ showAddForm: !this.data.showAddForm, addName: '', addSubs: [] })
  },

  onAddNameInput(e) {
    this.setData({ addName: e.detail.value })
  },

  addSubInput() {
    const subs = [...this.data.addSubs, { id: genId(), name: '' }]
    this.setData({ addSubs: subs })
  },

  onAddSubInput(e) {
    const idx = parseInt(e.currentTarget.dataset.index)
    const val = e.detail.value
    const subs = this.data.addSubs.map((s, i) => i === idx ? { ...s, name: val } : s)
    this.setData({ addSubs: subs })
  },

  removeAddSub(e) {
    const idx = parseInt(e.currentTarget.dataset.index)
    const subs = [...this.data.addSubs]
    subs.splice(idx, 1)
    this.setData({ addSubs: subs })
  },

  async confirmAdd() {
    const name = this.data.addName.trim()
    if (!name) {
      wx.showToast({ title: '请输入位置名称', icon: 'none' })
      return
    }
    const subs = this.data.addSubs
      .map(s => s.name.trim())
      .filter(n => n)
      .map((n, i) => ({ id: genId(), name: n, sort: i }))

    wx.showLoading({ title: '添加中' })
    try {
      await dbAPI.addLocation({ name, children: subs, sort: Date.now() })
      this.setData({ showAddForm: false, addName: '', addSubs: [] })
      this.loadList()
    } catch (e) {
      wx.showToast({ title: '添加失败', icon: 'none' })
    } finally {
      wx.hideLoading()
    }
  },

  // ---------- 编辑 ----------
  startEdit(e) {
    const item = e.currentTarget.dataset.item
    this.setData({
      editId: item._id,
      editName: item.name,
      editCount: item.itemCount || 0,
      editSubs: (item.children || []).map(c => ({ ...c })),
      editSubInput: ''
    })
  },

  cancelEdit() {
    this.setData({ editId: '', editName: '', editCount: 0, editSubs: [], editSubInput: '' })
  },

  onEditNameInput(e) {
    this.setData({ editName: e.detail.value })
  },

  onEditSubInput(e) {
    const idx = parseInt(e.currentTarget.dataset.index)
    const val = e.detail.value
    const subs = this.data.editSubs.map((s, i) => i === idx ? { ...s, name: val } : s)
    this.setData({ editSubs: subs })
  },

  onEditSubNewInput(e) {
    this.setData({ editSubInput: e.detail.value })
  },

  addEditSub() {
    const name = this.data.editSubInput.trim()
    if (!name) {
      wx.showToast({ title: '请输入子位置名称', icon: 'none' })
      return
    }
    const subs = [...this.data.editSubs, { id: genId(), name }]
    this.setData({ editSubs: subs, editSubInput: '' })
  },

  removeEditSub(e) {
    const idx = parseInt(e.currentTarget.dataset.index)
    const subs = [...this.data.editSubs]
    subs.splice(idx, 1)
    this.setData({ editSubs: subs })
  },

  async saveEdit() {
    const name = this.data.editName.trim()
    if (!name) {
      wx.showToast({ title: '名称不能为空', icon: 'none' })
      return
    }
    const { editId, editCount, editSubs } = this.data
    const subs = editSubs.map((s, i) => ({ id: s.id || genId(), name: s.name.trim(), sort: i })).filter(s => s.name)

    // 对比旧子位置，找出被修改/删除的，用于同步更新物品
    const item = this.data.list.find(l => l._id === editId)
    const oldSubs = item ? (item.children || []) : []
    const oldNames = oldSubs.map(c => c.name)
    const newNames = subs.map(c => c.name)

    const deletedSubs = oldSubs.filter(c => !newNames.includes(c.name))
    const renamedSubs = []
    for (const old of oldSubs) {
      const match = subs.find(c => c.id === old.id && c.name !== old.name)
      if (match) renamedSubs.push({ oldName: old.name, newName: match.name })
    }

    const doSave = async () => {
      wx.showLoading({ title: '保存中' })
      try {
        await dbAPI.updateLocation(editId, { name, children: subs })
        // 同步更新物品
        try {
          await dbAPI.updateItemsLocationName(editId, name)
          for (const r of renamedSubs) {
            await dbAPI.updateItemsSubLocationName(editId, r.oldName, r.newName)
          }
        } catch (e) {
          console.error('同步更新物品失败', e)
        }
        this.setData({ editId: '', editName: '', editCount: 0, editSubs: [], editSubInput: '' })
        this.loadList()
      } catch (e) {
        wx.showToast({ title: '保存失败', icon: 'none' })
      } finally {
        wx.hideLoading()
      }
    }

    if (editCount > 0) {
      wx.showModal({
        title: '确认更新',
        content: `该位置正在被 ${editCount} 个物品使用，确认更新将同步更新这些物品的关联信息`,
        confirmColor: '#07c160',
        success: (res) => {
          if (res.confirm) doSave()
        }
      })
    } else {
      await doSave()
    }
  },

  // ---------- 删除一级 ----------
  deleteLocation(e) {
    const item = e.currentTarget.dataset.item
    if (item.itemCount > 0) {
      wx.showModal({
        title: '无法删除',
        content: `该位置正在被 ${item.itemCount} 个物品使用，无法删除`,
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
            await dbAPI.deleteLocation(item._id)
            this.loadList()
          } catch (e) {
            wx.showToast({ title: '删除失败', icon: 'none' })
          }
        }
      }
    })
  }
})
