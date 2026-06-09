/**
 * 测试数据种子脚本
 * 使用方式：
 * 1. 在微信开发者工具中打开「调试器」→「Console」
 * 2. 粘贴本文件全部内容并按回车执行
 * 3. 刷新页面查看效果
 */

const db = wx.cloud.database()

async function seed() {
  wx.showLoading({ title: '初始化数据中...' })

  try {
    // 1. 清理重复分类
    const catRes = await db.collection('categories').get()
    const seen = new Map()
    const toDelete = []
    for (const c of catRes.data) {
      if (seen.has(c.name)) {
        toDelete.push(c._id)
      } else {
        seen.set(c.name, c._id)
      }
    }
    for (const id of toDelete) {
      await db.collection('categories').doc(id).remove()
    }

    // 2. 确保默认分类存在
    const defaultCats = [
      { name: '衣物', icon: '👕', color: '#e6f7ff', sort: 1 },
      { name: '药品', icon: '💊', color: '#fff1f0', sort: 2 },
      { name: '厨房用品', icon: '🍳', color: '#fff7e6', sort: 3 },
      { name: '电子产品', icon: '💻', color: '#f9f0ff', sort: 4 }
    ]
    const catMap = new Map()
    for (const cat of defaultCats) {
      const exist = await db.collection('categories').where({ name: cat.name }).get()
      if (exist.data.length === 0) {
        const addRes = await db.collection('categories').add({ data: { ...cat, createTime: db.serverDate() } })
        catMap.set(cat.name, addRes._id)
      } else {
        catMap.set(cat.name, exist.data[0]._id)
      }
    }

    // 3. 确保默认位置存在
    const defaultLocs = [
      { name: '主卧衣柜', sort: 1 },
      { name: '客厅药箱', sort: 2 },
      { name: '厨房吊柜', sort: 3 },
      { name: '书房抽屉', sort: 4 }
    ]
    const locMap = new Map()
    for (const loc of defaultLocs) {
      const exist = await db.collection('locations').where({ name: loc.name }).get()
      if (exist.data.length === 0) {
        const addRes = await db.collection('locations').add({ data: { ...loc, createTime: db.serverDate() } })
        locMap.set(loc.name, addRes._id)
      } else {
        locMap.set(loc.name, exist.data[0]._id)
      }
    }

    // 4. 插入测试物品（如果已存在则跳过）
    const testItems = [
      {
        name: '羽绒服',
        categoryId: catMap.get('衣物'),
        locationId: locMap.get('主卧衣柜'),
        quantity: 2,
        unit: '件',
        purchaseDate: '2024-11-15',
        alertThreshold: 1,
        remark: '黑色长款，波司登'
      },
      {
        name: '布洛芬缓释胶囊',
        categoryId: catMap.get('药品'),
        locationId: locMap.get('客厅药箱'),
        quantity: 1,
        unit: '盒',
        purchaseDate: '2025-01-10',
        productionDate: '2024-06-01',
        validityDays: 730,
        expirationDate: '2026-06-01',
        alertThreshold: 1,
        remark: '24粒装，发烧止痛用'
      },
      {
        name: '生抽酱油',
        categoryId: catMap.get('厨房用品'),
        locationId: locMap.get('厨房吊柜'),
        quantity: 1,
        unit: '瓶',
        purchaseDate: '2025-05-20',
        productionDate: '2025-03-01',
        validityDays: 540,
        expirationDate: '2026-08-23',
        alertThreshold: 1,
        remark: '海天金标，500ml'
      },
      {
        name: '充电宝',
        categoryId: catMap.get('电子产品'),
        locationId: locMap.get('书房抽屉'),
        quantity: 1,
        unit: '个',
        purchaseDate: '2024-08-08',
        alertThreshold: 1,
        remark: '小米20000mAh'
      }
    ]

    for (const item of testItems) {
      const exist = await db.collection('items').where({ name: item.name }).get()
      if (exist.data.length === 0) {
        await db.collection('items').add({
          data: {
            ...item,
            images: [],
            createTime: db.serverDate(),
            updateTime: db.serverDate()
          }
        })
      }
    }

    wx.hideLoading()
    wx.showToast({ title: '测试数据已生成', icon: 'success' })
    console.log('✅ 测试数据生成完毕')
  } catch (e) {
    wx.hideLoading()
    console.error('❌ 生成失败', e)
    wx.showToast({ title: '生成失败：' + e.message, icon: 'none' })
  }
}

seed()
