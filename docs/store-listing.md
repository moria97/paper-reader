# Chrome 商店资料

## 基本信息

- 名称：论文中文阅读助手
- 当前扩展版本：1.0.4
- 简介（与 manifest 保持一致）：使用自己的 OpenAI 兼容 API，中英对照阅读 arXiv HTML 与技术文章。
- 源码与支持：https://github.com/moria97/paper-reader
- 隐私说明：https://github.com/moria97/paper-reader/blob/main/docs/privacy.md

## 描述草稿

使用自己的 API 与模型，在英文论文和技术文章下方逐段显示中文译文，保留英文原文、公式和行内代码。

支持 arXiv HTML 与普通 HTTP(S) 网页。页面控制条提供暂停、继续、显隐中文、移除译文和重试失败段落。本机缓存成功译文，减少重复请求。

使用前需要填写 OpenAI Chat Completions 兼容 API 的 Base URL、API Key 和 Model。扩展本身不提供模型服务或 API 额度；所选服务商可能按调用计费。未命中缓存的正文会发送到用户配置的服务商，API 设置与译文缓存在本机保存。

不支持 PDF、浏览器内部页面、iframe 内文与 Shadow DOM 正文。部分页面布局存在兼容性限制；1.0.4 的表格和暂停边界问题见仓库中的已知问题说明。

## 图形素材

| 文件 | 规格 | 内容 |
| --- | --- | --- |
| [store-icon-128.png](../assets/store-icon-128.png) | 128×128，RGBA PNG | 约 96×96 的图形，四周各 16 px 透明留白。 |
| [screenshot-01-bilingual-1280x800.png](../assets/screenshot-01-bilingual-1280x800.png) | 1280×800，RGB PNG | 原文、中文、公式与翻译控制条。 |
| [screenshot-02-api-settings-1280x800.png](../assets/screenshot-02-api-settings-1280x800.png) | 1280×800，RGB PNG | API 配置与本机缓存说明。 |

截图来自实际 HTML/CSS/JS 渲染，再加入展示文案和边框。论文、译文、服务商地址、模型与密钥均为演示内容，未请求真实 API。

## 权限说明草稿

- `storage`：本机保存用户 API 设置与翻译缓存。
- `activeTab`：用户点击扩展后访问当前网页。
- `scripting`：提取正文、插入中文译文和页面控制条。
- 可选 HTTP(S) 主机权限：支持用户配置不同服务商的 API 域名；保存设置时按实际域名申请，后台请求仅使用已保存的 API 地址。

上架后台的数据披露应与实际代码及[隐私说明](privacy.md)一致。素材已准备完成，不表示扩展已经通过审核或已经上架。

## 重制截图

在本机创建 Python 虚拟环境，安装开发用的图像依赖和 Chromium：

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r assets/source/requirements.txt
.venv/bin/python -m playwright install chromium
.venv/bin/python assets/source/generate-screenshots.py
```

中文排版使用本机安装的 Noto Sans SC；字体未打包进仓库。Windows 可使用 `.venv/Scripts/python.exe` 运行。Linux 若缺少浏览器系统依赖，可在安装 Chromium 时使用 `--with-deps`。

图标使用内置 image_gen 基于原有标识生成，提示词见 [icon-prompt.txt](../assets/source/icon-prompt.txt)，原始标识见 [extension-logo-original.png](../assets/source/extension-logo-original.png)。扩展内的各尺寸运行时图标保留原版本。

官方参考：[素材规格](https://developer.chrome.com/docs/webstore/images)、[填写商店信息](https://developer.chrome.com/docs/webstore/cws-dashboard-listing)、[用户数据说明](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq)。
