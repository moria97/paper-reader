# Paper Reader · 论文中文阅读助手

<img src="assets/store-icon-128.png" alt="Paper Reader 图标" width="96" height="96">

使用自己的 OpenAI Chat Completions 兼容 API，在英文论文与技术文章下方逐段显示中文译文，保留原文、公式与行内代码。

Chrome Manifest V3 扩展，当前版本 **1.0.4**。安装使用无需 npm，也无需构建；运行测试才需要开发环境。

![中英对照阅读示例](assets/screenshot-01-bilingual-1280x800.png)

## 功能

- 中英逐段对照，适用于 arXiv HTML 和普通 HTTP(S) 技术文章。
- 用占位符保留公式、行内代码和 arXiv 引用，跳过独立公式、代码块、作者信息与参考文献。
- 页面控制条支持暂停、继续、显隐中文、移除译文，以及单独重试失败段落。
- 自定义 Base URL、API Key 和 Model，连接用户选择的兼容服务商。
- 本机缓存成功译文，刷新或重新打开文章后可复用；缓存最多 1000 段、约 4 MiB。
- 手动启动翻译，API 请求由扩展后台发送，按需申请所配置 API 域名的访问权限。

## 安装和使用

1. 克隆仓库，或在 GitHub 点击 **Code → Download ZIP** 并解压。
2. 打开 `chrome://extensions`，开启「开发者模式」。
3. 点击「加载已解压的扩展程序」，选择仓库内的 **`paper-translator/` 文件夹**。
4. 固定扩展图标，打开弹窗中的「API 设置」，填写下面三个参数。

| 参数 | 说明 |
| --- | --- |
| Base URL | 通常填到 `/v1`，如 `https://api.example.com/v1`；也支持完整 `/chat/completions` 地址，不会自动补 `/v1`。 |
| API Key | 所选择服务商提供的密钥。不要提交到仓库或公开截图。 |
| Model | 服务商实际提供的模型 ID。 |

5. 点击「保存设置」并授权 API 域名，再点击「测试连接」。
6. 打开论文的 **HTML 页面**，点击扩展的「开始 / 继续翻译」。关闭弹窗后仍可在页面右下角查看进度。

![API 设置示例](assets/screenshot-02-api-settings-1280x800.png)

两张截图均使用演示参数、原创示例论文与演示译文，不代表某个 API 已连接或真实模型的翻译质量。

## 数据与隐私

API 设置、密钥和译文缓存在本机 `chrome.storage.local` 中保存，不做 Chrome 同步，存储未加密。密钥在向用户配置的 API 发起请求时作为认证信息发送；未命中缓存的正文也会发送给该服务商，可能产生调用费用。

扩展没有自有翻译服务器、统计上报或远程脚本。译文缓存按正文、规范化 API 地址、模型和翻译规则版本区分；不额外保存原始正文，公式副本来自当前网页。完整说明见[隐私说明](docs/privacy.md)。

## 限制与已知问题

- 仅支持普通 HTML 网页；不支持 PDF、浏览器内部页面、Chrome 应用商店、iframe 内文和 Shadow DOM 正文。
- 单段最多 14000 字符；单次 API 请求约 24 秒超时。翻译质量与响应速度由服务商和模型决定。
- **立即暂停的边界情况**：若后台还在读取配置或缓存，取消可能遗漏准备中的请求，随后仍发出一次 API 调用。
- **表格布局**：当前版本将单元格译文插到单元格外，部分表格可能错列。

复现步骤和建议见[已知问题](docs/known-issues.md)。已发出的请求即使被取消，也不保证服务商停止计费。

## 开发和验证

需要 Node.js 22 或以上；浏览器检查使用 Playwright Chromium。测试全部使用模拟接口，不调用真实付费 API。

```bash
# 单元测试，无需安装依赖
node --test tests/*.test.mjs

# 安装开发依赖和测试浏览器
npm ci
npx playwright install chromium

# 单元测试与浏览器检查
npm run test:all
```

Linux 上如缺少浏览器系统依赖，可用 `npx playwright install --with-deps chromium`。也可通过环境变量 `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` 指定已有 Chromium 的路径。

GitHub Actions 会在 push 和 pull request 时运行相同的单元测试、浏览器检查和打包验证。

## 打包

安装 Python 3 后运行：

```bash
python3 scripts/package.py
```

输出 `dist/paper-reader-1.0.4.zip`，ZIP 根目录包含 `manifest.json`，仅包含扩展运行所需文件。商店素材、测试、开发依赖与文档分别保留在仓库中。

## 目录

```text
paper-translator/       可直接加载的 Chrome 扩展
tests/                 API、缓存、后台与浏览器检查
assets/                128×128 图标、两张 1280×800 商店截图
assets/source/         原始标识、图标提示词、截图生成脚本
docs/                  隐私、商店上架资料、已知问题与图标设计说明
scripts/package.py     扩展打包脚本（仅用 Python 标准库）
.github/workflows/     自动验证
```

[商店资料与素材说明](docs/store-listing.md) · [历史检查报告](assets/review.txt) · [贡献说明](CONTRIBUTING.md)

## 许可证

本项目采用 [MIT License](LICENSE)。
