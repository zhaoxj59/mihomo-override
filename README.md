# mihomo-override

统一维护 FlClash、OpenClash、3x-ui 与 Gonzalez 的 Mihomo 分流覆写。

## v4.0

v4.0 使用 core 目录作为唯一业务规则来源，由 scripts/build.js 生成客户端文件。旧 v3.5 文件保留不变，便于回滚。

| 客户端 | v4.0 文件 | 说明 |
|---|---|---|
| FlClash | FlClash-Override-v4.0-Remote.js | 自包含 JS；含 DNS / Fake-IP / TUN / 图标 |
| OpenClash | OpenClash-Override-v4.0.conf | 原生 [YAML] 覆写模块；完整独立业务组 |
| OpenClash 备份 | OpenClash-Override-v4.0.yaml | 与 .conf 的 YAML 区块一致，不含包装头 |
| 3x-ui | 3x-ui-global-routing-v4.0.yaml | 仅含面板全局路由字段支持的三部分 |
| Gonzalez | gonzalez_overwrite_noicon-v4.0.conf | 无图标 OpenClash 模块 |

## 核心结构

- core/services.json：业务域名、特殊路由与默认策略。
- core/rule-providers.json：15 个规则集定义。
- core/icons.json：保留的黑白 SVG 图标。
- templates/flclash-runtime.js：FlClash 自包含运行时模板。
- scripts/build.js：生成五个客户端文件。
- scripts/validate.js：跨平台规则完整性检查。

## 构建与校验

需要 Node.js 18 或更高版本。在仓库根目录运行：

```sh
npm run build
npm run check
```

构建器会从 core 数据重新生成五个 v4.0 输出。不要手工编辑生成文件；应修改 core 或模板后重新构建。

## 规则能力

v4.0 对齐 19 个独立业务组：YouTube、AI、GitHub、Microsoft、PlayStation、Apple、Telegram、Twitter、Meta、TikTok、Netflix、Disney+、Spotify、Steam、Emby、PikPak、PayPal、加密货币、Google；并保留地区节点、FCM、Muse、国内、国际、漏网和广告策略组。

Apple、PayPal、PlayStation 默认 DIRECT，但仍可在策略组中手动切换节点。FCM 在广告拦截规则之前；Muse 在通用 AI 规则之前；location.googleapis.com 使用精确域名规则拦截。

## 平台边界

- FlClash 输出包含 Fake-IP DNS、DoH 策略和 TUN DNS 劫持设置。
- OpenClash、3x-ui 与 Gonzalez 输出只管理各自支持的策略组、规则集和规则；DNS / TUN 仍由各自基础配置负责。
- OpenClash 与 Gonzalez v4 使用 V4- 前缀的策略组和规则集，避免与订阅中同名项目冲突，并通过 include-all-proxies 纳入节点，不依赖外部 Proxy / PROXY 组名。
- Gonzalez 保留无图标输出，避免部分控制面板无法渲染 data URI SVG。

## 安全注意

- SG-HY2 仅设置正确 SNI，并显式保持 TLS 证书验证开启；如果服务端证书不匹配，应修复服务端证书而不是关闭验证。
- FlClash 的 TUN 配置会强制启用 mips 栈、自动路由、严格路由与 DNS 劫持，同时合并保留原 TUN 对象的其他字段。
- 使用前应在目标客户端的测试配置中验证规则组引用和 DNS 行为。静态校验不能代替实际网络测试。

## 升级与回滚

v4.0 使用新文件名，不会改变现有 v3.5 Raw URL。先在独立配置/模块中测试 v4.0，确认运行正常后再切换；回滚时重新启用原 v3.5 文件即可。

## 开发流程

统一规则修改在 core 中完成，执行构建与校验，然后提交 PR。main 分支不由构建脚本自动修改或合并。
