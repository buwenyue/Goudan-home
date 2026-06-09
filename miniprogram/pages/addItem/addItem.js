const dbAPI = require('../../utils/db.js')
const { makePurchaseRecord, makeLog } = require('../../utils/item-helper.js')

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

const UNIT_STORAGE_KEY = 'unit_options'
const DEFAULT_UNITS = ['个','包','瓶','盒','袋','罐','箱','支','卷','件','桶','条','双','对','套','台','升','毫升','克','千克','斤','颗','粒','片','根','把','块','包/提','盒/板']

function loadUnitOptions() {
  const stored = wx.getStorageSync(UNIT_STORAGE_KEY)
  if (stored && Array.isArray(stored) && stored.length > 0) {
    return stored
  }
  wx.setStorageSync(UNIT_STORAGE_KEY, DEFAULT_UNITS)
  return DEFAULT_UNITS
}

// 常见物品名称 → 默认封面 emoji 映射
const DEFAULT_COVER_MAP = [
  // 厨房调味品
  { keys: ['盐', '食盐', '海盐', '碘盐'], emoji: '🧂' },
  { keys: ['油', '食用油', '花生', '橄榄', '菜籽', '玉米油', '色拉'], emoji: '🫒' },
  { keys: ['酱油', '生抽', '老抽', '味极鲜', '豉油'], emoji: '🍶' },
  { keys: ['醋', '陈醋', '米醋', '香醋', '白醋'], emoji: '🍾' },
  { keys: ['料酒', '黄酒', '花雕'], emoji: '🍶' },
  { keys: ['糖', '白糖', '冰糖', '红糖', '砂糖'], emoji: '🍬' },
  { keys: ['蚝油', '耗油'], emoji: '🦪' },
  { keys: ['豆瓣酱', '黄豆酱', '甜面酱', '辣椒酱', '番茄酱', '沙拉酱', '芝麻酱', '花生酱', '果酱'], emoji: '🥫' },
  { keys: ['味精', '鸡精', '鸡粉'], emoji: '🧂' },
  { keys: ['淀粉', '生粉', '番薯粉', '土豆粉'], emoji: '🌾' },
  { keys: ['花椒', '胡椒', '辣椒', '八角', '桂皮', '香叶', '孜然', '五香粉', '十三香'], emoji: '🌶️' },
  { keys: ['香油', '芝麻油', '花椒油', '辣椒油'], emoji: '🍶' },

  // 主食
  { keys: ['米', '大米', '粳米', '糯米', '糙米', '香米'], emoji: '🍚' },
  { keys: ['面', '面条', '挂面', '意面', '拉面', '荞麦面', '方便面', '泡面', '螺蛳粉', '米粉', '河粉'], emoji: '🍜' },
  { keys: ['面粉', '小麦粉', '高筋', '低筋', '中筋'], emoji: '🌾' },
  { keys: ['饺子', '水饺', '馄饨', '抄手', '云吞'], emoji: '🥟' },
  { keys: ['馒头', '包子', '花卷', '窝头'], emoji: '🥠' },
  { keys: ['面包', '吐司', '全麦', '法棍', '贝果', '可颂'], emoji: '🍞' },
  { keys: ['蛋糕', '蛋挞', '饼干', '曲奇', '马卡龙', '派'], emoji: '🍰' },

  // 饮品
  { keys: ['牛奶', '酸奶', '鲜奶', '纯奶', '奶粉'], emoji: '🥛' },
  { keys: ['水', '矿泉水', '纯净', '苏打水', '气泡水'], emoji: '💧' },
  { keys: ['果汁', '橙汁', '苹果汁', '椰汁', '酸梅汤'], emoji: '🧃' },
  { keys: ['茶', '绿茶', '红茶', '乌龙', '普洱', '铁观音', '龙井'], emoji: '🍵' },
  { keys: ['咖啡', '咖啡豆', '速溶咖啡'], emoji: '☕' },
  { keys: ['可乐', '雪碧', '汽水', '碳酸饮料'], emoji: '🥤' },
  { keys: ['啤酒', '红酒', '白酒', '葡萄酒', '威士忌'], emoji: '🍺' },
  { keys: ['蜂蜜', '蜂胶'], emoji: '🍯' },

  // 生鲜蔬果
  { keys: ['鸡蛋', '鸭蛋', '皮蛋', '咸蛋'], emoji: '🥚' },
  { keys: ['肉', '猪肉', '牛肉', '羊肉', '鸡肉', '鸭肉', '牛排', '五花肉', '里脊', '排骨', '火腿', '培根', '香肠', '腊肠'], emoji: '🥩' },
  { keys: ['鱼', '带鱼', '黄花鱼', '鲈鱼', '三文鱼', '虾', '虾仁', '螃蟹', '扇贝', '蛤蜊', '生蚝', '鱿鱼', '海参', '鲍鱼'], emoji: '🐟' },
  { keys: ['豆腐', '豆皮', '豆干', '腐竹', '千张'], emoji: '🧈' },
  { keys: ['土豆', '马铃薯', '红薯', '地瓜', '山药', '芋头'], emoji: '🥔' },
  { keys: ['萝卜', '胡萝卜', '白萝卜', '青萝卜'], emoji: '🥕' },
  { keys: ['白菜', '青菜', '菠菜', '生菜', '芹菜', '韭菜', '油麦菜', '空心菜', '茼蒿', '苋菜'], emoji: '🥬' },
  { keys: ['番茄', '西红柿', '圣女果'], emoji: '🍅' },
  { keys: ['黄瓜', '丝瓜', '苦瓜', '冬瓜', '南瓜', '西葫芦'], emoji: '🥒' },
  { keys: ['茄子', '青椒', '辣椒', '尖椒', '彩椒'], emoji: '🍆' },
  { keys: ['玉米', '豌豆', '毛豆', '蚕豆', '四季豆'], emoji: '🌽' },
  { keys: ['洋葱', '大葱', '小葱', '蒜苗', '蒜苔', '姜', '蒜', '生姜'], emoji: '🧅' },
  { keys: ['蘑菇', '香菇', '平菇', '金针菇', '木耳', '银耳'], emoji: '🍄' },
  { keys: ['苹果', '香蕉', '橙子', '橘子', '柚子', '柠檬', '葡萄', '草莓', '蓝莓', '樱桃', '西瓜', '哈密瓜', '芒果', '菠萝', '桃子', '梨', '猕猴桃'], emoji: '🍎' },
  { keys: ['花生', '瓜子', '核桃', '杏仁', '腰果', '开心果', '松仁', '夏威夷果', '巴旦木'], emoji: '🥜' },

  // 零食
  { keys: ['薯片', '薯条', '辣条', '魔芋爽', '凤爪', '鸭脖'], emoji: '🥡' },
  { keys: ['巧克力', '德芙', '费列罗', '好时'], emoji: '🍫' },
  { keys: ['冰淇淋', '雪糕', '冰棍', '甜筒'], emoji: '🍦' },
  { keys: ['糖果', '口香糖', '薄荷糖', '软糖', '硬糖'], emoji: '🍬' },
  { keys: ['坚果', '每日坚果', '混合坚果'], emoji: '🥜' },

  // 日用清洁
  { keys: ['纸巾', '卫生纸', '抽纸', '卷纸', '手帕纸', '湿巾', '棉柔巾', '洗脸巾'], emoji: '🧻' },
  { keys: ['洗衣液', '洗衣粉', '洗衣凝珠', '柔顺剂', '漂白剂'], emoji: '🧺' },
  { keys: ['洗洁精', '洗碗液', '洗碗粉', '洗碗块'], emoji: '🫧' },
  { keys: ['牙膏', '牙刷', '牙线', '漱口水', '电动牙刷'], emoji: '🪥' },
  { keys: ['洗发水', '护发素', '发膜', '沐浴露', '香皂', '肥皂', '洗手液', '身体乳'], emoji: '🧴' },
  { keys: ['洗面奶', '面霜', '面膜', '眼霜', '精华', '乳液', '防晒', '卸妆'], emoji: '🧴' },
  { keys: ['拖把', '扫帚', '簸箕', '吸尘器', '抹布', '百洁布', '钢丝球'], emoji: '🧹' },
  { keys: ['垃圾袋', '塑料袋', '保鲜袋', '保鲜膜'], emoji: '🗑️' },
  { keys: ['洁厕灵', '除垢剂', '消毒液', '酒精', '84', '滴露'], emoji: '🧪' },
  { keys: ['蚊香', '电蚊香', '驱蚊液', '杀虫剂', '蟑螂药', '灭蚊'], emoji: '🦟' },
  { keys: ['香薰', '蜡烛', '无火香薰', '扩香', '精油'], emoji: '🕯️' },

  // 母婴
  { keys: ['奶粉', '纸尿裤', '尿布', '拉拉裤', '奶瓶', '奶嘴'], emoji: '🍼' },
  { keys: ['玩具', '积木', '乐高', '毛绒玩具', '拼图', '模型'], emoji: '🧸' },

  // 药品保健
  { keys: ['药', '药品', '感冒药', '退烧药', '止咳', '维C', '维生素', '钙片', '益生菌', '创可贴', '碘伏', '绷带', '体温计'], emoji: '💊' },
  { keys: ['口罩', 'N95', 'KN95', '医用口罩'], emoji: '😷' },

  // 衣物鞋帽
  { keys: ['衣服', '外套', '夹克', '风衣', '大衣', '羽绒服', '棉服'], emoji: '🧥' },
  { keys: ['T恤', '衬衫', '卫衣', '毛衣', '针织衫', '打底衫'], emoji: '👕' },
  { keys: ['裤子', '牛仔裤', '西裤', '运动裤', '短裤'], emoji: '👖' },
  { keys: ['裙子', '连衣裙', '半身裙', '短裙'], emoji: '👗' },
  { keys: ['袜子', '长袜', '短袜', '船袜'], emoji: '🧦' },
  { keys: ['内衣', '内裤', '文胸', '背心'], emoji: '🩲' },
  { keys: ['鞋', '运动鞋', '皮鞋', '拖鞋', '凉鞋', '靴子', '高跟鞋'], emoji: '👟' },
  { keys: ['帽子', '棒球帽', '渔夫帽', '毛线帽', '贝雷帽'], emoji: '🧢' },
  { keys: ['围巾', '丝巾', '披肩'], emoji: '🧣' },
  { keys: ['手套', '保暖手套'], emoji: '🧤' },
  { keys: ['包', '背包', '双肩包', '手提包', '钱包', '腰包', '挎包', '公文包'], emoji: '👜' },

  // 电子数码
  { keys: ['手机', '电话', 'iPhone', '华为', '小米', 'OPPO', 'vivo'], emoji: '📱' },
  { keys: ['电脑', '笔记本', 'MacBook', 'ThinkPad', '平板', 'iPad'], emoji: '💻' },
  { keys: ['耳机', '蓝牙耳机', 'AirPods', '降噪耳机', '音箱', '音响'], emoji: '🎧' },
  { keys: ['充电宝', '充电器', '充电头', '数据线', '插线板', '插座'], emoji: '🔋' },
  { keys: ['键盘', '鼠标', '显示器', '屏幕', '投影仪', '打印机', '路由器'], emoji: '🖨️' },
  { keys: ['相机', '单反', '微单', '拍立得', '镜头'], emoji: '📷' },
  { keys: ['手表', '智能手表', '手环', 'Apple Watch'], emoji: '⌚' },
  { keys: ['台灯', '落地灯', '吸顶灯', '灯泡', '灯管'], emoji: '💡' },
  { keys: ['电池', '5号电池', '7号电池', '纽扣电池'], emoji: '🔋' },

  // 家居
  { keys: ['被子', '棉被', '羽绒被', '蚕丝被', '毛毯', '毯子', '电热毯'], emoji: '🛏️' },
  { keys: ['枕头', '枕芯', '抱枕', '靠枕'], emoji: '🛏️' },
  { keys: ['床单', '被罩', '床笠', '枕套', '四件套'], emoji: '🛏️' },
  { keys: ['窗帘', '遮光帘', '纱帘'], emoji: '🪟' },
  { keys: ['沙发', '茶几', '电视柜', '餐桌', '椅子', '鞋柜', '衣柜', '书柜', '书架', '床头柜'], emoji: '🛋️' },
  { keys: ['锅', '炒锅', '平底锅', '汤锅', '炖锅', '砂锅', '高压锅', '电饭煲', '空气炸锅', '微波炉', '烤箱', '蒸锅', '煎锅'], emoji: '🍳' },
  { keys: ['碗', '盘子', '碟子', '筷子', '勺子', '叉子', '刀', '砧板', '饭盒', '保鲜盒'], emoji: '🥢' },
  { keys: ['杯子', '水杯', '保温杯', '玻璃杯', '马克杯', '一次性杯', '吸管杯'], emoji: '🥛' },
  { keys: ['壶', '热水壶', '保温壶', '茶壶', '咖啡壶'], emoji: '♨️' },

  // 文具办公
  { keys: ['笔', '铅笔', '圆珠笔', '中性笔', '钢笔', '马克笔', '荧光笔', '蜡笔', '彩笔'], emoji: '✏️' },
  { keys: ['本子', '笔记本', '日记本', '便签', '便利贴', '草稿纸'], emoji: '📓' },
  { keys: ['胶带', '透明胶', '双面胶', '胶水', '固体胶', '修正带'], emoji: '📎' },
  { keys: ['剪刀', '美工刀', '裁纸刀'], emoji: '✂️' },
  { keys: ['订书机', '回形针', '图钉', '大头针', '长尾夹'], emoji: '📌' },
  { keys: ['文件袋', '文件夹', '档案盒', '资料册'], emoji: '📁' },
  { keys: ['书', '杂志', '漫画', '小说', '教材', '词典', '字典'], emoji: '📚' },

  // 宠物
  { keys: ['猫粮', '狗粮', '猫砂', '宠物粮', '罐头', '冻干', '猫条'], emoji: '🐾' },

  // 其他 fallback
  { keys: ['烟', '香烟', '打火机'], emoji: '🚬' },
  { keys: ['伞', '雨伞', '遮阳伞'], emoji: '☂️' },
]

