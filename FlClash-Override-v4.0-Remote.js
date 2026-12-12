/**
 * Mihomo / FlClash Override v4.0.0
 *
 * 黑白极简几何风格
 *
 * 1. 保留订阅真实节点及原始连接参数
 * 2. 固定已确认节点地区映射
 * 3. 所有真实节点统一进入地区节点手动选择组
 * 4. 业务组支持选择地区节点或单个真实节点
 * 5. 不使用自动测速及负载均衡
 * 6. Muse 域名独立分流策略组（v3.5.8）
 * 7. Google Play 独立分流
 * 8. FCM 推送独立分流
 * 9. Loyalsoldier 官方 13 个规则集
 * 10. Fake-IP DNS
 * 11. 黑白 SVG 几何图标
 * 12. 修复 no-resolve 完整性检查
 * 13. DNS 增加 fallback 国外 DoH（geoip 过滤），fake-ip-filter 补全
 * 14. 广告拦截增强：新增 category-ads-all 规则集并前置到业务规则之前，广告组只保留 REJECT/DIRECT
 * 15. FCM 推送补齐 alt3–alt8-mtalk 域名
 * 16. 基础设置改为仅在原配置未设置时填写，不再覆盖面板/订阅已有值
 * 17. 新增 MetaCubeX geosite/cn 规则集补国内域名覆盖（排在 direct 名单之后），
 *     修复国内站漏名单后被兜底送出国、被网站 WAF 以 405 阻断的问题
 * 18. cncidr 与 GEOIP,CN 去掉 no-resolve，Fake-IP 下 IP 兜底真正生效
 * 19. 修复 Loyalsoldier 13 个规则集 format:text→yaml（上游实为 YAML payload，text 会被内核逐行误解析、规则近乎为空）
 * 20. Emby 组新增 emby.9527.new.tg（用户自建服务器域名；此前只认 emby.media，该域名掉到 MATCH 走国际网站）
 * 21. AI 组新增 hatch.metaaivm.com（Muse 后台域名；此前掉到 MATCH 走漏网之鱼）
 * 22. TUN 增加 dns-hijack（劫持全部 UDP/TCP 53 端口 DNS 查询走 Mihomo），修复 DNS 泄露：
 *     此前只配了 DNS 服务器地址、没配劫持，DNS 直连运营商（联通）泄露；AIsouler 脚本有此行故不漏
 * 23. TUN 改为完整配置（v3.5.4 只加 dns-hijack 不生效）：照抄 AIsouler 脚本整段 TUN
 *    （stack mips + auto-route + strict-route + auto-redirect + auto-detect-interface + dns-hijack），
 *     仅 dns-hijack 不够，须整段配齐才劫持生效
 * 24. TUN 改为直接替换整个对象（v3.5.5 的“仅未设置时填”不生效）：实测对照发现，
 *     FlClash/订阅已带 tun.stack=system，“仅未设置”改不掉它，system 栈下 dns-hijack 不劫持，
 *     DNS 仍直连联通泄露；AIsouler 是整段替换、强制 stack=mips 才生效，故照抄整段替换
 * 25. DNS升级：国内DoH强制DIRECT，国外DoH经地区节点；补default/proxy-server-nameserver
 *     与fallback策略；节点域名bootstrap使用国内DNS IP；保留并扩充fake-ip-filter
 *
 * 26. Muse 独立策略组：登录期间可固定选择节点，避免自动切换
// 27. Muse 域名从通用 AI 组拆分，单独分流
// 28. Muse DNS 策略补齐，相关域名解析走代理 DNS
// 29. Emby 组新增 feimu.tv（SenPlayer 用的站；此前掉到 MATCH 走漏网之鱼、经香港 NAT，流量 0B/s 不通）
// 30. Google 组新增 google.com.hk、google.de、google.co.jp、google.com.sg（各国 Google 域名；此前只认 google.com，google.com.hk 掉到 MATCH 走国际网站、经阿里云-443-NAT，Google 搜索闪回首页不通；德国节点下 google.de 同理）
// 31. Google 组新增 dns.google（此前不在 Google 名单，只在 DNS 配置里当 DoH 服务器走地区节点，拿它测出口测到的是地区节点的出口；加进 Google 组后走 Google 组节点）
// 32. PayPal 组新增 DIRECT 选项并默认直连（PayPal 经代理节点易触发风控，直连走联通出口更稳；组内仍可手动切回节点）
// 33. PlayStation 组新增（索尼/PSN 域名：playstation.com、playstation.net、playstation.org、sonyentertainmentnetwork.com、sony.com、sie.com），组内加 DIRECT 并放第一位（默认直连；PSN 登录需走节点时组内手动切地区节点/单个节点）
// 34. 拦截谷歌辅助定位上报接口 location.googleapis.com（防送中；安卓后台汇报 Wi-Fi/基站定位走这个接口，放业务规则之前避免被 Google 组接走；不屏蔽 clients3.google.com，安卓连通性检测和 Play 下载依赖它）
// 35. Apple 组新增 DIRECT 并放第一位（默认直连；App Store/iCloud 国内直连更稳，组内仍可手动切回地区节点/单个节点）
//
// 注：地区节点按用户要求保持扁平单组（简洁优先），不做地区子分组，
 * REGION_MAP 仅作节点地区备忘保留。
 */

