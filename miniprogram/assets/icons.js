/**
 * 昭和复古线条风图标库
 * 所有图标均为 base64 SVG，可直接用于 image src 或 background-image
 * 风格：形象化 + 填充色，暖调复古配色
 */

const _encode = (svg) => {
  const b = typeof wx !== 'undefined'
    ? wx.arrayBufferToBase64(new Uint8Array([...svg].map(c => c.charCodeAt(0))))
    : btoa(unescape(encodeURIComponent(svg)))
  return `data:image/svg+xml;base64,${b}`
}

const _svg = (content, color = '#4A4540', size = 48) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${content}</svg>`

const ICONS = {
  // ===== 分类图标（形象化 + 填充色）=====
  category_all: _encode(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect x="10" y="20" width="28" height="20" rx="3" fill="#F5ECE0" stroke="#A89F93" stroke-width="2" stroke-linejoin="round"/><path d="M10 20 L24 10 L38 20" fill="#FFF" stroke="#A89F93" stroke-width="2" stroke-linejoin="round"/><line x1="20" y1="20" x2="20" y2="26" stroke="#A89F93" stroke-width="2"/><line x1="28" y1="20" x2="28" y2="26" stroke="#A89F93" stroke-width="2"/></svg>`),
  category_clothes: _encode(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path d="M16 8 L12 16 L16 18 L16 42 L32 42 L32 18 L36 16 L32 8 Q24 12 16 8Z" fill="#FDF0ED" stroke="#D9665B" stroke-width="2" stroke-linejoin="round"/><line x1="20" y1="18" x2="20" y2="26" stroke="#D9665B" stroke-width="2"/><line x1="28" y1="18" x2="28" y2="26" stroke="#D9665B" stroke-width="2"/></svg>`),
  category_medicine: _encode(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect x="12" y="10" width="24" height="12" rx="6" fill="#D9665B" stroke="#C0554B" stroke-width="2"/><rect x="12" y="26" width="24" height="12" rx="6" fill="#FFF" stroke="#D9665B" stroke-width="2"/><line x1="12" y1="16" x2="36" y2="16" stroke="#C0554B" stroke-width="2"/><line x1="12" y1="32" x2="36" y2="32" stroke="#D9665B" stroke-width="2"/></svg>`),
  category_skincare: _encode(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect x="18" y="6" width="12" height="18" rx="3" fill="#FDF0ED" stroke="#D9665B" stroke-width="2"/><ellipse cx="24" cy="28" rx="10" ry="6" fill="#D9665B" stroke="#C0554B" stroke-width="2"/><rect x="20" y="4" width="8" height="4" rx="1" fill="#D9665B" stroke="none"/><line x1="20" y1="12" x2="28" y2="12" stroke="#D9665B" stroke-width="1.5"/><line x1="20" y1="16" x2="28" y2="16" stroke="#D9665B" stroke-width="1.5"/></svg>`),
  category_kitchen: _encode(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><ellipse cx="24" cy="32" rx="14" ry="8" fill="#FDF6E9" stroke="#E8A838" stroke-width="2"/><path d="M10 32 L10 24 Q10 16 24 16 Q38 16 38 24 L38 32" fill="none" stroke="#E8A838" stroke-width="2"/><line x1="24" y1="6" x2="24" y2="16" stroke="#E8A838" stroke-width="2"/><line x1="20" y1="6" x2="28" y2="6" stroke="#E8A838" stroke-width="2"/></svg>`),
  category_electronics: _encode(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect x="6" y="10" width="36" height="24" rx="3" fill="#F0F5FF" stroke="#4A4540" stroke-width="2"/><line x1="6" y1="18" x2="42" y2="18" stroke="#4A4540" stroke-width="1.5"/><rect x="18" y="38" width="12" height="4" rx="1" fill="#4A4540" stroke="none"/><rect x="16" y="34" width="16" height="4" rx="1" fill="#D5C4B0" stroke="none"/></svg>`),
  category_food: _encode(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><ellipse cx="24" cy="38" rx="14" ry="6" fill="#FDF6E9" stroke="#E8A838" stroke-width="2"/><path d="M12 38 Q12 18 24 14 Q36 18 36 38" fill="#FDF6E9" stroke="#E8A838" stroke-width="2"/><line x1="20" y1="10" x2="20" y2="14" stroke="#E8A838" stroke-width="2"/><line x1="24" y1="8" x2="24" y2="14" stroke="#E8A838" stroke-width="2"/><line x1="28" y1="10" x2="28" y2="14" stroke="#E8A838" stroke-width="2"/></svg>`),
  category_cleaning: _encode(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect x="18" y="6" width="12" height="14" rx="2" fill="#F0F5FF" stroke="#4A4540" stroke-width="2"/><path d="M16 20 L32 20 L30 40 L18 40Z" fill="#F0F5FF" stroke="#4A4540" stroke-width="2"/><line x1="21" y1="10" x2="27" y2="10" stroke="#4A4540" stroke-width="1.5"/><line x1="20" y1="26" x2="28" y2="26" stroke="#4A4540" stroke-width="1.5"/><circle cx="24" cy="32" r="2" fill="#4A4540" stroke="none"/></svg>`),
  category_daily: _encode(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect x="18" y="6" width="12" height="22" rx="3" fill="#F5ECE0" stroke="#A89F93" stroke-width="2"/><line x1="18" y1="14" x2="30" y2="14" stroke="#A89F93" stroke-width="1.5"/><line x1="18" y1="18" x2="30" y2="18" stroke="#A89F93" stroke-width="1.5"/><path d="M20 28 Q24 36 28 28" fill="none" stroke="#A89F93" stroke-width="2"/></svg>`),
  category_books: _encode(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path d="M10 8 Q24 14 38 8 L38 40 Q24 46 10 40Z" fill="#F5ECE0" stroke="#A89F93" stroke-width="2" stroke-linejoin="round"/><line x1="24" y1="11" x2="24" y2="43" stroke="#A89F93" stroke-width="2"/><line x1="14" y1="18" x2="20" y2="20" stroke="#A89F93" stroke-width="1.5"/><line x1="14" y1="24" x2="20" y2="26" stroke="#A89F93" stroke-width="1.5"/><line x1="28" y1="20" x2="34" y2="18" stroke="#A89F93" stroke-width="1.5"/><line x1="28" y1="26" x2="34" y2="24" stroke="#A89F93" stroke-width="1.5"/></svg>`),
  category_toys: _encode(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><circle cx="24" cy="26" r="14" fill="#FDF0ED" stroke="#D9665B" stroke-width="2"/><circle cx="18" cy="22" r="2" fill="#D9665B" stroke="none"/><circle cx="30" cy="22" r="2" fill="#D9665B" stroke="none"/><path d="M18 32 Q24 36 30 32" fill="none" stroke="#D9665B" stroke-width="2"/><circle cx="10" cy="10" r="3" fill="#E8A838" stroke="none"/><circle cx="38" cy="10" r="3" fill="#5B8C5A" stroke="none"/></svg>`),
  category_tools: _encode(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path d="M14 14 L22 22" stroke="#4A4540" stroke-width="2" stroke-linecap="round"/><circle cx="24" cy="24" r="6" fill="#F0F5FF" stroke="#4A4540" stroke-width="2"/><path d="M26 26 L36 36" stroke="#4A4540" stroke-width="2" stroke-linecap="round"/><circle cx="38" cy="38" r="3" fill="#4A4540" stroke="none"/></svg>`),
  category_drink: _encode(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path d="M14 8 L16 42 Q16 44 24 44 Q32 44 32 42 L34 8Z" fill="#FDF6E9" stroke="#E8A838" stroke-width="2" stroke-linejoin="round"/><ellipse cx="24" cy="8" rx="10" ry="3" fill="#FDF6E9" stroke="#E8A838" stroke-width="2"/><line x1="16" y1="16" x2="32" y2="16" stroke="#E8A838" stroke-width="1.5"/><path d="M34 12 Q40 16 38 24 Q36 30 34 28" fill="none" stroke="#E8A838" stroke-width="2"/></svg>`),

  // ===== TabBar 图标（48px，线条风）=====
  tab_list:       _encode(_svg(`<line x1="8" y1="14" x2="40" y2="14"/><line x1="8" y1="24" x2="40" y2="24"/><line x1="8" y1="34" x2="40" y2="34"/>`, '#A89F93')),
  tab_list_active:_encode(_svg(`<line x1="8" y1="14" x2="40" y2="14" stroke-width="4"/><line x1="8" y1="24" x2="40" y2="24" stroke-width="4"/><line x1="8" y1="34" x2="40" y2="34" stroke-width="4"/>`, '#D9665B')),

  // ===== 操作图标（24px）=====
  search:    _encode(_svg(`<circle cx="10" cy="10" r="7"/><line x1="15" y1="15" x2="21" y2="21"/>`, '#4A4540', 24)),
  add:       _encode(_svg(`<line x1="12" y1="4" x2="12" y2="20"/><line x1="4" y1="12" x2="20" y2="12"/>`, '#4A4540', 24)),
  edit:      _encode(_svg(`<path d="M14 4 L19 9 L9 19 L4 19 L4 14Z"/><line x1="12" y1="6" x2="6" y2="12"/>`, '#4A4540', 24)),
  trash:     _encode(_svg(`<rect x="3" y="5" width="18" height="4" rx="1"/><path d="M5 9 L6 21 Q6 22 7 22 L17 22 Q18 22 18 21 L19 9"/><line x1="9" y1="12" x2="9" y2="18"/><line x1="12" y1="12" x2="12" y2="18"/><line x1="15" y1="12" x2="15" y2="18"/>`, '#4A4540', 24)),
  voice:     _encode(_svg(`<rect x="8" y="2" width="8" height="12" rx="4"/><path d="M4 10 Q4 18 12 18 Q20 18 20 10"/><line x1="12" y1="18" x2="12" y2="22"/><line x1="9" y1="22" x2="15" y2="22"/>`, '#4A4540', 24)),
  camera:    _encode(_svg(`<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 10 L6 6 L10 6"/><circle cx="12" cy="13" r="4"/><line x1="16" y1="8" x2="18" y2="8"/>`, '#4A4540', 24)),
  location:  _encode(_svg(`<path d="M12 2 Q20 2 20 12 Q20 20 12 22 Q4 20 4 12 Q4 2 12 2Z"/><circle cx="12" cy="11" r="3"/>`, '#4A4540', 24)),
  calendar:  _encode(_svg(`<rect x="2" y="4" width="20" height="18" rx="2"/><line x1="2" y1="9" x2="22" y2="9"/><line x1="7" y1="2" x2="7" y2="6"/><line x1="17" y1="2" x2="17" y2="6"/><line x1="6" y1="14" x2="6" y2="14" stroke-width="3"/><line x1="12" y1="14" x2="12" y2="14" stroke-width="3"/><line x1="18" y1="14" x2="18" y2="14" stroke-width="3"/>`, '#4A4540', 24)),
  tag:       _encode(_svg(`<path d="M2 10 L12 2 L22 10 L22 20 L12 22 L2 20Z"/><circle cx="12" cy="12" r="2"/>`, '#4A4540', 24)),
  arrow_left: _encode(_svg(`<line x1="14" y1="4" x2="6" y2="12"/><line x1="6" y1="12" x2="14" y2="20"/>`, '#4A4540', 24)),
  arrow_right: _encode(_svg(`<line x1="6" y1="4" x2="14" y2="12"/><line x1="14" y1="12" x2="6" y2="20"/>`, '#4A4540', 24)),
  arrow_down: _encode(_svg(`<line x1="4" y1="8" x2="12" y2="16"/><line x1="12" y1="16" x2="20" y2="8"/>`, '#4A4540', 24)),
  more:      _encode(_svg(`<circle cx="6" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="18" cy="12" r="1.5" fill="currentColor" stroke="none"/>`, '#4A4540', 24)),
}

