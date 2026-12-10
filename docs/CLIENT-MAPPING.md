# v4.0 跨客户端策略组映射

逻辑组在 FlClash / 3x-ui 使用业务名称，在 OpenClash / Gonzalez 使用 V4- 前缀，避免与订阅原生组冲突。

| 逻辑用途 | FlClash / 3x-ui | OpenClash / Gonzalez | 默认行为 |
|---|---|---|---|
| 节点汇总 | 地区节点 | V4-Region | 全部真实节点 |
| YouTube | YouTube | V4-YouTube | 手动选择 |
| AI | AI | V4-AI | 手动选择 |
| GitHub | GitHub | V4-GitHub | 手动选择 |
| Microsoft | Microsoft | V4-Microsoft | 手动选择 |
| PlayStation | PlayStation | V4-PlayStation | DIRECT 优先 |
| Apple | Apple | V4-Apple | DIRECT 优先 |
| Telegram | Telegram | V4-Telegram | 手动选择 |
| Twitter | Twitter | V4-Twitter | 手动选择 |
| Meta | Meta | V4-Meta | 手动选择 |
| TikTok | TikTok | V4-TikTok | 手动选择 |
| Netflix | Netflix | V4-Netflix | 手动选择 |
| Disney+ | Disney+ | V4-DisneyPlus | 手动选择 |
| Spotify | Spotify | V4-Spotify | 手动选择 |
| Steam | Steam | V4-Steam | 手动选择 |
| Emby | Emby | V4-Emby | 手动选择 |
| PikPak | PikPak | V4-PikPak | 手动选择 |
| PayPal | PayPal | V4-PayPal | DIRECT 优先 |
| 加密货币 | 加密货币 | V4-Crypto | 手动选择 |
| Google | Google | V4-Google | 手动选择 |
| FCM | FCM 推送 | V4-FCM | Google / Region |
| Muse | Muse专用 | V4-Muse | 手动选择 |
| 国内 | 国内网站 | V4-Domestic | DIRECT 优先 |
| 国际 | 国际网站 | V4-International | Region 优先 |
| 漏网 | 漏网之鱼 | V4-Fallback | 国际/国内/Region |
| 广告 | 广告拦截 | V4-Ads | REJECT 优先 |

注意：OpenClash 与 Gonzalez 的组名使用 ASCII 前缀；这是命名适配，不改变分流语义。