function main(config) {
  if (!config || typeof config !== "object") {
    throw new Error("配置无效");
  }

  // ============================================================
  // 一、基础设置
  // ============================================================

  const SETTINGS = {
    "mixed-port": 7890,
    "allow-lan": false,
    "bind-address": "*",
    "mode": "rule",
    "log-level": "info",
    "unified-delay": true,
    "tcp-concurrent": true,
    "find-process-mode": "strict"
  };

  Object.keys(SETTINGS).forEach(key => {
    if (config[key] === undefined) {
      config[key] = SETTINGS[key];
    }
  });

  if (config.ipv6 === undefined) {
    config.ipv6 = false;
  }

  // v4.0：合并原 TUN 对象，保留 mtu、device、include/exclude package 等用户设置。
  // 仍强制覆写 DNS 防泄漏所需参数：mips、auto-route、strict-route、auto-redirect、
  // auto-detect-interface 与 dns-hijack。
  const oldTun =
    config.tun && typeof config.tun === "object"
      ? config.tun
      : {};

  config.tun = {
    ...oldTun,
    enable: true,
    stack: "mips",
    "auto-route": true,
    "strict-route": true,
    "auto-redirect": true,
    "auto-detect-interface": true,
    "dns-hijack": ["any:53", "tcp://any:53"]
  };

  if (!config.hosts || typeof config.hosts !== "object") {
    config.hosts = {};
  }

  // ============================================================
  // 二、策略组名称
  // ============================================================

  const GROUP = {
    region: "地区节点",
    domestic: "国内网站",
    international: "国际网站",
    fallback: "漏网之鱼",
    adblock: "广告拦截"
  };

  const FCM_GROUP = "FCM 推送";
  const MUSE_GROUP = "Muse专用";

  // ============================================================
  // 三、地区映射
  // ============================================================

  const REGION_MAP = {
    "HY2-HY2": "美国",
    "EVOXT": "马来西亚",
    "阿里云-Alibaba-HK": "香港",
    "GUANGDUN": "德国",
    "CST": "德国",
    "RAKSmart": "美国",
    "SHANDUN-shandunhk": "香港",
    "isvoro-9929": "美国"
  };

  // ============================================================
  // 四、黑白极简 SVG 图标
  // ============================================================

  function makeIcon(type) {
    const common =
      'fill="none" stroke="#111111" stroke-width="3.2" ' +
      'stroke-linecap="round" stroke-linejoin="round"';

    const shapes = {
      region:
        '<circle cx="32" cy="32" r="23"/>' +
        '<path d="M9 32h46M32 9c8 8 8 38 0 46M32 9c-8 8-8 38 0 46"/>',

      domestic:
        '<path d="M8 30 32 10l24 20M15 27v27h34V27M27 54V38h10v16"/>',

      international:
        '<circle cx="32" cy="32" r="23"/>' +
        '<path d="M9 32h46M32 9c8 8 8 38 0 46M32 9c-8 8-8 38 0 46"/>',

      fallback:
        '<path d="M8 34c10-17 29-20 45-8l7 6-7 6C37 50 18 47 8 34Z"/>' +
        '<circle cx="23" cy="30" r="2"/>',

      adblock:
        '<path d="M32 7 53 15v16c0 14-9 23-21 28C20 54 11 45 11 31V15Z"/>' +
        '<path d="m21 21 22 22"/>',

      fcm:
        '<path d="M18 43h28l-4-6V27a10 10 0 0 0-20 0v10Z"/>' +
        '<path d="M27 49a5 5 0 0 0 10 0M32 10v5"/>',

      youtube:
        '<rect x="8" y="15" width="48" height="34" rx="9"/>' +
        '<path d="m27 24 15 8-15 8Z"/>',

      ai:
        '<path d="M32 7 37 24 54 18 44 33 57 43 38 42 32 58 26 42 7 43 20 33 10 18 27 24Z"/>' +
        '<circle cx="32" cy="33" r="5"/>',

      github:
        '<path d="M20 51c-9-4-12-12-10-22 2-12 12-19 22-19s20 7 22 19c2 10-1 18-10 22"/>' +
        '<path d="M22 50v-9c-6 1-9-2-10-6M42 50v-9c6 1 9-2 10-6"/>',

      microsoft:
        '<rect x="10" y="10" width="19" height="19"/>' +
        '<rect x="35" y="10" width="19" height="19"/>' +
        '<rect x="10" y="35" width="19" height="19"/>' +
        '<rect x="35" y="35" width="19" height="19"/>',

      apple:
        '<path d="M32 20c-8-10-22-2-20 14 2 13 10 22 17 18 3-2 5-2 8 0 7 4 15-5 17-18 2-16-12-24-22-14Z"/>' +
        '<path d="M34 17c0-7 5-11 12-12"/>',

      telegram:
        '<path d="m7 30 48-19-11 43-14-12-9 9-1-16Z"/>' +
        '<path d="m20 35 35-24"/>',

      twitter:
        '<path d="M12 12 52 52M52 12 12 52"/>',

      meta:
        '<path d="M8 39c8-28 18-29 24-7 6 22 16 21 24-7"/>' +
        '<path d="M8 39c8 15 17 14 24-7 7-21 16-22 24-7"/>',

      tiktok:
        '<path d="M37 10v29a10 10 0 1 1-10-10"/>' +
        '<path d="M37 10c2 8 7 12 15 13"/>',

      netflix:
        '<rect x="12" y="9" width="40" height="46" rx="3"/>' +
        '<path d="M23 49V15l18 34V15"/>',

      disney:
        '<path d="M8 42c10-25 28-31 48-17M19 47c10-10 22-12 35-5"/>' +
        '<path d="m32 7 3 8 8 3-8 3-3 8-3-8-8-3 8-3Z"/>',

      spotify:
        '<circle cx="32" cy="32" r="24"/>' +
        '<path d="M17 25c11-4 23-3 32 2M19 33c9-3 19-2 27 2M22 41c7-2 14-1 20 2"/>',

      steam:
        '<circle cx="32" cy="32" r="22"/>' +
        '<circle cx="40" cy="24" r="8"/>' +
        '<circle cx="21" cy="42" r="6"/>' +
        '<path d="m26 39 8-10"/>',

      emby:
        '<rect x="9" y="12" width="46" height="34" rx="4"/>' +
        '<path d="M24 54h16M32 46v8"/>',

      pikpak:
        '<path d="M13 44a10 10 0 0 1 2-20 17 17 0 0 1 33 3 9 9 0 0 1 1 18Z"/>' +
        '<path d="M25 34h14M32 27v14"/>',

      paypal:
        '<path d="M18 53 26 11h20c10 0 13 7 10 16-3 10-10 14-20 14H25"/>',

      crypto:
        '<circle cx="32" cy="32" r="23"/>' +
        '<path d="M25 17h13a7 7 0 0 1 0 14H25h14a8 8 0 0 1 0 16H25M31 12v40"/>',

      playstation:
        '<path d="M12 25h40v20H12z"/>' +
        '<path d="M20 35h10m-5-5v10m18-6h.1m6 6h.1"/>'
    };

    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
      '<g ' + common + '>' +
      (shapes[type] || shapes.region) +
      '</g></svg>';

    return "data:image/svg+xml," + encodeURIComponent(svg);
  }

  const ICONS = {
    region: makeIcon("region"),
    domestic: makeIcon("domestic"),
    international: makeIcon("international"),
    fallback: makeIcon("fallback"),
    adblock: makeIcon("adblock"),
    fcm: makeIcon("fcm"),
    YouTube: makeIcon("youtube"),
    AI: makeIcon("ai"),
    GitHub: makeIcon("github"),
    Microsoft: makeIcon("microsoft"),
    Apple: makeIcon("apple"),
    Telegram: makeIcon("telegram"),
    Twitter: makeIcon("twitter"),
    Meta: makeIcon("meta"),
    TikTok: makeIcon("tiktok"),
    Netflix: makeIcon("netflix"),
    "Disney+": makeIcon("disney"),
    Spotify: makeIcon("spotify"),
    Steam: makeIcon("steam"),
    Emby: makeIcon("emby"),
    PikPak: makeIcon("pikpak"),
    PayPal: makeIcon("paypal"),
    加密货币: makeIcon("crypto"),
    PlayStation: makeIcon("playstation")
  };

  // ============================================================
  // 五、业务域名
  // ============================================================

  const SERVICES = {
  "YouTube": [
    "youtube.com",
    "youtu.be",
    "ytimg.com",
    "youtube-nocookie.com",
    "googlevideo.com",
    "ggpht.com"
  ],
  "AI": [
    "openai.com",
    "chatgpt.com",
    "oaistatic.com",
    "oaiusercontent.com",
    "anthropic.com",
    "claude.ai",
    "claudeusercontent.com",
    "gemini.google.com",
    "generativelanguage.googleapis.com",
    "aistudio.google.com",
    "ai.google.dev",
    "copilot.microsoft.com",
    "perplexity.ai",
    "poe.com",
    "huggingface.co"
  ],
  "GitHub": [
    "github.com",
    "githubusercontent.com",
    "githubassets.com",
    "github.io",
    "github.dev",
    "github.blog",
    "raw.githubusercontent.com",
    "objects.githubusercontent.com"
  ],
  "Microsoft": [
    "microsoft.com",
    "microsoftonline.com",
    "microsoft365.com",
    "office.com",
    "office.net",
    "live.com",
    "outlook.com",
    "windows.com",
    "windowsupdate.com",
    "xbox.com",
    "xboxlive.com",
    "bing.com",
    "msn.com",
    "onedrive.com",
    "sharepoint.com",
    "azure.com",
    "visualstudio.com"
  ],
  "PlayStation": [
    "playstation.com",
    "playstation.net",
    "playstation.org",
    "sonyentertainmentnetwork.com",
    "sony.com",
    "sie.com"
  ],
  "Apple": [
    "apple.com",
    "icloud.com",
    "icloud-content.com",
    "mzstatic.com",
    "apple-cloudkit.com",
    "apple-dns.net",
    "itunes.com",
    "itunes.apple.com",
    "apps.apple.com"
  ],
  "Telegram": [
    "t.me",
    "telegram.org",
    "telegram.me",
    "telegram.dog",
    "telegra.ph",
    "tdesktop.com"
  ],
  "Twitter": [
    "x.com",
    "twitter.com",
    "t.co",
    "twimg.com",
    "twittercdn.com"
  ],
  "Meta": [
    "facebook.com",
    "facebook.net",
    "fb.com",
    "fbcdn.net",
    "instagram.com",
    "cdninstagram.com",
    "threads.net",
    "messenger.com",
    "whatsapp.com",
    "whatsapp.net"
  ],
  "TikTok": [
    "tiktok.com",
    "tiktokv.com",
    "tiktokcdn.com",
    "tiktokcdn-us.com",
    "byteoversea.com",
    "ibytedtos.com",
    "musical.ly",
    "ttwstatic.com"
  ],
  "Netflix": [
    "netflix.com",
    "netflix.net",
    "nflxext.com",
    "nflximg.com",
    "nflximg.net",
    "nflxvideo.net",
    "nflxso.net",
    "nflxsearch.net"
  ],
  "Disney+": [
    "disneyplus.com",
    "disney-plus.net",
    "disneystreaming.com",
    "bamgrid.com",
    "dssott.com",
    "starott.com"
  ],
  "Spotify": [
    "spotify.com",
    "scdn.co",
    "spotifycdn.com",
    "spotifycdn.net",
    "pscdn.co"
  ],
  "Steam": [
    "steampowered.com",
    "steamcommunity.com",
    "steamstatic.com",
    "steamcontent.com",
    "steam-chat.com",
    "steamgames.com",
    "steamusercontent.com",
    "steam.tv"
  ],
  "Emby": [
    "emby.media",
    "emby.9527.new.tg",
    "feimu.tv"
  ],
  "PikPak": [
    "mypikpak.com",
    "pikpak.me",
    "mypikpak.net"
  ],
  "PayPal": [
    "paypal.com",
    "paypalobjects.com",
    "paypal.me"
  ],
  "加密货币": [
    "binance.com",
    "binance.org",
    "coinbase.com",
    "kraken.com",
    "okx.com",
    "bybit.com",
    "kucoin.com"
  ],
  "Google": [
    "google.com",
    "google.com.hk",
    "google.de",
    "google.co.jp",
    "google.com.sg",
    "dns.google",
    "googleapis.com",
    "gstatic.com",
    "googleusercontent.com",
    "android.com",
    "android.clients.google.com",
    "play.google.com",
    "play.googleapis.com",
    "services.googleapis.cn",
    "gvt1.com",
    "gvt2.com"
  ]
};

  // ============================================================
  // 六、FCM 推送域名
  // ============================================================

  const FCM_DOMAINS = ["mtalk.google.com","alt1-mtalk.google.com","alt2-mtalk.google.com","alt3-mtalk.google.com","alt4-mtalk.google.com","alt5-mtalk.google.com","alt6-mtalk.google.com","alt7-mtalk.google.com","alt8-mtalk.google.com"];

  // ============================================================
  // 七、读取订阅真实节点
  // ============================================================

  const proxies = Array.isArray(config.proxies)
    ? config.proxies
    : [];

  // SG-HY2 修复：订阅里的 HY2 缺 skip-cert-verify，自签证书校验会失败
  // 面板版 HY2 用的是 sg.886.cc.cd 的真证书，SNI 也要改成这个域名，否则证书校验对不上
  // 在这里强制补上，FlClash 更新订阅后就能直接用
  proxies.forEach(proxy => {
    if (proxy && proxy.name === "SG-HY2" && proxy.type === "hysteria2") {
      proxy["skip-cert-verify"] = false;
      proxy.sni = "sg.886.cc.cd";
    }
  });

  const proxyNames = proxies
    .map(proxy => proxy && proxy.name)
    .filter(Boolean);

  if (proxyNames.length === 0) {
    throw new Error("没有读取到订阅节点，请检查原始配置");
  }

  // ============================================================
  // Muse / Meta AI 独立分流域名
  const MUSE_DOMAINS = ["muse.ai","meta.ai","metaaivm.com","hatch.metaaivm.com"];
  const GOOGLE_PLAY_DOMAINS = ["services.googleapis.cn","android.clients.google.com","play.googleapis.com","play.google.com","googleapis.cn","gvt1.com","gvt2.com"];
  const RULE_ORDER = ["private","fcm","ads","rejectExact","googlePlay","muse","services","appleSets","googleSet","telegramCidr","domesticSets","lanAndApplications","internationalSets","geoipCn","match"];

  // ============================================================
  // 八、生成策略组
  // ============================================================

  const regionGroup = {
    name: GROUP.region,
    type: "select",
    proxies: proxyNames,
    icon: ICONS.region
  };

  // PayPal / PlayStation / Apple 组单独加 DIRECT 并放第一位（默认直连）：
  // PayPal 经代理节点易触发风控，直连走本地出口更稳；PlayStation 在家局域网串流走直连，PSN 登录需走节点时组内手动切地区节点/单个节点；Apple 服务（App Store/iCloud）国内直连更稳，需走节点时组内手动切
  const serviceGroups = Object.keys(SERVICES).map(name => ({
    name: name,
    type: "select",
    proxies: name === "PayPal" || name === "PlayStation" || name === "Apple"
      ? ["DIRECT", GROUP.region, ...proxyNames]
      : [
          GROUP.region,
          ...proxyNames
        ],
    icon: ICONS[name] || ICONS.region
  }));

  const fcmGroup = {
    name: FCM_GROUP,
    type: "select",
    proxies: [
      "Google",
      GROUP.region,
      ...proxyNames
    ],
    icon: ICONS.fcm
  };

  const museGroup = {
    name: MUSE_GROUP,
    type: "select",
    proxies: [GROUP.region, ...proxyNames],
    icon: ICONS.Meta
  };

  const otherGroups = [
    {
      name: GROUP.domestic,
      type: "select",
      proxies: [
        "DIRECT",
        GROUP.region,
        ...proxyNames
      ],
      icon: ICONS.domestic
    },
    {
      name: GROUP.international,
      type: "select",
      proxies: [
        GROUP.region,
        ...proxyNames,
        "DIRECT"
      ],
      icon: ICONS.international
    },
    {
      name: GROUP.fallback,
      type: "select",
      proxies: [
        GROUP.international,
        GROUP.domestic,
        GROUP.region,
        ...proxyNames,
        "DIRECT"
      ],
      icon: ICONS.fallback
    },
    {
      name: GROUP.adblock,
      type: "select",
      proxies: [
        "REJECT",
        "DIRECT"
      ],
      icon: ICONS.adblock
    }
  ];

  config["proxy-groups"] = [
    regionGroup,
    ...serviceGroups,
    fcmGroup,
    museGroup,
    ...otherGroups
  ];

  // ============================================================
  // 九、Loyalsoldier 官方 13 个规则集
  // ============================================================

  const RULE_BASE =
    "https://cdn.jsdelivr.net/gh/Loyalsoldier/clash-rules@release/";

  const providerDefinitions = {
    reject: ["domain", "reject.txt"],
    icloud: ["domain", "icloud.txt"],
    apple: ["domain", "apple.txt"],
    google: ["domain", "google.txt"],
    proxy: ["domain", "proxy.txt"],
    direct: ["domain", "direct.txt"],
    private: ["domain", "private.txt"],
    gfw: ["domain", "gfw.txt"],
    "tld-not-cn": ["domain", "tld-not-cn.txt"],
    telegramcidr: ["ipcidr", "telegramcidr.txt"],
    lancidr: ["ipcidr", "lancidr.txt"],
    cncidr: ["ipcidr", "cncidr.txt"],
    applications: ["classical", "applications.txt"]
  };

  const ruleProviders = {};

  Object.keys(providerDefinitions).forEach(name => {
    const [behavior, filename] = providerDefinitions[name];

    ruleProviders[name] = {
      type: "http",
      behavior: behavior,
      format: "yaml",
      path: "./ruleset/loyalsoldier-" + name + ".yaml",
      url: RULE_BASE + filename,
      interval: 86400
    };
  });

  // 补充广告规则集：MetaCubeX category-ads-all（二进制 mrs，覆盖更广）
  ruleProviders["ads-meta"] = {
    type: "http",
    behavior: "domain",
    format: "mrs",
    path: "./ruleset/category-ads-all.mrs",
    url: "https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/category-ads-all.mrs",
    interval: 86400
  };

  // 补充国内域名规则集：MetaCubeX geosite/cn（与 Loyalsoldier direct 名单互补）
  ruleProviders["geosite-cn"] = {
    type: "http",
    behavior: "domain",
    format: "mrs",
    path: "./ruleset/geosite-cn.mrs",
    url: "https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/cn.mrs",
    interval: 86400
  };

  const oldProviders =
    config["rule-providers"] &&
    typeof config["rule-providers"] === "object" &&
    !Array.isArray(config["rule-providers"])
      ? config["rule-providers"]
      : {};

  config["rule-providers"] = {
    ...oldProviders,
    ...ruleProviders
  };

  // ============================================================
  // ============================================================
  // 十、DNS 防泄漏配置（v3.5.7）
  // 国内 DNS 使用加密 DoH 直连；国外 DoH 明确经“地区节点”代理。
  // 节点域名 bootstrap 仅使用国内 DNS IP，避免代理/DNS 递归依赖。
  // ============================================================

  const oldDNS =
    config.dns && typeof config.dns === "object"
      ? config.dns
      : {};

  const oldPolicy =
    oldDNS["nameserver-policy"] &&
    typeof oldDNS["nameserver-policy"] === "object" &&
    !Array.isArray(oldDNS["nameserver-policy"])
      ? oldDNS["nameserver-policy"]
      : {};

  const domesticDoH = [
    "https://dns.alidns.com/dns-query#DIRECT",
    "https://doh.pub/dns-query#DIRECT"
  ];

  const proxyDoH = [
    "https://cloudflare-dns.com/dns-query#地区节点",
    "https://dns.google/dns-query#地区节点"
  ];

  const dnsPolicy = {
    ...oldPolicy,
    "+.cn": domesticDoH,
    "+.中国": domesticDoH,
    "+.google.com": proxyDoH,
    "+.googleapis.com": proxyDoH,
    "+.youtube.com": proxyDoH,
    "+.netflix.com": proxyDoH,
    "+.disneyplus.com": proxyDoH,
    "+.openai.com": proxyDoH,
    "+.chatgpt.com": proxyDoH,
    "+.anthropic.com": proxyDoH,
    "+.meta.ai": proxyDoH,
    "+.muse.ai": proxyDoH,
    "+.metaaivm.com": proxyDoH
  };

  const defaultDNS = ["223.5.5.5", "119.29.29.29"];

  config.dns = {
    ...oldDNS,
    enable: true,
    listen: oldDNS.listen || "127.0.0.1:1053",
    ipv6: false,
    "enhanced-mode": "fake-ip",
    "fake-ip-range": "198.18.0.1/16",
    "fake-ip-filter": Array.isArray(oldDNS["fake-ip-filter"])
      ? [...new Set([
          ...oldDNS["fake-ip-filter"],
          "*.lan",
          "*.local",
          "*.arpa",
          "time.*.com",
          "time.*.gov",
          "ntp.*.com",
          "+.pool.ntp.org",
          "localhost.ptlogin2.qq.com",
          "*.msftncsi.com",
          "www.msftconnecttest.com",
          "stun.*.*",
          "*.stun.*.*",
          "*.stun.*.*.*"
        ])]
      : [
          "*.lan",
          "*.local",
          "*.arpa",
          "time.*.com",
          "time.*.gov",
          "ntp.*.com",
          "+.pool.ntp.org",
          "localhost.ptlogin2.qq.com",
          "*.msftncsi.com",
          "www.msftconnecttest.com",
          "stun.*.*",
          "*.stun.*.*",
          "*.stun.*.*.*"
        ],
    "default-nameserver": defaultDNS,
    "proxy-server-nameserver": defaultDNS,
    nameserver: proxyDoH,
    fallback: proxyDoH,
    "fallback-filter": {
      ...(oldDNS["fallback-filter"] && typeof oldDNS["fallback-filter"] === "object"
        ? oldDNS["fallback-filter"]
        : {}),
      geoip: true,
      "geoip-code": "CN",
      ipcidr: [...new Set([
        ...((oldDNS["fallback-filter"] && Array.isArray(oldDNS["fallback-filter"].ipcidr))
          ? oldDNS["fallback-filter"].ipcidr
          : []),
        "240.0.0.0/4"
      ])]
    },
    "nameserver-policy": {
      ...dnsPolicy,
      "rule-set:private": "system",
      "rule-set:geosite-cn": domesticDoH
    },
    "direct-nameserver": domesticDoH,
    "direct-nameserver-follow-policy": true
  };

  // 十一、分流规则
  // ============================================================

  const rules = [];

  // 规则顺序由 core/services.json 中的 ruleOrder 统一管理。
  const RULE_BUILDERS = {
    private: () => {
      rules.push("RULE-SET,private,DIRECT");
    },
    fcm: () => {
      FCM_DOMAINS.forEach(domain => {
        rules.push("DOMAIN-SUFFIX," + domain + "," + FCM_GROUP);
      });
    },
    ads: () => {
      rules.push("RULE-SET,reject," + GROUP.adblock);
      rules.push("RULE-SET,ads-meta," + GROUP.adblock);
    },
    rejectExact: () => {
      rules.push("DOMAIN,location.googleapis.com,REJECT");
    },
    googlePlay: () => {
      GOOGLE_PLAY_DOMAINS.forEach(domain => {
        rules.push("DOMAIN-SUFFIX," + domain + ",Google");
      });
    },
    muse: () => {
      MUSE_DOMAINS.forEach(domain => {
        rules.push("DOMAIN-SUFFIX," + domain + "," + MUSE_GROUP);
      });
    },
    services: () => {
      Object.keys(SERVICES).forEach(serviceName => {
        SERVICES[serviceName].forEach(domain => {
          rules.push("DOMAIN-SUFFIX," + domain + "," + serviceName);
        });
      });
    },
    appleSets: () => {
      rules.push("RULE-SET,icloud,Apple");
      rules.push("RULE-SET,apple,DIRECT");
    },
    googleSet: () => {
      rules.push("RULE-SET,google,Google");
    },
    telegramCidr: () => {
      rules.push("RULE-SET,telegramcidr,Telegram,no-resolve");
    },
    domesticSets: () => {
      rules.push("RULE-SET,direct," + GROUP.domestic);
      rules.push("RULE-SET,geosite-cn," + GROUP.domestic);
      rules.push("RULE-SET,cncidr," + GROUP.domestic);
    },
    lanAndApplications: () => {
      rules.push("RULE-SET,lancidr,DIRECT,no-resolve");
      rules.push("RULE-SET,applications,DIRECT");
    },
    internationalSets: () => {
      rules.push("RULE-SET,proxy," + GROUP.international);
      rules.push("RULE-SET,gfw," + GROUP.international);
      rules.push("RULE-SET,tld-not-cn," + GROUP.international);
    },
    geoipCn: () => {
      rules.push("GEOIP,CN," + GROUP.domestic);
    },
    match: () => {
      rules.push("MATCH," + GROUP.fallback);
    }
  };

  RULE_ORDER.forEach(section => {
    const buildSection = RULE_BUILDERS[section];
    if (typeof buildSection !== "function") {
      throw new Error("未知规则顺序分组：" + section);
    }
    buildSection();
  });
  config.rules = rules;

  // ============================================================
  // 十二、完整性检查（修正版）
  // ============================================================

  const groupNames = new Set(
    config["proxy-groups"].map(group => group.name)
  );

  const validTargets = new Set([
    ...groupNames,
    ...proxyNames,
    "DIRECT",
    "REJECT",
    "PASS"
  ]);

  rules.forEach((rule, index) => {
    const parts = rule.split(",");
    const type = parts[0];

    if (type === "RULE-SET") {
      if (parts.length < 3) {
        throw new Error(
          "规则格式错误，位置：" + index
        );
      }

      const providerName = parts[1];
      const targetName = parts[2];

      if (!config["rule-providers"][providerName]) {
        throw new Error(
          "规则集不存在：" + providerName
        );
      }

      if (!validTargets.has(targetName)) {
        throw new Error(
          "规则目标不存在：" + targetName
        );
      }

    } else if (type === "GEOIP") {
      const targetName = parts[2];

      if (!validTargets.has(targetName)) {
        throw new Error(
          "GEOIP 规则目标不存在：" + targetName
        );
      }

    } else {
      const targetName = parts[parts.length - 1];

      if (!validTargets.has(targetName)) {
        throw new Error(
          "规则目标不存在：" + targetName +
          "，规则：" + rule
        );
      }
    }
  });

  config["proxy-groups"].forEach(group => {
    group.proxies.forEach(name => {
      if (!validTargets.has(name)) {
        throw new Error(
          "策略组 " + group.name +
          " 引用了不存在的节点：" + name
        );
      }
    });
  });

  // ============================================================
  // 十三、返回最终配置
  // ============================================================

  return config;
}
