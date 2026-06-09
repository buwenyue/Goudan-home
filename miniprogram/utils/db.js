let db = null
let _ = null

try {
  db = wx.cloud.database()
  _ = db.command
} catch (e) {
  console.error('数据库初始化失败，请检查云开发环境配置', e)
}

const ITEMS = 'items'
const CATEGORIES = 'categories'
const LOCATIONS = 'locations'

function safeCall(fn) {
  return function(...args) {
    if (!db) {
      return Promise.reject(new Error('数据库未初始化，请检查云开发环境配置'))
    }
    return fn(...args)
  }
}

module.exports = {
  db,
  _,

  // 物品相关
  addItem: safeCall((data) => {
    return db.collection(ITEMS).add({
      data: {
        ...data,
        createTime: db.serverDate(),
        updateTime: db.serverDate()
      }
    })
  }),

  updateItem: safeCall((id, data) => {
    return db.collection(ITEMS).doc(id).update({
      data: {
        ...data,
        updateTime: db.serverDate()
      }
    })
  }),

  deleteItem: safeCall((id) => {
    return db.collection(ITEMS).doc(id).remove()
  }),

  getItem: safeCall((id) => {
    return db.collection(ITEMS).doc(id).get()
  }),

  getItems: safeCall((where = {}, orderBy = { field: 'updateTime', type: 'desc' }) => {
    let query = db.collection(ITEMS).where(where)
    query = query.orderBy(orderBy.field, orderBy.type)
    return query.get()
  }),

  searchItems: safeCall((keyword) => {
    return db.collection(ITEMS).where(_.or([
      { name: db.RegExp({ regexp: keyword, options: 'i' }) },
      { remark: db.RegExp({ regexp: keyword, options: 'i' }) }
    ])).orderBy('updateTime', 'desc').get()
  }),

  // 分类相关
  addCategory: safeCall((data) => {
    return db.collection(CATEGORIES).add({
      data: { ...data, createTime: db.serverDate() }
    })
  }),

  updateCategory: safeCall((id, data) => {
    return db.collection(CATEGORIES).doc(id).update({ data })
  }),

  deleteCategory: safeCall((id) => {
    return db.collection(CATEGORIES).doc(id).remove()
  }),

  getCategories: safeCall(() => {
    return db.collection(CATEGORIES).orderBy('sort', 'asc').get()
  }),

  // 位置相关
  addLocation: safeCall((data) => {
    return db.collection(LOCATIONS).add({
      data: { children: [], ...data, createTime: db.serverDate() }
    })
  }),

  updateLocation: safeCall((id, data) => {
    return db.collection(LOCATIONS).doc(id).update({ data })
  }),

  deleteLocation: safeCall((id) => {
    return db.collection(LOCATIONS).doc(id).remove()
  }),

  getLocations: safeCall(() => {
    return db.collection(LOCATIONS).orderBy('sort', 'asc').get()
  }),

  countItemsByLocation: safeCall((locationId) => {
    return db.collection(ITEMS).where({ locationId }).count()
  }),

  countItemsByCategory: safeCall((categoryId) => {
    return db.collection(ITEMS).where({ categoryId }).count()
  }),

  updateItemsLocationName: safeCall(async (locationId, newName) => {
    const res = await db.collection(ITEMS).where({ locationId }).get()
    const tasks = res.data.map(item => {
      const subPart = item.locationSubName
      const fullName = subPart ? `${newName}-${subPart}` : newName
      return db.collection(ITEMS).doc(item._id).update({ data: { locationName: fullName } })
    })
    return Promise.all(tasks)
  }),

  countItemsBySubLocation: safeCall((locationId, subName) => {
    return db.collection(ITEMS).where({ locationId, locationSubName: subName }).count()
  }),

  updateItemsSubLocationName: safeCall(async (locationId, oldSubName, newSubName) => {
    const res = await db.collection(ITEMS).where({ locationId, locationSubName: oldSubName }).get()
    const tasks = res.data.map(item => {
      const parentName = item.locationName ? item.locationName.split('-')[0] : ''
      return db.collection(ITEMS).doc(item._id).update({
        data: {
          locationSubName: newSubName,
          locationName: parentName ? `${parentName}-${newSubName}` : newSubName
        }
      })
    })
    return Promise.all(tasks)
  }),

  updateItemsCategoryName: safeCall(async (categoryId, newName) => {
    const res = await db.collection(ITEMS).where({ categoryId }).get()
    const tasks = res.data.map(item =>
      db.collection(ITEMS).doc(item._id).update({ data: { categoryName: newName } })
    )
    return Promise.all(tasks)
  }),

  // 云存储上传
  uploadImage: safeCall((filePath) => {
    const ext = filePath.match(/\.[^.]+$/) ? filePath.match(/\.[^.]+$/)[0] : '.jpg'
    const cloudPath = `items/${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`
    return wx.cloud.uploadFile({
      cloudPath,
      filePath
    })
  }),

  deleteImage(fileID) {
    return wx.cloud.deleteFile({ fileList: [fileID] })
  }
}
