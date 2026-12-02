# 参与开发

欢迎通过 [Issues](https://github.com/moria97/paper-reader/issues) 报告问题，或提交 Pull Request。

## 本地开发

安装方式见 [README](README.md)。扩展源码位于 `paper-translator/`，无需构建；修改后在 `chrome://extensions` 中重新加载，再刷新目标网页。

单元测试使用 Node.js 22 或以上：

```bash
node --test tests/*.test.mjs
```

浏览器检查需要开发依赖和 Chromium：

```bash
npm ci
npx playwright install chromium
npm run test:all
```

提交前运行相关测试；涉及正文提取、公式处理或页面插入时运行浏览器检查。API 与缓存测试使用模拟实现，避免请求真实付费接口。截图生成方式见 [商店资料](docs/store-listing.md)。

## 提交问题

请说明 Chrome 版本、扩展版本、复现步骤、预期和实际行为。若可公开，可提供问题页面地址或最小 HTML 示例。请移除 API Key、Authorization 头、私有论文内容及服务商账号信息。

当前已复现的问题见 [已知问题](docs/known-issues.md)。
