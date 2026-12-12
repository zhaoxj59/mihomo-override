# OpenClash v4.0 安装说明

## 文件选择

- OpenClash-Override-v4.0.conf：推荐安装的远程覆写模块，包含 [YAML] 头。
- OpenClash-Override-v4.0.yaml：相同 YAML 内容的备份镜像，不带 [YAML] 包装头。

这两个文件是 OpenClash 覆写模块片段，不是可直接作为主配置导入的完整 Mihomo 配置。

## 安装

1. 在 GitHub 打开 OpenClash-Override-v4.0.conf，复制 Raw URL。
2. 在 OpenClash 的覆写模块页面新增远程模块。
3. 将 Raw URL 添加为模块内容来源，并确认模块识别到 [YAML] 区块。
4. 启用模块，重新生成配置并重启 OpenClash。
5. 在运行配置中确认 V4-Region、V4-AI、V4-PlayStation、V4-FCM 等策略组已经生成。

## v4.0 结构

- 26 个策略组：19 个独立业务组，以及 Region、FCM、Muse、Domestic、International、Fallback、Ads。
- 15 个规则集：13 个 Loyalsoldier YAML 规则集、MetaCubeX category-ads-all MRS、MetaCubeX geosite-cn MRS。
- 187 条规则：164 条唯一显式域名规则与规则集/IP/兜底规则。
- 策略组和规则集均使用 V4- 前缀，避免与订阅现有同名项目冲突。
- 使用 include-all-proxies 纳入配置中的真实代理节点，不依赖 Proxy 或 PROXY 等外部策略组名称。

## 规则顺序

规则使用 +rules 前置插入。优先级从上到下：private、FCM、广告、Google 定位接口拦截、Google Play、Muse、独立业务域名、Apple/Google 规则集、Telegram IP、国内规则集、国际规则集、GEOIP CN、MATCH。

## 兼容性

- 使用支持 rule-providers、include-all-proxies 与 MRS 规则集的 Mihomo / Meta 内核。
- 策略组使用 ASCII 名称，减少部分 OpenClash/iStoreOS 环境对中文或 Emoji 名称处理不一致的风险。
- 本模块不管理 DNS 与 TUN；DNS、Fake-IP、TUN、DNS 劫持仍由主配置或 OpenClash 设置负责。
- 若订阅节点未出现在 V4-Region，先确认运行内核是否支持 include-all-proxies，以及订阅是否已成功生成内联 proxies。

## 回滚

禁用 v4.0 模块并重新启用原 v3.5 模块即可。v4.0 使用独立文件名，不会覆盖旧 Raw URL。
