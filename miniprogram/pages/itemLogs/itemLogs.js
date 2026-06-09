const dbAPI = require('../../utils/db.js')
const { formatLogTime } = require('../../utils/item-helper.js')

Page({
  data: {
    itemId: '',
    itemName: '',
    logs: []
  },

  async onLoad(options) {
    if (!options.id) {
      wx.showToast({ title: '参数错误', icon: 'none' })
      return wx.navigateBack()
    }
    this.setData({ itemId: options.id })
    this.loadLogs()
  },

  async loadLogs() {
    wx.showLoading({ title: '加载中' })
    try {
      const res = await dbAPI.getItem(this.data.itemId)
      const item = res.data
      const logs = (item.logs || []).map(l => ({
        ...l,
        timeStr: formatLogTime(l.createTime)
      })).sort((a, b) => b.createTime - a.createTime)
      this.setData({
        itemName: item.name || '',
        logs
      })
    } catch (e) {
      wx.showToast({ title: '加载失败', icon: 'none' })
    } finally {
      wx.hideLoading()
    }
  }
})
