#!/usr/bin/env node
const fs = require('node:fs');
const core = JSON.parse(fs.readFileSync('core/services.json','utf8'));
const providers = JSON.parse(fs.readFileSync('core/rule-providers.json','utf8'));
const files = {
 flclash: fs.readFileSync('FlClash-Override-v4.0-Remote.js','utf8'),
 openclash: fs.readFileSync('OpenClash-Override-v4.0.conf','utf8'),
 xui: fs.readFileSync('3x-ui-global-routing-v4.0.yaml','utf8'),
 gonzalez: fs.readFileSync('gonzalez_overwrite_noicon-v4.0.conf','utf8')
};
const fail = (m) => { console.error('FAIL: ' + m); process.exitCode = 1; };
const domains = Object.values(core.services).flat();
if (new Set(domains).size !== domains.length) fail('Duplicate domain in core/services.json');
if (Object.keys(providers).length !== 15) fail('Expected exactly 15 rule providers');
for (const [key, content] of Object.entries(files)) {
 if (content.includes('__SERVICES_JSON__') || content.includes('__FCM_JSON__')) fail(key + ': unresolved template placeholder');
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
const ruleIndex = (s, fragment) => s.indexOf(fragment);
for (const [key, content] of Object.entries(files)) {
 const fcm = ruleIndex(content, 'mtalk.google.com');
 const ads = ruleIndex(content, 'category-ads-all');
 const muse = ruleIndex(content, 'muse.ai');
 const ai = ruleIndex(content, 'openai.com');
 if (fcm < 0 || ads < 0 || muse < 0 || ai < 0) fail(key + ': key route blocks missing');
 if (key === 'flclash' && !(fcm < ads && ads < muse && muse < ai)) fail('FlClash special rule order is invalid');
}
if (!process.exitCode) console.log('v4.0 core/output validation passed.');