/**
 * 分类映射表：名称 -> { icon, color }
 * 用于替换 emoji 为统一图标
 */
const CATEGORY_MAP = {
  '全部':     { icon: ICONS.category_all,      color: '#F5ECE0' },
  '衣物':     { icon: ICONS.category_clothes,  color: '#FDF0ED' },
  '药品':     { icon: ICONS.category_medicine, color: '#FDF0ED' },
  '护肤品':   { icon: ICONS.category_skincare, color: '#FDF0ED' },
  '厨房用品': { icon: ICONS.category_kitchen,  color: '#FDF6E9' },
  '电子产品': { icon: ICONS.category_electronics, color: '#F0F5FF' },
  '食品':     { icon: ICONS.category_food,     color: '#FDF6E9' },
  '清洁用品': { icon: ICONS.category_cleaning, color: '#F0F5FF' },
  '日用品':   { icon: ICONS.category_daily,    color: '#F5ECE0' },
  '书籍':     { icon: ICONS.category_books,    color: '#F5ECE0' },
  '玩具':     { icon: ICONS.category_toys,     color: '#FDF0ED' },
  '工具':     { icon: ICONS.category_tools,    color: '#F0F5FF' },
  '饮料':     { icon: ICONS.category_drink,    color: '#FDF6E9' },
}

/**
 * 根据分类名获取图标数据
 */
function getCategoryIcon(name) {
  return CATEGORY_MAP[name] || { icon: ICONS.category_all, color: '#F5ECE0' }
}

/**
 * 根据分类名获取图标 URL（供 wxml 直接绑定）
 */
function getCategoryIconUrl(name) {
  return getCategoryIcon(name).icon
}

/**
 * 根据分类名获取背景色
 */
function getCategoryColor(name) {
  return getCategoryIcon(name).color
}

module.exports = {
  ICONS,
  CATEGORY_MAP,
  getCategoryIcon,
  getCategoryIconUrl,
  getCategoryColor,
}
