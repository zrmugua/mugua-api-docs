# 《快速开始》视觉核对

以 [Kumo 官方 Installation 页面](https://kumo-ui.com/installation/) 为版式参考，核对木瓜 API《快速开始》的浅色首屏和代码区。桌面视口为 1280 × 720，手机视口为 390 × 844。同组截图分别为 1265 × 712 与 375 × 811，按原尺寸并排核对。

- [桌面对照](<D:/Codex/.codex/visualizations/2026/12/09/01a258a2-3016-7723-8f25-da046c8affec/kumo-comparison-desktop.png>) 核对 48px 顶栏、256px 侧栏、正文宽度、标题和右侧目录。木瓜 API 的正文、标志、资料日期和控制台入口随文档展示。
- [手机参考](<D:/Codex/.codex/visualizations/2026/12/09/01a258a2-3016-7723-8f25-da046c8affec/kumo-reference-mobile.jpg>) · [手机预览](<D:/Codex/.codex/visualizations/2026/12/09/01a258a2-3016-7723-8f25-da046c8affec/kumo-quickstart-v2-mobile.jpg>) 核对顶栏、页标题、折叠目录和表格。末轮将手机标题调整为 36px、小节标题调整为 24px，实测页面无横向溢出。浏览器已加载 Inter 和 Noto Sans SC。
- [代码区](<D:/Codex/.codex/visualizations/2026/12/09/01a258a2-3016-7723-8f25-da046c8affec/kumo-quickstart-v2-code.jpg>) 核对中性底色、边框、选中标签与语法着色。静态构建已等待语法高亮完成，Bash 和 PowerShell 标签及复制行为通过浏览器检查。

已验证浅深色切换、桌面侧栏、手机导航抽屉、按标题搜索和章节跳转。构建生成一个 HTML 页面，六个原有章节锚点均通过比对。

final result: passed
