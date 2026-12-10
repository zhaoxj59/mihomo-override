#!/usr/bin/env node
const fs = require('node:fs');
const core = JSON.parse(fs.readFileSync('core/services.json','utf8'));
const providers = JSON.parse(fs.readFileSync('core/rule-providers.json','utf8'));
const files = {
 flclash: fs.readFileSync('FlClash-Override-v4.0-Remote.js','utf8'),
 openclash: fs.readFileSync('OpenClash-Override-v4.0.conf','utf8'),
 openclashYaml: fs.readFileSync('OpenClash-Override-v4.0.yaml','utf8'),
 xui: fs.readFileSync('3x-ui-global-routing-v4.0.yaml','utf8'),
 gonzalez: fs.readFileSync('gonzalez_overwrite_noicon-v4.0.conf','utf8')
};
const fail = (m) => { console.error('FAIL: ' + m); process.exitCode = 1; };
const domains = Object.values(core.services).flat();
if (new Set(domains).size !== domains.length) fail('Duplicate domain in core/services.json');
if (Object.keys(providers).length !== 15) fail('Expected exactly 15 rule providers');
if (Object.keys(core.services).length !== 19) fail('Expected 19 independent business groups');
for (const [key, content] of Object.entries(files)) {
 if (content.includes('__SERVICES_JSON__') || content.includes('__FCM_JSON__') || content.includes('__MUSE_JSON__')) fail(key + ': unresolved template placeholder');
 for (const d of core.special.fcm) if (!content.includes(d)) fail(key + ': missing FCM domain ' + d);
 for (const d of core.special.muse) if (!content.includes(d)) fail(key + ': missing Muse domain ' + d);
 for (const d of core.special.googlePlay) if (!content.includes(d)) fail(key + ': missing Google Play domain ' + d);
 for (const d of core.special.rejectExact) if (!content.includes(d)) fail(key + ': missing exact reject domain ' + d);
 for (const d of domains) if (!content.includes(d)) fail(key + ': missing service domain ' + d);
 for (const p of Object.keys(providers)) if (!content.includes(p)) fail(key + ': missing provider ' + p);
}
const js = files.flclash;
if (!js.includes('...oldTun')) fail('FlClash TUN must merge existing tun options');
if (!js.includes('proxy["skip-cert-verify"] = false')) fail('SG-HY2 certificate validation must remain enabled');
if (!js.includes('location.googleapis.com')) fail('FlClash location endpoint block missing');
const routeSection = js.slice(js.indexOf('const rules = []'));
const ordered = ['FCM_DOMAINS.forEach','rules.push("RULE-SET,reject','rules.push("DOMAIN,location.googleapis.com','GOOGLE_PLAY_DOMAINS.forEach','MUSE_DOMAINS.forEach','Object.keys(SERVICES).forEach'];
const positions = ordered.map(x => routeSection.indexOf(x));
if (positions.some(x => x < 0) || positions.some((x,i) => i && x <= positions[i-1])) fail('FlClash special rule ordering is invalid');
if (!files.openclash.includes('[YAML]') || !files.openclash.includes('+proxy-groups:')) fail('OpenClash module wrapper or operators missing');
if (!files.gonzalez.includes('[YAML]') || files.gonzalez.includes('icon: data:image')) fail('Gonzalez must remain a no-icon YAML module');
if (!files.xui.includes('proxy-groups:') || files.xui.includes('[YAML]')) fail('3x-ui output must be a plain global-routing YAML fragment');
if (!process.exitCode) console.log('v4.0 core/output validation passed.');