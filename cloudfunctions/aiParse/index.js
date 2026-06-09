const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY
const DEEPSEEK_API_URL = 'https://api.deepseek.com/chat/completions'

const SYSTEM_PROMPT = `你是一个家庭物品管家的语义解析助手。用户通过自然语言描述物品操作，你需要解析出以下结构化信息：

请严格返回以下 JSON 格式（不要包含 markdown 代码块标记）：
{
  "intent": "purchase|use|delete|query",
  "itemName": "物品名称（去除数量、单位、动词后的核心名称）",
  "quantity": 数量（整数，没有提到则默认为1）,
  "unit": "单位（如包、瓶、个、kg、件等，没有提到则默认为件）",
  "source": "来源（如淘宝、京东、拼多多、天猫、山姆、Costco、盒马、永辉、沃尔玛、麦德龙、宜家、名创优品、屈臣氏、便利店、超市、商场、线下、线上、代购、团购、别人送、赠品、抽奖、兑换、积分换等，没有提到则null）",
  "purchaseDate": "购入日期（YYYY-MM-DD格式，如'今天'用当天日期，'昨天'用昨天日期，'前天'用前天日期，'上周'用7天前日期，'上个月'用30天前日期，未提到则null）",
  "expirationDate": "到期日期（YYYY-MM-DD格式，如'保质期到2025年8月'→'2025-08-31'，'有效期180天'从购入日期推算，未提到则null）",
  "confidence": 0.0到1.0之间的置信度
}

规则：
1. intent 含义：
   - purchase：新增/购买/收到/获得/抽到/中奖/别人送/兑换/囤货等导致物品数量增加的场景
   - use：使用/消耗/吃完/喝完/用完/用光/吃掉/喝掉等导致物品数量减少的场景
   - delete：删除/扔掉/丢掉/清空/移除等
   - query：询问/查询/还剩多少/找一下等查询类

2. itemName 提取规则：
   - 去掉数量词、单位、动词前缀
   - 示例：
     "买了一包盐" → "盐"
     "抽奖抽到10个金条" → "金条"
     "别人送了我两袋大米" → "大米"
     "盐用完了" → "盐"
     "帮我查一下大米还剩多少" → "大米"

3. quantity 提取规则：
   - 阿拉伯数字直接转换
   - 中文数字：一=1, 二/两=2, 三=3, 四=4, 五=5, 六=6, 七=7, 八=8, 九=9, 十=10
   - 没提到数量默认为1

4. unit 提取规则：
   - 紧跟在数字后面的量词就是单位
   - 常见单位：包、袋、瓶、盒、个、件、kg、斤、升、L、ml、支、罐、桶、箱、双、套、把、张、条、根、块、片、粒、颗、杯、碗、盘、卷、提
   - 没有明确单位则默认为"件"

5. source 提取规则：
   - 识别购买/获得渠道关键词：淘宝、京东、拼多多、天猫、山姆、Costco、盒马、永辉、沃尔玛、麦德龙、宜家、名创优品、屈臣氏、便利店、超市、商场、线下、线上、代购、团购、别人送、朋友送、赠品、抽奖、兑换、积分换
   - 示例："淘宝买了两包盐" → source:"淘宝"；"别人送了我一盒巧克力" → source:"别人送"
   - 没有提到来源则返回 null

6. purchaseDate 提取规则：
   - 明确日期："2024年1月15日买的" → "2024-01-15"；"1月15号" → 当年"01-15"
   - 相对日期："今天"→当天日期，"昨天"→昨天日期，"前天"→前天日期，"上周"→7天前，"上个月"→30天前
   - 未提到则返回 null

7. expirationDate 提取规则：
   - 明确到期日："保质期到2025年8月" → "2025-08-31"；"2025年12月过期" → "2025-12-31"
   - 有效期推算："保质期180天" → 从 purchaseDate 往后推180天；若 purchaseDate 为null则从当天推
   - 未提到则返回 null

8. confidence 规则：
   - 0.9-1.0：非常明确的意图，关键词清晰
   - 0.7-0.9：意图较明确，但表述略有模糊
   - 0.5-0.7：意图不太确定，可能有歧义
   - 低于0.5：无法确定意图，返回 query
`

exports.main = async (event) => {
  const { text } = event
  if (!text || !text.trim()) {
    return { success: false, error: '缺少文本参数' }
  }

  if (!DEEPSEEK_API_KEY) {
    return { success: false, error: '未配置 DEEPSEEK_API_KEY，请在云函数环境变量中设置' }
  }

  try {
    const res = await cloud.callContainer ?
      // 如果在容器环境中，使用云调用
      await callDeepSeek(text) :
      await callDeepSeek(text)

    return { success: true, data: res }
  } catch (err) {
    console.error('[aiParse] error:', err)
    return { success: false, error: err.message || '调用失败' }
  }
}

async function callDeepSeek(text) {
  const payload = {
    model: 'deepseek-chat',
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: text }
    ],
    temperature: 0.1,
    max_tokens: 256
  }

  return new Promise((resolve, reject) => {
    const https = require('https')
    const url = new URL(DEEPSEEK_API_URL)

    const data = JSON.stringify(payload)
    const options = {
      hostname: url.hostname,
      path: url.pathname,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${DEEPSEEK_API_KEY}`,
        'Content-Length': Buffer.byteLength(data)
      }
    }

    const req = https.request(options, (res) => {
      let body = ''
      res.on('data', (chunk) => { body += chunk })
      res.on('end', () => {
        try {
          const json = JSON.parse(body)
          if (json.error) {
            return reject(new Error(json.error.message || 'DeepSeek API error'))
          }
          const content = json.choices && json.choices[0] && json.choices[0].message && json.choices[0].message.content
          if (!content) {
            return reject(new Error('DeepSeek 返回内容为空'))
          }

          // 尝试提取 JSON
          const parsed = extractJson(content)
          if (!parsed) {
            return reject(new Error('无法解析返回结果'))
          }

          // 规范化
          parsed.quantity = parseInt(parsed.quantity) || 1
          parsed.confidence = parseFloat(parsed.confidence) || 0.5
          if (!parsed.unit) parsed.unit = '件'
          if (!parsed.itemName) parsed.itemName = text.trim()

          resolve(parsed)
        } catch (e) {
          reject(new Error(`解析响应失败: ${e.message}`))
        }
      })
    })

    req.on('error', (err) => reject(err))
    req.write(data)
    req.end()

    // 超时保护
    req.setTimeout(15000, () => {
      req.destroy()
      reject(new Error('请求超时'))
    })
  })
}

function extractJson(content) {
  // 尝试直接解析
  try {
    return JSON.parse(content)
  } catch (e) {}

  // 尝试提取 ```json ... ``` 代码块
  const codeBlockMatch = content.match(/```(?:json)?\s*([\s\S]*?)```/)
  if (codeBlockMatch) {
    try {
      return JSON.parse(codeBlockMatch[1].trim())
    } catch (e) {}
  }

  // 尝试提取最外层的花括号
  const braceMatch = content.match(/\{[\s\S]*\}/)
  if (braceMatch) {
    try {
      return JSON.parse(braceMatch[0])
    } catch (e) {}
  }

  return null
}