function matchCoverEmoji(name) {
  if (!name) return '📦'
  const lower = name.toLowerCase()
  for (const item of DEFAULT_COVER_MAP) {
    for (const key of item.keys) {
      if (lower.includes(key.toLowerCase())) {
        return item.emoji
      }
    }
  }
  return '📦'
}

Page({
  data: {
    isEdit: false,
    itemId: '',
    isRecording: false,
    form: {
      name: '',
      categoryId: '',
      locationId: '',
      purchaseDate: '',
      productionDate: '',
      validityDays: '',
      expirationDate: '',
      quantity: '',
      unit: '',
      unitPrice: '',
      totalPrice: '',
      source: '',
      alertThreshold: '',
      remark: '',
      isDepleted: false,
      usedQuantity: ''
    },
    categories: [],
    locations: [],
    categoryIndex: -1,
    locationIndex: -1,
    categoryName: '',
    locationName: '',
    subLocationName: '',
    subLocationIndex: -1,
    selectedLocation: null,
    tempImages: [],
    uploadedImages: [],
    sourceOptions: loadSourceOptions(),
    sourceIndex: -1,
    unitOptions: loadUnitOptions(),
    unitIndex: 0
  },

  async onLoad(options) {
    // 初始化录音（配合百度语音识别）
    this.initRecorder()

    try {
      await Promise.all([this.loadCategories(), this.loadLocations()])
    } catch (e) {
      console.error('加载基础数据失败', e)
      wx.showToast({ title: '数据加载失败', icon: 'none' })
    }

    if (options.id) {
      wx.setNavigationBarTitle({ title: '编辑物品' })
      this.setData({ isEdit: true, itemId: options.id })
      try {
        await this.loadItem(options.id)
      } catch (e) {
        wx.showToast({ title: '加载物品失败', icon: 'none' })
      }
    } else {
      // 新增时默认单位为"个"
      this.setData({ 'form.unit': '个' })
    }
  },

  onShow() {
    this.setData({ sourceOptions: loadSourceOptions(), unitOptions: loadUnitOptions() })
  },

  async loadCategories() {
    try {
      const res = await dbAPI.getCategories()
      this.setData({ categories: res.data })
    } catch (e) {
      console.error('加载分类失败', e)
      this.setData({ categories: [] })
    }
  },

  async loadLocations() {
    try {
      const res = await dbAPI.getLocations()
      this.setData({ locations: res.data })
    } catch (e) {
      console.error('加载位置失败', e)
      this.setData({ locations: [] })
    }
  },

  async loadItem(id) {
    wx.showLoading({ title: '加载中' })
    try {
      const res = await dbAPI.getItem(id)
      const item = res.data
      const catIndex = this.data.categories.findIndex(c => c._id === item.categoryId)
      const locIndex = this.data.locations.findIndex(l => l._id === item.locationId)
      const loc = locIndex >= 0 ? this.data.locations[locIndex] : null
      let subLocIndex = -1
      if (loc && loc.children && item.locationSubName) {
        subLocIndex = loc.children.findIndex(c => c.name === item.locationSubName)
      }

      // 来源、购买日期和到期日从 purchaseRecords[0] 读取（兼容旧数据从顶层读取）
      const firstRecord = item.purchaseRecords && item.purchaseRecords.length > 0 ? item.purchaseRecords[0] : null
      const recordSource = firstRecord ? firstRecord.source : item.source
      const recordDate = firstRecord ? firstRecord.purchaseDate : item.purchaseDate
      const recordExpDate = firstRecord ? (firstRecord.expirationDate || item.expirationDate) : item.expirationDate

      const srcIdx = this.data.sourceOptions.findIndex(s => s === (recordSource || ''))
      const unitIdx = this.data.unitOptions.findIndex(u => u === (item.unit || ''))
      this.setData({
        form: {
          name: item.name,
          categoryId: item.categoryId || '',
          locationId: item.locationId || '',
          purchaseDate: recordDate || '',
          productionDate: item.productionDate || '',
          validityDays: item.validityDays ? String(item.validityDays) : '',
          expirationDate: recordExpDate || '',
          quantity: String(item.quantity || ''),
          unit: item.unit || '个',
          unitPrice: item.unitPrice !== undefined && item.unitPrice !== null ? String(item.unitPrice) : '',
          totalPrice: item.totalPrice !== undefined && item.totalPrice !== null ? String(item.totalPrice) : '',
          source: recordSource || '',
          alertThreshold: item.alertThreshold ? String(item.alertThreshold) : '',
          remark: item.remark || '',
          isDepleted: item.isDepleted === true,
          usedQuantity: item.usedQuantity !== undefined && item.usedQuantity !== null ? String(item.usedQuantity) : ''
        },
        tempImages: item.images || [],
        uploadedImages: item.images || [],
        categoryIndex: catIndex,
        locationIndex: locIndex,
        categoryName: catIndex >= 0 ? this.data.categories[catIndex].name : '',
        locationName: locIndex >= 0 ? loc.name : '',
        subLocationName: item.locationSubName || '',
        subLocationIndex: subLocIndex >= 0 ? subLocIndex : -1,
        selectedLocation: loc,
        sourceIndex: srcIdx,
        unitIndex: unitIdx >= 0 ? unitIdx : 0
      })
    } finally {
      wx.hideLoading()
    }
  },

  onNameInput(e) { this.setData({ 'form.name': e.detail.value }) },
  onQuantityInput(e) {
    this.setData({ 'form.quantity': e.detail.value })
    this.calcTotalPrice('quantity')
  },
  onUnitChange(e) {
    const idx = parseInt(e.detail.value)
    this.setData({
      unitIndex: idx,
      'form.unit': this.data.unitOptions[idx]
    })
  },
  onUnitPriceInput(e) {
    this.setData({ 'form.unitPrice': e.detail.value })
    this.calcTotalPrice('unitPrice')
  },
  onTotalPriceInput(e) {
    this.setData({ 'form.totalPrice': e.detail.value })
    this.calcTotalPrice('totalPrice')
  },
  onAlertInput(e) { this.setData({ 'form.alertThreshold': e.detail.value }) },
  onRemarkInput(e) { this.setData({ 'form.remark': e.detail.value }) },
  onPurchaseDateChange(e) { this.setData({ 'form.purchaseDate': e.detail.value }) },
  onProductionDateChange(e) { this.setData({ 'form.productionDate': e.detail.value }); this.calcDate('productionDate') },
  onSourceChange(e) {
    const idx = parseInt(e.detail.value)
    this.setData({
      sourceIndex: idx,
      'form.source': this.data.sourceOptions[idx]
    })
  },
  onValidityDaysInput(e) { this.setData({ 'form.validityDays': e.detail.value }); this.calcDate('validityDays') },
  onExpirationDateChange(e) { this.setData({ 'form.expirationDate': e.detail.value }); this.calcDate('expirationDate') },

  onUsedQuantityInput(e) { this.setData({ 'form.usedQuantity': e.detail.value }) },

  toggleIsDepleted() {
    const current = this.data.form.isDepleted === true
    this.setData({ 'form.isDepleted': !current })
  },

  calcTotalPrice(changedField) {
    const { unitPrice, quantity, totalPrice } = this.data.form
    const up = parseFloat(unitPrice)
    const qty = parseFloat(quantity)
    const tp = parseFloat(totalPrice)
    if (changedField === 'totalPrice') {
      // 改总价，反推单价（需要数量和总价有效）
      if (!isNaN(tp) && !isNaN(qty) && qty > 0 && tp >= 0) {
        const calc = parseFloat((tp / qty).toFixed(2))
        this.setData({ 'form.unitPrice': String(calc) })
      }
    } else {
      // 改单价或数量，算总价
      if (!isNaN(up) && !isNaN(qty) && up >= 0 && qty >= 0) {
        const calc = parseFloat((up * qty).toFixed(2))
        this.setData({ 'form.totalPrice': String(calc) })
      }
    }
  },

  calcDate(changedField) {
    const { productionDate, validityDays, expirationDate } = this.data.form
    const vd = parseInt(validityDays)
    if (changedField !== 'expirationDate' && productionDate && !isNaN(vd) && vd > 0) {
      this.setData({ 'form.expirationDate': this.addDays(productionDate, vd) })
    } else if (changedField !== 'validityDays' && productionDate && expirationDate) {
      const days = this.diffDays(productionDate, expirationDate)
      if (days >= 0) this.setData({ 'form.validityDays': String(days) })
    } else if (changedField !== 'productionDate' && !isNaN(vd) && vd > 0 && expirationDate) {
      this.setData({ 'form.productionDate': this.addDays(expirationDate, -vd) })
    }
  },

  strToDate(str) {
    const [y, m, d] = str.split('-').map(Number)
    return new Date(y, m - 1, d)
  },

  dateToStr(date) {
    const y = date.getFullYear()
    const m = String(date.getMonth() + 1).padStart(2, '0')
    const d = String(date.getDate()).padStart(2, '0')
    return `${y}-${m}-${d}`
  },

  diffDays(str1, str2) {
    return Math.round((this.strToDate(str2) - this.strToDate(str1)) / (24 * 60 * 60 * 1000))
  },

  addDays(str, days) {
    const date = this.strToDate(str)
    date.setDate(date.getDate() + parseInt(days))
    return this.dateToStr(date)
  },

  onCategoryChange(e) {
    const idx = parseInt(e.detail.value)
    const cat = this.data.categories[idx]
    this.setData({
      categoryIndex: idx,
      'form.categoryId': cat._id,
      categoryName: cat.name,
      categoryIcon: cat.icon || ''
    })
  },

  onLocationChange(e) {
    const idx = parseInt(e.detail.value)
    const loc = this.data.locations[idx]
    this.setData({
      locationIndex: idx,
      'form.locationId': loc._id,
      locationName: loc.name,
      subLocationName: '',
      subLocationIndex: -1,
      selectedLocation: loc
    })
  },

  onSubLocationChange(e) {
    const idx = parseInt(e.detail.value)
    const children = this.data.selectedLocation ? this.data.selectedLocation.children || [] : []
    const sub = children[idx]
    this.setData({
      subLocationName: sub ? sub.name : '',
      subLocationIndex: idx
    })
  },

  // ---------- 语音输入（百度语音识别） ----------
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
          const name = (this.data.form.name + text).slice(0, 50)
          this.setData({ 'form.name': name })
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

  startVoiceInput() {
    if (!this.recorder) {
      wx.showToast({ title: '语音功能未就绪', icon: 'none' })
      return
    }
    this.recorder.start({
      duration: 30000,
      sampleRate: 16000,
      numberOfChannels: 1,
      encodeBitRate: 48000,
      format: 'pcm'
    })
  },

  stopVoiceInput() {
    if (this.recorder && this.data.isRecording) {
      this.recorder.stop()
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
  },

  chooseImage() {
    wx.chooseMedia({
      count: 9 - this.data.tempImages.length,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      success: (res) => {
        const newPaths = res.tempFiles.map(f => f.tempFilePath)
        this.setData({
          tempImages: [...this.data.tempImages, ...newPaths]
        })
      }
    })
  },

  async onNormalRemoveBg(e) {
    const idx = e.currentTarget.dataset.index
    const src = this.data.tempImages[idx]
    wx.showLoading({ title: '普通抠图中', mask: true })
    try {
      const newPath = await this.removeBackground(src)
      const images = [...this.data.tempImages]
      images[idx] = newPath
      this.setData({ tempImages: images })
      wx.showToast({ title: '抠图完成', icon: 'success' })
    } catch (err) {
      console.error('普通抠图失败', err)
      wx.showToast({ title: '抠图失败', icon: 'none' })
    } finally {
      wx.hideLoading()
    }
  },

  async onAIRemoveBg(e) {
    const idx = e.currentTarget.dataset.index
    const src = this.data.tempImages[idx]
    const apiKey = getApp().globalData.removeBgApiKey
    if (!apiKey) {
      wx.showModal({
        title: '需要配置 API Key',
        content: 'AI 抠图使用 remove.bg 服务，每月 50 张免费。\n\n1. 前往 https://www.remove.bg/api 注册账号\n2. 获取 API Key\n3. 在 app.js 中填入 removeBgApiKey',
        showCancel: false,
        confirmText: '知道了'
      })
      return
    }

    const usage = this.getRemoveBgUsage()
    const FREE_LIMIT = 50
    const remaining = Math.max(0, FREE_LIMIT - usage.count)
    if (remaining <= 0) {
      wx.showModal({
        title: '免费额度已用完',
        content: '本月 50 张免费额度已用完，下个月自动恢复。',
        showCancel: false,
        confirmText: '知道了'
      })
      return
    }

    const confirm = await new Promise((resolve) => {
      wx.showModal({
        title: '确认使用 AI 抠图？',
        content: `本月已用 ${usage.count} 张，剩余 ${remaining} 张免费额度（每月 50 张）。`,
        confirmText: '确认使用',
        cancelText: '取消',
        success: (res) => resolve(res.confirm)
      })
    })
    if (!confirm) return

    wx.showLoading({ title: 'AI抠图中', mask: true })
    try {
      const newPath = await this.callRemoveBg(src, apiKey)
      this.incrementRemoveBgUsage()
      const images = [...this.data.tempImages]
      images[idx] = newPath
      this.setData({ tempImages: images })
      wx.showToast({ title: 'AI抠图完成', icon: 'success' })
    } catch (err) {
      console.error('AI抠图失败', err)
      wx.showToast({ title: 'AI抠图失败: ' + err.message, icon: 'none' })
    } finally {
      wx.hideLoading()
    }
  },

  removeBackground(src) {
    return new Promise((resolve, reject) => {
      const imgQuery = wx.createSelectorQuery().in(this)
      imgQuery.select('#processCanvas').fields({ node: true, size: true }).exec((res) => {
        if (!res || !res[0]) { return reject(new Error('canvas not found')) }
        const canvas = res[0].node
        const ctx = canvas.getContext('2d')

        const image = canvas.createImage()
        image.onload = () => {
          const w = image.width
          const h = image.height
          canvas.width = w
          canvas.height = h
          ctx.drawImage(image, 0, 0, w, h)

          try {
            const imgData = ctx.getImageData(0, 0, w, h)
            const data = imgData.data
            const totalPixels = w * h

            // Sample edge pixels along the border (more robust than just 4 corners)
            const step = Math.max(1, Math.floor(Math.min(w, h) / 30))
            const edgePixels = []
            for (let x = 0; x < w; x += step) {
              edgePixels.push([x, 0])
              edgePixels.push([x, h - 1])
            }
            for (let y = 0; y < h; y += step) {
              edgePixels.push([0, y])
              edgePixels.push([w - 1, y])
            }

            // K-means-like clustering to find up to 2 dominant background colors
            const clusters = []
            for (const [cx, cy] of edgePixels) {
              const i = (cy * w + cx) * 4
              const r = data[i]
              const g = data[i + 1]
              const b = data[i + 2]
              let found = false
              for (const c of clusters) {
                const d = Math.sqrt(Math.pow(r - c.r, 2) + Math.pow(g - c.g, 2) + Math.pow(b - c.b, 2))
                if (d < 25) {
                  c.r = Math.round((c.r * c.count + r) / (c.count + 1))
                  c.g = Math.round((c.g * c.count + g) / (c.count + 1))
                  c.b = Math.round((c.b * c.count + b) / (c.count + 1))
                  c.count++
                  found = true
                  break
                }
              }
              if (!found) {
                clusters.push({ r, g, b, count: 1 })
              }
            }
            clusters.sort((a, b) => b.count - a.count)
            const bgColors = clusters.slice(0, 2)

            // Compute average brightness of image for adaptive threshold
            let totalBrightness = 0
            for (let i = 0; i < data.length; i += 4) {
              totalBrightness += (data[i] + data[i + 1] + data[i + 2]) / 3
            }
            const avgBrightness = totalBrightness / totalPixels
            // Dark images need larger threshold
            const baseThreshold = avgBrightness < 80 ? 55 : (avgBrightness > 200 ? 30 : 40)
            const featherRange = 25

            for (let y = 0; y < h; y++) {
              for (let x = 0; x < w; x++) {
                const i = (y * w + x) * 4
                const r = data[i]
                const g = data[i + 1]
                const b = data[i + 2]

                // Distance to nearest background color
                let minDist = Infinity
                for (const bg of bgColors) {
                  const d = Math.sqrt(Math.pow(r - bg.r, 2) + Math.pow(g - bg.g, 2) + Math.pow(b - bg.b, 2))
                  if (d < minDist) minDist = d
                }

                // Pixels near the center get a small bonus to avoid cutting object
                const cx = w / 2
                const cy = h / 2
                const distToCenter = Math.sqrt(Math.pow(x - cx, 2) + Math.pow(y - cy, 2))
                const maxDist = Math.sqrt(cx * cx + cy * cy)
                const centerBonus = (1 - distToCenter / maxDist) * 8

                const effectiveThreshold = baseThreshold + centerBonus

                if (minDist < effectiveThreshold) {
                  data[i + 3] = 0
                } else if (minDist < effectiveThreshold + featherRange) {
                  const alpha = Math.round(((minDist - effectiveThreshold) / featherRange) * 255)
                  data[i + 3] = alpha
                }
              }
            }

            ctx.putImageData(imgData, 0, 0)
            wx.canvasToTempFilePath({
              canvas,
              fileType: 'png',
              success: (r) => resolve(r.tempFilePath),
              fail: reject
            })
          } catch (err) {
            reject(err)
          }
        }
        image.onerror = reject
        image.src = src
      })
    })
  },

  getRemoveBgUsage() {
    const now = new Date()
    const stored = wx.getStorageSync('removeBgUsage')
    if (stored && stored.year === now.getFullYear() && stored.month === now.getMonth() + 1) {
      return stored
    }
    return { year: now.getFullYear(), month: now.getMonth() + 1, count: 0 }
  },

  incrementRemoveBgUsage() {
    const usage = this.getRemoveBgUsage()
    usage.count++
    wx.setStorageSync('removeBgUsage', usage)
    return usage
  },


  callRemoveBg(src, apiKey) {
    return new Promise((resolve, reject) => {
      const fs = wx.getFileSystemManager()
      let base64
      try {
        const buffer = fs.readFileSync(src)
        base64 = wx.arrayBufferToBase64(buffer)
      } catch (e) {
        return reject(new Error('读取图片失败'))
      }

      wx.request({
        url: 'https://api.remove.bg/v1.0/removebg',
        method: 'POST',
        header: {
          'X-Api-Key': apiKey,
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        data: {
          image_file_b64: base64,
          size: 'auto'
        },
        success: (res) => {
          console.log('[remove.bg] status:', res.statusCode, 'data:', res.data)
          if (res.statusCode !== 200) {
            let msg = `请求失败 (${res.statusCode})`
            if (res.data && res.data.errors && res.data.errors[0] && res.data.errors[0].title) {
              msg = res.data.errors[0].title
            } else if (typeof res.data === 'string') {
              msg = res.data.slice(0, 200)
            }
            return reject(new Error(msg))
          }
          let resultB64 = ''
          if (res.data && res.data.data && res.data.data.result_b64) {
            resultB64 = res.data.data.result_b64
          } else if (typeof res.data === 'object') {
            // 打印完整返回结构用于排查
            console.log('[remove.bg] unexpected response:', JSON.stringify(res.data))
          }
          if (!resultB64) {
            const detail = typeof res.data === 'string'
              ? res.data.slice(0, 200)
              : JSON.stringify(res.data).slice(0, 200)
            return reject(new Error(`返回数据异常: ${detail}`))
          }
          try {
            const buf = wx.base64ToArrayBuffer(resultB64)
            const fileName = `removebg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.png`
            const filePath = `${wx.env.USER_DATA_PATH}/${fileName}`
            fs.writeFileSync(filePath, buf, 'binary')
            resolve(filePath)
          } catch (e) {
            reject(new Error('保存结果失败'))
          }
        },
        fail: (err) => {
          reject(new Error(err.errMsg || '网络请求失败'))
        }
      })
    })
  },

  previewImage(e) {
    wx.previewImage({
      current: e.currentTarget.dataset.src,
      urls: this.data.tempImages
    })
  },

  deleteImage(e) {
    const idx = e.currentTarget.dataset.index
    const images = [...this.data.tempImages]
    images.splice(idx, 1)
    this.setData({ tempImages: images })
  },

  async uploadImages() {
    const { tempImages, uploadedImages } = this.data
    const newImages = []
    for (const path of tempImages) {
      if (path.startsWith('cloud://')) {
        newImages.push(path)
      } else {
        try {
          const upRes = await dbAPI.uploadImage(path)
          newImages.push(upRes.fileID)
        } catch (e) {
          console.error('上传图片失败', e)
        }
      }
    }

    // 删除被移除的旧图
    for (const old of uploadedImages) {
      if (old.startsWith('cloud://') && !newImages.includes(old)) {
        try { await dbAPI.deleteImage(old) } catch (e) {}
      }
    }
    return newImages
  },

  async submit() {
    const { form, isEdit, itemId } = this.data
    if (!form.name.trim()) {
      wx.showToast({ title: '请输入物品名称', icon: 'none' })
      return
    }
    if (!form.locationId) {
      wx.showToast({ title: '请选择存放位置', icon: 'none' })
      return
    }

    wx.showLoading({ title: isEdit ? '保存中' : '添加中' })
    try {
      // 检查名称是否重复
      const nameQuery = await dbAPI.db.collection('items').where({
        name: dbAPI.db.command.eq(form.name.trim())
      }).get()
      const duplicate = nameQuery.data.find(i => i._id !== itemId)
      if (duplicate) {
        wx.hideLoading()
        wx.showToast({ title: '物品名称已存在', icon: 'none' })
        return
      }

      let images = await this.uploadImages()
      const subName = this.data.subLocationName
      const parentName = this.data.locationName
      const locationName = subName ? `${parentName}-${subName}` : parentName
      const userInfo = wx.getStorageSync('userInfo') || {}

      let coverEmoji = ''
      if (!images || images.length === 0) {
        coverEmoji = matchCoverEmoji(form.name.trim())
      }

      const qty = parseFloat(form.quantity) || 0
      const up = parseFloat(form.unitPrice)
      let tp = parseFloat(form.totalPrice)
      if (isNaN(tp) && !isNaN(up) && up >= 0 && qty >= 0) {
        tp = parseFloat((up * qty).toFixed(2))
      }

      const baseData = {
        name: form.name.trim(),
        categoryId: form.categoryId,
        locationId: form.locationId,
        locationSubName: subName || null,
        locationName: locationName,
        unit: form.unit.trim(),
        alertThreshold: form.alertThreshold ? parseFloat(form.alertThreshold) : null,
        remark: form.remark.trim(),
        images,
        coverEmoji
      }

      if (isEdit) {
        // 编辑：只提交基本字段（单价/总价/数量/来源/到期日等归到补货记录）
        const existRes = await dbAPI.getItem(itemId)
        const existItem = existRes.data
        const logs = existItem.logs || []
        logs.push(makeLog('edit', '编辑了物品信息'))

        // 计算新的 usedQuantity（优先使用表单输入）
        const inputUsed = parseFloat(form.usedQuantity)
        let newUsedQuantity = !isNaN(inputUsed) && inputUsed >= 0 ? inputUsed : (existItem.usedQuantity || 0)
        if (form.isDepleted) {
          const { calcItemStats } = require('../../utils/item-helper.js')
          const stats = calcItemStats(existItem)
          newUsedQuantity = stats.totalQty
        }

        await dbAPI.updateItem(itemId, {
          ...baseData,
          isDepleted: form.isDepleted === true,
          usedQuantity: newUsedQuantity,
          logs
        })
        wx.showToast({ title: '保存成功', icon: 'success' })
      } else {
        // 新建：初始数量作为第一条补货记录
        const purchaseRecords = []
        if (qty > 0) {
          purchaseRecords.push(makePurchaseRecord({
            quantity: qty,
            unitPrice: !isNaN(up) ? up : null,
            totalPrice: !isNaN(tp) ? tp : null,
            purchaseDate: form.purchaseDate || this.todayStr(),
            expirationDate: form.expirationDate || null,
            source: form.source || null,
            creator: userInfo.nickName || '',
            remark: '首次添加'
          }))
        }
        const logs = [makeLog('add', `添加了物品，初始数量 ${qty} ${form.unit || '件'}`, qty)]
        await dbAPI.addItem({
          ...baseData,
          purchaseRecords,
          isDepleted: form.isDepleted === true,
          usedQuantity: form.isDepleted ? qty : 0,
          logs
        })
        wx.showToast({ title: '添加成功', icon: 'success' })
      }

      setTimeout(() => {
        wx.navigateBack()
      }, 800)
    } catch (e) {
      console.error(e)
      wx.showToast({ title: isEdit ? '保存失败' : '添加失败', icon: 'none' })
    } finally {
      wx.hideLoading()
    }
  },

  todayStr() {
    const d = new Date()
    const pad = n => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
  }
})
