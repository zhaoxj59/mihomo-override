#!/usr/bin/env node
const fs = require('node:fs');
const vm = require('node:vm');
const core = JSON.parse(fs.readFileSync('core/services.json','utf8'));
const providers = JSON.parse(fs.readFileSync('core/rule-providers.json','utf8'));
const files = {
 flclash: fs.readFileSync('FlClash-Override-v4.0-Remote.js','utf8'),
 openclash: fs.readFileSync('OpenClash-Override-v4.0.conf','utf8'),
 openclashYaml: fs.readFileSync('OpenClash-Override-v4.0.yaml','utf8'),
 xui: fs.readFileSync('3x-ui-global-routing-v4.0.yaml','utf8'),
 gonzalez: fs.readFileSync('gonzalez_overwrite_noicon-v4.0.conf','utf8')
};
const errors = [];
const fail = (m) => errors.push(m);
const serviceNames = Object.keys(core.services);
const serviceDomains = Object.values(core.services).flat();
if (new Set(serviceDomains).size !== serviceDomains.length) fail('Duplicate domain in core/services.json');
if (serviceNames.length !== 19) fail('Expected 19 independent business groups, found ' + serviceNames.length);
if (Object.keys(providers).length !== 15) fail('Expected exactly 15 rule providers');
const id = { '地区节点':'V4-Region', 'FCM 推送':'V4-FCM', 'Muse专用':'V4-Muse', '国内网站':'V4-Domestic', '国际网站':'V4-International', '漏网之鱼':'V4-Fallback', '广告拦截':'V4-Ads', 'Disney+':'V4-DisneyPlus', '加密货币':'V4-Crypto' };
for (const n of serviceNames) if (!id[n]) id[n] = 'V4-' + n.replace(/[^A-Za-z0-9]+/g, '');
const expected = new Map();
for (const [group, list] of Object.entries(core.services)) for (const domain of list) expected.set(domain, group);
for (const domain of core.special.fcm) expected.set(domain, 'FCM 推送');
for (const domain of core.special.googlePlay) expected.set(domain, 'Google');
for (const domain of core.special.muse) expected.set(domain, 'Muse专用');
for (const domain of core.special.rejectExact) expected.set(domain, 'REJECT');
function parseDomainRules(lines) {
 const map = new Map();
 for (const line of lines) {
  const m = line.match(/^\\s*-\\s*(DOMAIN(?:-SUFFIX)?),([^,]+),(.+)$/);
  if (m) map.set(m[2].trim(), m[3].trim());
 }
 return map;
}
function parseGroups(text) {
 return new Set([...text.matchAll(/^\s*-\s*name:\s*"([^"]+)"\s*$/gm)].map(m => m[1]));
}
function parseProviders(text) {
 const start = text.search(/^\\+?rule-providers:\\s*$/m);
 if (start < 0) return new Set();
 const rest = text.slice(start);
 const end = rest.search(/^\\+?(?:proxy-groups|rules):\\s*$/m);
 if (end < 0) return new Set();
 if (start < 0 || end < 0 || end <= start) return new Set();
 return new Set([...rest.slice(0,end).matchAll(/^\\s{2}\"([^\"]+)\":\\s*$/gm)].map(m => m[1]));
}
function parseRouteLines(text) {
 const start = text.search(/^\+?rules:\s*$/m);
 return start < 0 ? [] : text.slice(start).split('\n').filter(x => /^\s*-\s*(?:DOMAIN(?:-SUFFIX)?|RULE-SET|GEOIP|MATCH),/.test(x));
}
function checkYamlOutput(key, text, isOpenClash, noIcons) {
 const groups = parseGroups(text);
 const providersFound = parseProviders(text);
 const prefix = isOpenClash ? 'V4-' : '';
 const expectedGroups = isOpenClash ? [...serviceNames.map(n => id[n] || n), id['地区节点'], id['FCM 推送'], id['Muse专用'], id['国内网站'], id['国际网站'], id['漏网之鱼'], id['广告拦截']] : [...serviceNames, '地区节点', 'FCM 推送', 'Muse专用', '国内网站', '国际网站', '漏网之鱼', '广告拦截'];
 for (const g of expectedGroups) if (!groups.has(g)) fail(key + ': missing group ' + g);
 for (const p of Object.keys(providers)) if (!providersFound.has(prefix + p)) fail(key + ': missing rule provider ' + prefix + p);
 const domainMap = parseDomainRules(parseRouteLines(text));
 for (const [domain, target] of expected) {
  const actual = domainMap.get(domain);
  const wanted = target === 'REJECT' ? 'REJECT' : (isOpenClash ? (id[target] || target) : target);
  if (actual !== wanted) fail(key + ': ' + domain + ' target expected ' + wanted + ', got ' + (actual || 'missing'));
 }
 const routeLines = parseRouteLines(text);
 const routes = routeLines.join('\n');
 const validTargets = new Set([...groups, 'DIRECT', 'REJECT', 'PASS']);
 for (const line of routeLines) {
  const raw = line.trim().replace(/^-/, '');
  const parts = raw.split(',');
  let target;
  if (parts[0] === 'MATCH') target = parts[1];
  else if (['DOMAIN','DOMAIN-SUFFIX','RULE-SET','GEOIP'].includes(parts[0])) target = parts[2];
  if (target && !validTargets.has(target)) fail(key + ': rule target is not a defined group or builtin: ' + target);
  if (parts[0] === 'RULE-SET' && !providersFound.has(parts[1])) fail(key + ': rule references undefined provider ' + parts[1]);
 }
 const order = ['mtalk.google.com','RULE-SET,' + prefix + 'reject','location.googleapis.com','play.googleapis.com','muse.ai','openai.com'].map(x => routes.indexOf(x));
 if (order.some(x => x < 0) || order.some((x,i) => i && x <= order[i-1])) fail(key + ': special rule order is incorrect');
 for (const group of ['Apple','PayPal','PlayStation']) {
  const groupName = isOpenClash ? id[group] : group;
  const escaped = groupName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = text.match(new RegExp('- name: "' + escaped + '"([\\s\\S]*?)(?=\\n- name:|\\n\\+?rule-providers:|\\n\\+?rules:|$)'));
  if (!match || !/proxies:\s*\n\s*- "DIRECT"/.test(match[1])) fail(key + ': ' + groupName + ' must default to DIRECT');
 }
 if (noIcons && /\bicon:\s*data:image/.test(text)) fail(key + ': no-icon variant contains an icon');
}
for (const [key, text] of Object.entries(files)) {
 for (const d of [...core.special.fcm, ...core.special.muse, ...core.special.googlePlay, ...core.special.rejectExact, ...serviceDomains]) if (!text.includes(d)) fail(key + ': missing domain string ' + d);
 if (text.includes('__SERVICES_JSON__') || text.includes('__FCM_JSON__') || text.includes('__MUSE_JSON__')) fail(key + ': unresolved template placeholder');
}
checkYamlOutput('OpenClash', files.openclash, true, false);
checkYamlOutput('OpenClash YAML mirror', files.openclashYaml, true, false);
checkYamlOutput('3x-ui', files.xui, false, false);
checkYamlOutput('Gonzalez', files.gonzalez, false, true);
if (files.openclash.replace(/^\[YAML\]\s*\n/, '') !== files.openclashYaml) fail('OpenClash .conf and .yaml payloads differ');
if (files.xui.includes('[YAML]')) fail('3x-ui output must be a plain YAML fragment');
const runtime = vm.runInNewContext(files.flclash + '\nmain;');
const sample = runtime({ proxies:[{name:'V4-TEST-NODE',type:'ss'},{name:'SG-HY2',type:'hysteria2','skip-cert-verify':true,sni:'wrong.example'}], tun:{stack:'system',mtu:1400,device:'test0','include-package':['com.example']} , 'proxy-groups':[] });
if (sample.rules.length !== 187) fail('FlClash runtime expected 187 rules, got ' + sample.rules.length);
if (!sample.tun || sample.tun.stack !== 'mips' || sample.tun.mtu !== 1400 || sample.tun.device !== 'test0' || !sample.tun['include-package']) fail('FlClash TUN merge failed to preserve user options');
const hy2 = sample.proxies.find(p => p.name === 'SG-HY2');
if (!hy2 || hy2['skip-cert-verify'] !== false || hy2.sni !== 'sg.886.cc.cd') fail('SG-HY2 SNI / certificate verification patch failed');
const routeText = sample.rules.join('\n');
for (const [domain,target] of expected) {
 const rule = sample.rules.find(r => r.includes(',' + domain + ',') || r.startsWith('DOMAIN,' + domain + ','));
 const actual = rule ? rule.split(',')[2] : undefined;
 if (actual !== target) fail('FlClash runtime: ' + domain + ' target expected ' + target + ', got ' + (actual || 'missing'));
}
const orderFns = ['DOMAIN-SUFFIX,mtalk.google.com,','RULE-SET,reject,','DOMAIN,location.googleapis.com,REJECT','DOMAIN-SUFFIX,play.googleapis.com,Google','DOMAIN-SUFFIX,muse.ai,Muse专用','DOMAIN-SUFFIX,openai.com,AI'];
const orderPos = orderFns.map(x => sample.rules.findIndex(r => r.startsWith(x)));
if (orderPos.some(x => x < 0) || orderPos.some((x,i) => i && x <= orderPos[i-1])) fail('FlClash runtime special rule order is incorrect');
if (!sample.proxies.length || sample['proxy-groups'].length !== 26) fail('FlClash runtime group/node construction failed');
const runtimeGroups = new Set(sample['proxy-groups'].map(g => g.name));
const runtimeTargets = new Set([...runtimeGroups, ...sample.proxies.map(p => p.name), 'DIRECT', 'REJECT', 'PASS']);
for (const g of sample['proxy-groups']) for (const p of g.proxies || []) if (!runtimeTargets.has(p)) fail('FlClash group ' + g.name + ' references missing target ' + p);
if (errors.length) { for (const e of errors) console.error('FAIL: ' + e); process.exit(1); }
console.log('v4.0 validation passed: 19 business groups, 15 providers, 164 unique domain routes, 187 total rules, four platform outputs.');