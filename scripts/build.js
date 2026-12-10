#!/usr/bin/env node
/* Deterministic v4.0 artifact builder. Run from repository root. */
const fs = require('node:fs');
const path = require('node:path');
const root = process.cwd();
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const write = (p, s) => { fs.mkdirSync(path.dirname(path.join(root, p)), { recursive: true }); fs.writeFileSync(path.join(root, p), s); };
const core = JSON.parse(read('core/services.json'));
const providers = JSON.parse(read('core/rule-providers.json'));
const icons = JSON.parse(read('core/icons.json'));
const services = core.services;
const special = core.special;
const serviceNames = Object.keys(services);
const groupIds = { '地区节点':'V4-Region', 'FCM 推送':'V4-FCM', 'Muse专用':'V4-Muse', '国内网站':'V4-Domestic', '国际网站':'V4-International', '漏网之鱼':'V4-Fallback', '广告拦截':'V4-Ads', 'Disney+':'V4-DisneyPlus', '加密货币':'V4-Crypto' };
for (const name of serviceNames) if (!groupIds[name]) groupIds[name] = 'V4-' + name.replace(/[^A-Za-z0-9]+/g, '');
const openclashName = (name) => groupIds[name] || name;
const quote = (s) => JSON.stringify(String(s));
function makeGroups(options) {
  const groups = [];
  groups.push({ name:'地区节点', proxies:[], all:true, icon:'region' });
  for (const name of serviceNames) {
    const direct = core.groupDefaults.directFirst.includes(name);
    groups.push({ name, proxies: direct ? ['DIRECT','地区节点'] : ['地区节点'], all:true, icon:name });
  }
  groups.push({ name:'FCM 推送', proxies:['Google','地区节点'], all:true, icon:'FCM 推送' });
  groups.push({ name:'Muse专用', proxies:['地区节点'], all:true, icon:'Muse专用' });
  groups.push({ name:'国内网站', proxies:['DIRECT','地区节点'], all:true, icon:'domestic' });
  groups.push({ name:'国际网站', proxies:['地区节点','DIRECT'], all:true, icon:'international' });
  groups.push({ name:'漏网之鱼', proxies:['国际网站','国内网站','地区节点','DIRECT'], all:true, icon:'fallback' });
  groups.push({ name:'广告拦截', proxies:['REJECT','DIRECT'], all:false, icon:'adblock' });
  return groups;
}
function renderGroups(groups, mode) {
  const out = [];
  const oc = mode === 'openclash';
  for (const g of groups) {
    const name = oc ? openclashName(g.name) : g.name;
    out.push('- name: ' + quote(name));
    out.push('  type: select');
    if (g.proxies.length) {
      out.push('  proxies:');
      for (const p of g.proxies) out.push('    - ' + quote(oc ? openclashName(p) : p));
    }
    if (g.all) out.push('  include-all-proxies: true');
    if (mode === '3xui' && g.icon && icons[g.icon]) out.push('  icon: ' + icons[g.icon]);
  }
  return out.join('\n');
}
function renderProviders(mode) {
  const out = [];
  for (const [name, p] of Object.entries(providers)) {
    const key = mode === 'openclash' ? 'V4-' + name : name;
    out.push('  ' + quote(key) + ':');
    out.push('    type: ' + p.type);
    out.push('    behavior: ' + p.behavior);
    out.push('    format: ' + p.format);
    out.push('    path: ' + quote(p.path));
    out.push('    url: ' + quote(p.url));
    out.push('    interval: ' + p.interval);
  }
  return out.join('\n');
}
function renderRules(mode) {
  const oc = mode === 'openclash';
  const target = (n) => oc ? openclashName(n) : n;
  const provider = (n) => oc ? 'V4-' + n : n;
  const rules = [];
  const builders = {
    private: () => rules.push('RULE-SET,' + provider('private') + ',DIRECT'),
    fcm: () => special.fcm.forEach(d => rules.push('DOMAIN-SUFFIX,' + d + ',' + target('FCM 推送'))),
    ads: () => {
      rules.push('RULE-SET,' + provider('reject') + ',' + target('广告拦截'));
      rules.push('RULE-SET,' + provider('ads-meta') + ',' + target('广告拦截'));
    },
    rejectExact: () => special.rejectExact.forEach(d => rules.push('DOMAIN,' + d + ',REJECT')),
    googlePlay: () => special.googlePlay.forEach(d => rules.push('DOMAIN-SUFFIX,' + d + ',' + target('Google'))),
    muse: () => special.muse.forEach(d => rules.push('DOMAIN-SUFFIX,' + d + ',' + target('Muse专用'))),
    services: () => {
      for (const [name, domains] of Object.entries(services)) for (const d of domains) rules.push('DOMAIN-SUFFIX,' + d + ',' + target(name));
    },
    appleSets: () => {
      rules.push('RULE-SET,' + provider('icloud') + ',' + target('Apple'));
      rules.push('RULE-SET,' + provider('apple') + ',DIRECT');
    },
    googleSet: () => rules.push('RULE-SET,' + provider('google') + ',' + target('Google')),
    telegramCidr: () => rules.push('RULE-SET,' + provider('telegramcidr') + ',' + target('Telegram') + ',no-resolve'),
    domesticSets: () => {
      rules.push('RULE-SET,' + provider('direct') + ',' + target('国内网站'));
      rules.push('RULE-SET,' + provider('geosite-cn') + ',' + target('国内网站'));
      rules.push('RULE-SET,' + provider('cncidr') + ',' + target('国内网站'));
    },
    lanAndApplications: () => {
      rules.push('RULE-SET,' + provider('lancidr') + ',DIRECT,no-resolve');
      rules.push('RULE-SET,' + provider('applications') + ',DIRECT');
    },
    internationalSets: () => {
      rules.push('RULE-SET,' + provider('proxy') + ',' + target('国际网站'));
      rules.push('RULE-SET,' + provider('gfw') + ',' + target('国际网站'));
      rules.push('RULE-SET,' + provider('tld-not-cn') + ',' + target('国际网站'));
    },
    geoipCn: () => rules.push('GEOIP,CN,' + target('国内网站')),
    match: () => rules.push('MATCH,' + target('漏网之鱼'))
  };
  for (const section of core.ruleOrder) {
    if (typeof builders[section] !== 'function') throw new Error('Unknown rule-order section: ' + section);
    builders[section]();
  }
  return rules;
}
function renderRouteBlock(mode) {
  const rules = renderRules(mode);
  return rules.map((r) => '- ' + r).join('\n');
}
function renderFlclash() {
  let s = read('templates/flclash-runtime.js');
  s = s.replace('__SERVICES_JSON__', JSON.stringify(services, null, 2));
  s = s.replace('__FCM_JSON__', JSON.stringify(special.fcm));
  s = s.replace('__MUSE_JSON__', JSON.stringify(special.muse));
  s = s.replace('__GOOGLE_PLAY_JSON__', JSON.stringify(special.googlePlay));
  s = s.replace('__RULE_ORDER_JSON__', JSON.stringify(core.ruleOrder));
  if (s.includes('__SERVICES_JSON__') || s.includes('__FCM_JSON__') || s.includes('__RULE_ORDER_JSON__')) throw new Error('FlClash template placeholder was not replaced');
  return s;
}
function render3xui() {
  const groups = renderGroups(makeGroups(), '3xui');
  const p = renderProviders('3xui');
  const r = renderRouteBlock('3xui');
  return '# Mihomo / 3x-ui Global Routing v4.0.0\n' +
    '# Generated from core/services.json and core/rule-providers.json. DNS/TUN remain in the client base config.\n\n' +
    'proxy-groups:\n' + groups + '\n\n' +
    'rule-providers:\n' + p + '\n\n' +
    'rules:\n' + r + '\n';
}
function renderOpenclash() {
  const groups = renderGroups(makeGroups(), 'openclash');
  const p = renderProviders('openclash');
  const r = renderRouteBlock('openclash');
  const yaml = '+rule-providers:\n' + p + '\n\n' +
    '+proxy-groups:\n' + groups + '\n\n' +
    '+rules:\n' + r + '\n';
  return yaml;
}
function renderGonzalez() {
  const groups = renderGroups(makeGroups(), 'openclash');
  const p = renderProviders('openclash');
  const r = renderRouteBlock('openclash');
  return '# Gonzalez OpenClash no-icon override v4.0.0\n' +
    '# Generated from the same core as FlClash / OpenClash / 3x-ui.\n' +
    '# DNS/TUN remain managed by the base profile.\n\n' +
    '+rule-providers:\n' + p + '\n\n' +
    '+proxy-groups:\n' + groups + '\n\n' +
    '+rules:\n' + r + '\n';
}
write('FlClash-Override-v4.0-Remote.js', renderFlclash());
write('OpenClash-Override-v4.0.yaml', renderOpenclash());
write('OpenClash-Override-v4.0.conf', '[YAML]\n' + renderOpenclash());
write('3x-ui-global-routing-v4.0.yaml', render3xui());
write('gonzalez_overwrite_noicon-v4.0.conf', '[YAML]\n' + renderGonzalez());
console.log('Generated five v4.0 artifacts from canonical core.');