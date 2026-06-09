const dbAPI = require('../../utils/db.js')
const { calcItemStats } = require('../../utils/item-helper.js')

Page({
  data: {
    stats: {
      itemCount: 0,
      categoryCount: 0,
      locationCount: 0,
      alertCount: 0,
      depletedCount: 0
    }
  },

  onShow() {
    this.loadStats()
  },

  async loadStats() {
    try {
      const [itemsRes, catRes, locRes] = await Promise.all([
        dbAPI.getItems(),
        dbAPI.getCategories(),
        dbAPI.getLocations()
      ])
      const items = itemsRes.data
      let alertCount = 0
      let depletedCount = 0
      for (const item of items) {
        const stats = calcItemStats(item)
        if (item.alertThreshold && stats.remainingQty <= item.alertThreshold && stats.remainingQty > 0) {
          alertCount++
        }
        if (stats.isDepleted) {
          depletedCount++
        }
      }
      this.setData({
        stats: {
          itemCount: items.length,
          categoryCount: catRes.data.length,
          locationCount: locRes.data.length,
          alertCount,
          depletedCount
        }
      })
    } catch (e) {
      console.error('加载统计失败', e)
    }
  },

  goToCategories() {
    wx.navigateTo({ url: '/pages/categories/categories' })
  },

  goToLocations() {
    wx.navigateTo({ url: '/pages/locations/locations' })
  },

  goToSources() {
    wx.navigateTo({ url: '/pages/sources/sources' })
  },

  goToUnits() {
    wx.navigateTo({ url: '/pages/units/units' })
  }
})
