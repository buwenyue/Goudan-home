App({
  onLaunch() {
    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力')
    } else {
      wx.cloud.init({
        env: 'cloud1-d4gvhns2t5d3bbde7', // 替换为你的云开发环境 ID
        traceUser: true
      })
    }
    this.globalData = {
      // remove.bg API Key - 每月50张免费，前往 https://www.remove.bg/api 注册获取
      removeBgApiKey: 'LtQZyrBJZQyLpdmSw5UpMweq',
      // 百度语音 API - 前往 https://ai.baidu.com/tech/speech 创建应用获取
      baiduApiKey: 'NxTW9ACDPpeu0dxtovSYl8Xq',
      baiduSecretKey: 'Pv8IZsYMbgaNqmkVx8xIG1Jk1FuSQxZL'
    }
  }
})
