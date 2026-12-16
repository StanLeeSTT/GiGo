import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import https from "node:https";
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";
import { createCollectionWorkerStore } from "../src/collection/store.ts";
import { registerCollectionAdapter } from "../src/collection/adapters.ts";
import { runCollectionWorkerBatch } from "../src/collection/worker.ts";
import { createDecodoAdapter } from "../src/collection/decodo.ts";
import { createApifyAdapter } from "../src/collection/apify.ts";
import { createSearxngAdapter } from "../src/collection/searxng.ts";
import { createYouTubeAdapter } from "../src/collection/youtube.ts";

const USER_AGENT = "GiGoSafeCollector/0.1";
const MAX_HTML_BYTES = 512 * 1024;
const MAX_ROBOTS_BYTES = 32 * 1024;
const REQUEST_TIMEOUT_MS = 8000;
const MAX_REDIRECTS = 3;

function ipv4Number(address) {
  if (isIP(address) !== 4) return null;
  return address.split(".").reduce((n, part) => ((n * 256) + Number(part)) >>> 0, 0) >>> 0;
}
function inCidr(address, base, bits) {
  const ip = ipv4Number(address), network = ipv4Number(base);
  if (ip === null || network === null) return false;
  const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
  return (ip & mask) === (network & mask);
}
export function isPublicIpv4(address) {
  if (ipv4Number(address) === null) return false;
  const denied = [["0.0.0.0",8],["10.0.0.0",8],["100.64.0.0",10],["127.0.0.0",8],["169.254.0.0",16],["172.16.0.0",12],["192.0.0.0",24],["192.0.2.0",24],["192.88.99.0",24],["192.168.0.0",16],["198.18.0.0",15],["198.51.100.0",24],["203.0.113.0",24],["224.0.0.0",4],["240.0.0.0",4]];
  return !denied.some(([base,bits]) => inCidr(address,base,bits));
}
function validateUrl(raw) {
  const url = new URL(raw), host = url.hostname.toLowerCase();
  if (url.protocol !== "https:" || url.username || url.password || (url.port && url.port !== "443")) throw new Error("Only credential-free HTTPS URLs on port 443 are allowed.");
  if (!host.includes(".") || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal") || isIP(host)) throw new Error("The destination hostname is not permitted.");
  return url;
}
async function pinnedAddress(hostname) {
  const records = await lookup(hostname, { all: true, family: 4, verbatim: true });
  if (!records.length || records.some(record => !isPublicIpv4(record.address))) throw new Error("DNS resolved outside the permitted public IPv4 range.");
  return records[0].address;
}
export async function safeHttpsGet(rawUrl, options = {}) {
  const url = validateUrl(rawUrl), address = await pinnedAddress(url.hostname);
  const maxBytes = options.maxBytes ?? MAX_HTML_BYTES, signal = options.signal;
  if (signal?.aborted) throw new Error("Request aborted.");
  return new Promise((resolve,reject) => {
    let settled = false;
    const finish = (fn,value) => { if (settled) return; settled = true; signal?.removeEventListener("abort",onAbort); fn(value); };
    const onAbort = () => request.destroy(new Error("Request aborted."));
    const request = https.request({
      protocol:"https:", hostname:url.hostname, port:443, method:"GET",
      path:url.pathname+url.search, agent:false, servername:url.hostname,
      lookup(_hostname,_options,callback) { callback(null,address,4); },
      headers:{"user-agent":USER_AGENT,"accept":"text/html,application/xhtml+xml,text/plain;q=0.5","accept-encoding":"identity","connection":"close"}
    }, response => {
      const chunks=[]; let bytes=0;
      response.on("data",chunk => { bytes+=chunk.length; if(bytes>maxBytes) response.destroy(new Error("Response exceeded byte limit.")); else chunks.push(chunk); });
      response.on("end",() => finish(resolve,{status:response.statusCode??0,headers:response.headers,body:Buffer.concat(chunks).toString("utf8"),resolvedAddress:address}));
      response.on("error",error => finish(reject,error));
    });
    request.setTimeout(REQUEST_TIMEOUT_MS,() => request.destroy(new Error("Request timed out.")));
    request.on("error",error => finish(reject,error));
    signal?.addEventListener("abort",onAbort,{once:true});
    request.end();
  });
}
function redirectTarget(response,currentUrl) {
  if(![301,302,303,307,308].includes(response.status)) return null;
  const location=response.headers.location;
  if(typeof location!=="string"||!location) throw new Error("Redirect missing location.");
  return new URL(location,currentUrl).toString();
}
async function getWithRedirects(rawUrl,options={}) {
  let current=validateUrl(rawUrl).toString(), requestCount=0;
  for(let hop=0;hop<=MAX_REDIRECTS;hop++) {
    const currentParsed=validateUrl(current);
    const hadRobotsCache=robotsCache.has(currentParsed.origin);
    if(!(await checkRobots(currentParsed,options.signal))) throw new Error("Robots policy disallows this page or redirect destination.");
    if(!hadRobotsCache) requestCount++;
    const response=await safeHttpsGet(current,options);
    requestCount++;
    const next=redirectTarget(response,current);
    if(!next) return {...response,finalUrl:current,requestCount};
    if(hop===MAX_REDIRECTS) throw new Error("Redirect limit exceeded.");
    current=validateUrl(next).toString();
  }
  throw new Error("Redirect limit exceeded.");
}
function parseRobotsGroups(robotsText) {
  const groups = [];
  let agents = [], rules = [];
  const flush = () => { if (agents.length) groups.push({ agents, rules }); agents = []; rules = []; };
  for (const raw of robotsText.split(/\r?\n/)) {
    const line = raw.split("#", 1)[0].trim();
    if (!line) continue;
    const colon = line.indexOf(":");
    if (colon < 0) continue;
    const key = line.slice(0, colon).trim().toLowerCase(), value = line.slice(colon + 1).trim();
    if (key === "user-agent") { if (rules.length) flush(); agents.push(value.toLowerCase()); }
    else if ((key === "allow" || key === "disallow") && agents.length && value) rules.push({ allow: key === "allow", value });
  }
  flush();
  return groups;
}

function evaluateRobotsRules(robotsText, targetUrl, matchesGroup, requireMatchingGroup) {
  const parsed = new URL(targetUrl), path = parsed.pathname + parsed.search;
  const matching = parseRobotsGroups(robotsText).filter(group => matchesGroup(group.agents));
  if (requireMatchingGroup && !matching.length) return false;
  const applicable = matching.flatMap(group => group.rules);
  // Wildcard/end-anchor syntax is not interpreted by this minimal parser.
  // Fail closed rather than accidentally treating a restrictive rule as a literal prefix.
  if (applicable.some(rule => /[*$]/.test(rule.value))) return false;
  const matched = applicable.filter(rule => path.startsWith(rule.value))
    .sort((a, b) => b.value.length - a.value.length || Number(b.allow) - Number(a.allow));
  return !matched.length || matched[0].allow;
}

export function robotsAllows(robotsText, targetUrl) {
  return evaluateRobotsRules(
    robotsText,
    targetUrl,
    agents => agents.some(agent => agent === "*" || USER_AGENT.toLowerCase().includes(agent)),
    false
  );
}

/**
 * Third-party providers use their own crawler identity. GiGo cannot safely
 * infer which named user-agent group they will match, so external adapters
 * require an explicit wildcard group. If none exists, fail closed.
 */
export function robotsAllowsExternal(robotsText, targetUrl) {
  return evaluateRobotsRules(robotsText, targetUrl, agents => agents.includes("*"), true);
}
const robotsCache=new Map();
async function checkRobots(url,signal) {
  if(robotsCache.has(url.origin)) {
    const cached=robotsCache.get(url.origin);
    return typeof cached==="string" ? robotsAllows(cached,url.toString()) : cached;
  }
  const response=await safeHttpsGet(new URL("/robots.txt",url.origin).toString(),{maxBytes:MAX_ROBOTS_BYTES,signal});
  const policy=response.status===404||response.status===410 ? true :
    response.status>=200&&response.status<300 ? response.body : false;
  robotsCache.set(url.origin,policy);
  return typeof policy==="string" ? robotsAllows(policy,url.toString()) : policy;
}

async function checkRobotsExternal(url, signal) {
  if (robotsCache.has(url.origin)) {
    const cached = robotsCache.get(url.origin);
    return typeof cached === "string" ? robotsAllowsExternal(cached, url.toString()) : cached;
  }
  const response = await safeHttpsGet(new URL("/robots.txt", url.origin).toString(), { maxBytes: MAX_ROBOTS_BYTES, signal });
  const policy = response.status === 404 || response.status === 410 ? true
    : response.status >= 200 && response.status < 300 ? response.body : false;
  robotsCache.set(url.origin, policy);
  return typeof policy === "string" ? robotsAllowsExternal(policy, url.toString()) : policy;
}
function decodeHtml(value) {
  return value.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi,(_m,e)=>{
    const k=e.toLowerCase();
    if(k.startsWith("#x")) return String.fromCodePoint(parseInt(k.slice(2),16));
    if(k.startsWith("#")) return String.fromCodePoint(parseInt(k.slice(1),10));
    return ({amp:"&",lt:"<",gt:">",quot:'"',apos:"'",nbsp:" "})[k]??_m;
  }).replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim();
}
export function extractPageMetadata(html,finalUrl) {
  const meta=name=>{
    const escaped=name.replaceAll(":","\\:");
    const first=new RegExp("<meta\\b(?=[^>]*(?:name|property)=[\\\"']"+escaped+"[\\\"'])[^>]*content=[\\\"']([^\\\"']*)[\\\"'][^>]*>","i");
    const second=new RegExp("<meta\\b(?=[^>]*content=[\\\"']([^\\\"']*)[\\\"'])(?=[^>]*(?:name|property)=[\\\"']"+escaped+"[\\\"'])[^>]*>","i");
    const match=html.match(first)||html.match(second); return match?decodeHtml(match[1]):null;
  };
  const title=html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const canonical=html.match(/<link\b(?=[^>]*rel=[\"']canonical[\"'])[^>]*href=[\"']([^\"']+)[\"']/i);
  let canonicalUrl=null; if(canonical) { try { canonicalUrl=new URL(canonical[1],finalUrl).toString(); } catch {} }
  return {title:meta("og:title")||(title?decodeHtml(title[1]):null),description:meta("description")||meta("og:description"),canonical_url:canonicalUrl};
}
async function executePublicMetadata(_actor,input,context) {
  robotsCache.clear();
  const urls=input.urls.slice(0,input.max_pages??5);
  const completed=new Set(Array.isArray(context.checkpoint?.completed_urls)?context.checkpoint.completed_urls:[]);
  const savedTotals=context.checkpoint?.totals&&typeof context.checkpoint.totals==="object"?context.checkpoint.totals:{};
  let pages=Number.isSafeInteger(savedTotals.pages)&&savedTotals.pages>=0?savedTotals.pages:0;
  let items=0; // This attempt's emissions; the database derives cumulative items from dataset.item_count.
  let requests=Number.isSafeInteger(savedTotals.requests)&&savedTotals.requests>=0?savedTotals.requests:0;
  let blocked=Number.isSafeInteger(context.checkpoint?.blocked)&&context.checkpoint.blocked>=0?context.checkpoint.blocked:0;
  const checkpoint=()=>({completed_urls:[...completed],blocked,totals:{pages,requests}});
  for(const suppliedUrl of urls) {
    if(context.signal.aborted) throw new Error("Collection cancelled.");
    if(completed.has(suppliedUrl)) continue;
    try {
      const start=validateUrl(suppliedUrl);
      const response=await getWithRedirects(start.toString(),{maxBytes:MAX_HTML_BYTES,signal:context.signal});
      requests+=response.requestCount;
      if(response.status===429||response.status>=500) throw new Error("Temporary page response HTTP "+response.status+".");
      if(response.status<200||response.status>=300) {
        blocked++; completed.add(suppliedUrl);
        await context.reportProgress({pages,items,requests,checkpoint:checkpoint()});
        continue;
      }
      const contentType=String(response.headers["content-type"]??"").toLowerCase();
      if(!contentType.includes("text/html")&&!contentType.includes("application/xhtml+xml")) {
        blocked++; completed.add(suppliedUrl);
        await context.reportProgress({pages,items,requests,checkpoint:checkpoint()});
        continue;
      }
      const metadata=extractPageMetadata(response.body,response.finalUrl);
      const itemKey=createHash("sha256").update(response.finalUrl).digest("hex");
      await context.emitItem({itemKey,sourceUrl:response.finalUrl,sourcePlatform:"web",sourceType:"web_page_metadata",observedAt:new Date().toISOString(),accessMethod:"pinned_public_https_get",permissionContext:{robots_checked:true,robots_allowed:true,authentication:false,redirects_revalidated:true},record:{url:response.finalUrl,...metadata,http_status:response.status,content_type:contentType}});
      pages++;items++;completed.add(suppliedUrl);
      await context.reportProgress({pages,items,requests,checkpoint:checkpoint()});
    } catch(error) {
      if(context.signal.aborted) throw error;
      if(String(error?.message??"").startsWith("Robots policy disallows")) {
        completed.add(suppliedUrl); blocked++;
        await context.reportProgress({pages,items,requests,checkpoint:checkpoint()});
        continue;
      }
      // Network, DNS, timeout, redirect and 429/5xx failures are retryable.
      // Completed URLs and cumulative page/request totals survive the retry.
      await context.reportProgress({pages,items,requests,checkpoint:{...checkpoint(),last_error:String(error?.message??"Collection error").slice(0,160)}});
      throw error;
    }
  }
  return {status:blocked?"partial":"completed",counters:{pages,items,requests},checkpoint:checkpoint()};
}
export function registerSafeHttpBatchAdapter() {
  registerCollectionAdapter({key:"gigo_safe_http_batch",executionModes:["batch_runner"],supports:capabilities=>capabilities.every(capability=>capability==="web_fetch"),execute:executePublicMetadata});
}
const PROVIDER_HEALTH_CONFIG = {
  gigo_safe_http_batch: {
    checkVersion: "safe-http-batch-v1", capabilities: ["web_fetch"],
    configuration: { adapter_key: "gigo_safe_http_batch", adapter_version: 1, execution_mode: "batch_runner", runner: "github_actions", network_policy: "public_https_only", authentication: "none" }
  },
  apify: {
    checkVersion: "apify-web-scraper-v1",
    credentialEnv: "APIFY_API_TOKEN", capabilities: ["web_fetch"],
    configuration: { adapter_key: "apify", adapter_version: 1, execution_mode: "batch_runner", runner: "github_actions", network_policy: "public_https_only", authentication: "bearer_secret", credential_ref: "APIFY_API_TOKEN" }
  },
  decodo: { checkVersion: "decodo-web-data-api-v1", credentialEnv: "DECODO_API_KEY", capabilities: ["web_fetch"], configuration: { adapter_key: "decodo", adapter_version: 1, execution_mode: "batch_runner", runner: "github_actions", network_policy: "public_https_only", authentication: "bearer_secret", credential_ref: "DECODO_API_KEY" } },
  searxng: { checkVersion: "searxng-json-v1", capabilities: ["web_search"], configuration: { adapter_key: "searxng", adapter_version: 1, execution_mode: "batch_runner", runner: "github_actions", network_policy: "runner_loopback_http", authentication: "none" } },
  youtube_data_api: { checkVersion: "youtube-data-api-v1", credentialEnv: "YOUTUBE_DATA_API_KEY", capabilities: ["social_discovery", "social_metrics", "video_metadata", "lead_discovery"], configuration: { adapter_key: "youtube_data_api", adapter_version: 1, execution_mode: "batch_runner", runner: "github_actions", network_policy: "google_official_api", authentication: "api_key", credential_ref: "YOUTUBE_DATA_API_KEY" } }
};

export async function findSingleProvider(supabaseUrl, serviceKey, providerKey, fetcher = fetch) {
  const base = supabaseUrl.replace(/\/+$/, "");
  const headers = { apikey: serviceKey, accept: "application/json" };
  if (!serviceKey.startsWith("sb_secret_")) headers.authorization = "Bearer " + serviceKey;
  const query = new URLSearchParams({
    provider_key: "eq." + providerKey,
    select: "id,status,configuration,capabilities"
  });
  const response = await fetcher(base + "/rest/v1/collection_providers?" + query.toString(), { headers, signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error("Provider lookup failed (" + response.status + ").");
  const rows = await response.json();
  if (!Array.isArray(rows) || rows.length > 1 || (rows.length === 1 && typeof rows[0]?.id !== "string")) {
    throw new Error("Expected at most one registered " + providerKey + " provider; lookup returned an invalid or ambiguous result.");
  }
  if (!rows.length) return null;
  const row = rows[0], config = row.configuration ?? {}, expected = PROVIDER_HEALTH_CONFIG[providerKey];
  if (!Array.isArray(row.capabilities) || !expected.capabilities.every(capability => row.capabilities.includes(capability))
      || Object.entries(expected.configuration).some(([key, value]) => config[key] !== value)) {
    throw new Error("Registered " + providerKey + " provider configuration does not match the reviewed runner.");
  }
  return row;
}

export async function verifyApifyCredential(token, fetcher = fetch) {
  if (!token || token.length > 512) throw new Error("APIFY_API_TOKEN is not configured.");
  const response = await fetcher("https://api.apify.com/v2/users/me", {
    method: "GET",
    headers: { authorization: "Bearer " + token, accept: "application/json" },
    signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) throw new Error(response.status === 401 || response.status === 403
    ? "Apify credential verification failed; check APIFY_API_TOKEN."
    : "Apify credential verification returned HTTP " + response.status + ".");
  const payload = await response.json();
  if (!payload?.data || typeof payload.data.username !== "string" || !payload.data.username) {
    throw new Error("Apify credential verification returned an invalid account response.");
  }
  return { verified: true };
}

export async function verifyDecodoCredential(apiKey, fetcher = fetch) {
  if (!apiKey || apiKey.length > 512) throw new Error("DECODO_API_KEY is not configured.");
  // This is one billable Web Data API scrape request. It runs only when the
  // owner manually invokes the health workflow and the provider is registered.
  const response = await fetcher("https://data.decodo.com/v1/scrape", {
    method: "POST",
    headers: { authorization: "Bearer " + apiKey, accept: "application/json", "content-type": "application/json" },
    body: JSON.stringify({ url: "https://ip.decodo.com/json" }),
    signal: AbortSignal.timeout(25000)
  });
  if (!response.ok) throw new Error(response.status === 401 || response.status === 403
    ? "Decodo credential verification failed; check DECODO_API_KEY."
    : "Decodo credential verification returned HTTP " + response.status + ".");
  const payload = await response.json();
  const first = Array.isArray(payload?.results) ? payload.results[0] : null;
  if (!first || Number(first.status_code) !== 200 || typeof first.content !== "string" || !first.content) {
    throw new Error("Decodo credential verification did not return a successful probe result.");
  }
  return { verified: true, requests_used: 1 };
}

export async function runTargetedProviderHealthCheck(providerKeys = ["apify", "decodo"]) {
  const allowed = new Set(["apify", "decodo"]);
  if (!Array.isArray(providerKeys) || providerKeys.length !== 2 || providerKeys[0] !== "apify" || providerKeys[1] !== "decodo"
      || providerKeys.some(key => !allowed.has(key))) {
    throw new Error("Targeted provider health check is restricted to Apify then Decodo.");
  }
  const supabaseUrl = process.env.SUPABASE_URL, serviceKey = process.env.SUPABASE_SECRET_KEY;
  if (!supabaseUrl || !serviceKey) throw new Error("Required worker secrets are not configured.");
  const store = createCollectionWorkerStore({ supabaseUrl, serviceKey });
  if (await store.healthCheck() !== "gigo-collection-worker-v1") throw new Error("Collection worker health RPC returned an unexpected version.");
  const results = [];
  for (const providerKey of providerKeys) {
    const definition = PROVIDER_HEALTH_CONFIG[providerKey];
    const credential = process.env[definition.credentialEnv];
    if (!credential) {
      results.push({ provider_key: providerKey, status: "credential_not_configured" });
      continue;
    }
    const provider = await findSingleProvider(supabaseUrl, serviceKey, providerKey);
    if (!provider) {
      results.push({ provider_key: providerKey, status: "not_registered" });
      continue;
    }
    if (providerKey === "apify") {
      // /users/me validates the account token; it does not start an Actor or
      // consume the owner's Apify Actor-run quota.
      await verifyApifyCredential(credential);
    } else {
      // Decodo's /scrape probe is billable. Reserve exactly one owner quota
      // unit before making the single provider request. Failed probes remain
      // reserved conservatively; no refund is inferred.
      await store.reserveProviderHealthUsage(provider.id);
      await verifyDecodoCredential(credential);
    }
    if (!await store.promoteProviderHealth(provider.id, definition.checkVersion)) {
      throw new Error(providerKey + " provider health promotion was rejected by database policy.");
    }
    results.push({ provider_key: providerKey, status: "healthy", credential_verified: true,
      ...(providerKey === "decodo" ? { health_probe_requests: 1, quota_reserved: 1 } : { actor_runs_started: 0 }) });
  }
  const complete = results.length === 2 && results.every(result => result.status === "healthy");
  const outcome = { health_check: complete ? "passed" : "incomplete", scope: ["apify", "decodo"], providers: results, collection_jobs_claimed: 0 };
  process.stdout.write(JSON.stringify(outcome) + "\\n");
  if (!complete) process.exitCode = 1;
  return outcome;
}

export async function runHealthCheck() {
  const supabaseUrl = process.env.SUPABASE_URL, serviceKey = process.env.SUPABASE_SECRET_KEY;
  if (!supabaseUrl || !serviceKey) throw new Error("Required worker secrets are not configured.");
  registerSafeHttpBatchAdapter();
  const { listRegisteredCollectionAdapters } = await import("../src/collection/adapters.ts");
  const adapter = listRegisteredCollectionAdapters().find(entry => entry.key === "gigo_safe_http_batch");
  if (!adapter || !adapter.executionModes.includes("batch_runner") || !adapter.supports(["web_fetch"])) {
    throw new Error("Safe HTTP adapter self-test failed.");
  }
  const store = createCollectionWorkerStore({ supabaseUrl, serviceKey });
  if (await store.healthCheck() !== "gigo-collection-worker-v1") throw new Error("Collection worker health RPC returned an unexpected version.");
  const results = [];
  const safeProvider = await findSingleProvider(supabaseUrl, serviceKey, "gigo_safe_http_batch");
  if (safeProvider) {
    // Verify outbound DNS pinning, TLS and bounded HTTPS response handling
    // before advertising the internal provider as healthy.
    const egressProbe = await safeHttpsGet("https://example.com/robots.txt", { maxBytes: MAX_ROBOTS_BYTES });
    if (![200, 204, 404, 410].includes(egressProbe.status)) {
      throw new Error("Public HTTPS egress probe returned an unexpected status.");
    }
    if (!await store.promoteProviderHealth(safeProvider.id, PROVIDER_HEALTH_CONFIG.gigo_safe_http_batch.checkVersion)) {
      throw new Error("Safe HTTP provider health promotion was rejected by database policy.");
    }
    results.push({ provider_key: "gigo_safe_http_batch", status: "healthy", egress_probe: "passed" });
  } else {
    results.push({ provider_key: "gigo_safe_http_batch", status: "not_registered" });
  }
  for (const providerKey of ["apify", "decodo", "youtube_data_api"]) {
    const definition = PROVIDER_HEALTH_CONFIG[providerKey];
    const credential = process.env[definition.credentialEnv];
    if (!credential) {
      results.push({ provider_key: providerKey, status: "credential_not_configured" });
      continue;
    }
    const provider = await findSingleProvider(supabaseUrl, serviceKey, providerKey);
    if (!provider) {
      results.push({ provider_key: providerKey, status: "not_registered" });
      continue;
    }
    if (providerKey === "apify") await verifyApifyCredential(credential);
    else if (providerKey === "decodo") await verifyDecodoCredential(credential);
    else {
      const endpoint = new URL("https://www.googleapis.com/youtube/v3/channels");
      endpoint.searchParams.set("part", "id"); endpoint.searchParams.set("id", "UC_x5XG1OV2P6uZZ5FSM9Ttw"); endpoint.searchParams.set("key", credential);
      const response = await fetch(endpoint, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(10000), redirect: "error" });
      if (!response.ok) throw new Error("YouTube Data API health check failed with HTTP " + response.status + ".");
      const payload = await response.json(); if (!payload || !Array.isArray(payload.items)) throw new Error("YouTube Data API health check returned invalid JSON.");
    }
    if (!await store.promoteProviderHealth(provider.id, definition.checkVersion)) {
      throw new Error(providerKey + " provider health promotion was rejected by database policy.");
    }
    results.push({ provider_key: providerKey, status: "healthy", credential_verified: true,
      ...(providerKey === "decodo" ? { health_probe_requests: 1 } : {}) });
  }
  const searxngProvider = await findSingleProvider(supabaseUrl, serviceKey, "searxng");
  if (searxngProvider) {
    const endpoint = new URL("/search?q=GiGo+health+check&format=json", "http://127.0.0.1:8888");
    const response = await fetch(endpoint, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(15000), redirect: "error" });
    if (!response.ok) throw new Error("Local SearXNG health check failed with HTTP " + response.status + ".");
    const payload = await response.json();
    if (!payload || !Array.isArray(payload.results)) throw new Error("Local SearXNG health check returned invalid JSON.");
    if (!await store.promoteProviderHealth(searxngProvider.id, PROVIDER_HEALTH_CONFIG.searxng.checkVersion)) {
      throw new Error("SearXNG provider health promotion was rejected by database policy.");
    }
    results.push({ provider_key: "searxng", status: "healthy", runtime: "ephemeral_github_actions_container" });
  } else {
    results.push({ provider_key: "searxng", status: "not_registered" });
  }
  if (!results.some(result => result.status === "healthy")) {
    throw new Error("No registered collection provider passed health verification. Register a provider and configure its matching GitHub Actions secret first.");
  }
  process.stdout.write(JSON.stringify({ health_check: "passed", providers: results, jobs_claimed: 0 }) + "\\n");
  return { health_check: "passed", providers: results, jobs_claimed: 0 };
}
/**
 * External collection providers fetch pages from their own infrastructure.
 * Preflight every owner-supplied URL against robots.txt using GiGo's pinned
 * public-HTTPS client before forwarding it to a third party. Disallowed URLs
 * are checkpointed as blocked and never sent to the provider.
 */
export function createRobotsPreflightAdapter(adapter, checkPolicy = checkRobotsExternal) {
  return {
    ...adapter,
    async execute(actor, input, context) {
      const pageLimit = Number.isSafeInteger(input.max_pages) && Number(input.max_pages) >= 1 && Number(input.max_pages) <= 10 ? Number(input.max_pages) : 5;
      const urls = Array.isArray(input.urls) ? input.urls.slice(0, pageLimit) : [];
      const previousCompleted = Array.isArray(context.checkpoint?.completed_urls)
        ? context.checkpoint.completed_urls.filter(value => typeof value === "string")
        : [];
      const completed = new Set(previousCompleted);
      const blocked = [];
      const allowed = [];
      let robotsRequests = 0;
      robotsCache.clear();
      for (const supplied of urls) {
        if (typeof supplied !== "string" || completed.has(supplied)) {
          allowed.push(supplied);
          continue;
        }
        const url = validateUrl(supplied);
        const cacheMiss = !robotsCache.has(url.origin);
        const permitted = await checkPolicy(url, context.signal);
        if (cacheMiss) robotsRequests++;
        if (permitted) allowed.push(supplied);
        else {
          blocked.push(supplied);
          completed.add(supplied);
        }
      }
      const baseRequests = Number.isSafeInteger(context.checkpoint?.requests) && context.checkpoint.requests >= 0
        ? context.checkpoint.requests : 0;
      const checkpoint = {
        ...context.checkpoint,
        completed_urls: [...completed],
        robots_blocked_urls: [...new Set([
          ...(Array.isArray(context.checkpoint?.robots_blocked_urls) ? context.checkpoint.robots_blocked_urls : []),
          ...blocked
        ])]
      };
      if (!allowed.length) {
        const resultCheckpoint = { ...checkpoint, requests: baseRequests + robotsRequests };
        await context.reportProgress({
          pages: Number(context.checkpoint?.pages ?? 0),
          items: 0,
          requests: baseRequests + robotsRequests,
          checkpoint: resultCheckpoint
        });
        return {
          status: blocked.length || checkpoint.robots_blocked_urls.length ? "partial" : "completed",
          counters: { pages: Number(context.checkpoint?.pages ?? 0), items: 0, requests: baseRequests + robotsRequests },
          checkpoint: resultCheckpoint
        };
      }
      const wrappedContext = {
        ...context,
        checkpoint,
        async reportProgress(progress) {
          const currentCheckpoint = {
            ...(progress.checkpoint ?? {}),
            robots_blocked_urls: checkpoint.robots_blocked_urls
          };
          await context.reportProgress({
            ...progress,
            requests: (progress.requests ?? baseRequests) + robotsRequests,
            checkpoint: currentCheckpoint
          });
        }
      };
      const result = await adapter.execute(actor, { ...input, urls: allowed }, wrappedContext);
      const resultCheckpoint = {
        ...(result.checkpoint ?? {}),
        completed_urls: [...new Set([
          ...(Array.isArray(result.checkpoint?.completed_urls) ? result.checkpoint.completed_urls : []),
          ...blocked
        ])],
        robots_blocked_urls: checkpoint.robots_blocked_urls,
        requests: result.counters.requests + robotsRequests
      };
      return {
        ...result,
        status: blocked.length || checkpoint.robots_blocked_urls.length ? "partial" : result.status,
        counters: { ...result.counters, requests: result.counters.requests + robotsRequests },
        checkpoint: resultCheckpoint
      };
    }
  };
}

function registerAvailableAdapters() {
  registerSafeHttpBatchAdapter();
  const decodoKey = process.env.DECODO_API_KEY;
  if (decodoKey) registerCollectionAdapter(createRobotsPreflightAdapter(createDecodoAdapter(decodoKey)));
  const apifyToken = process.env.APIFY_API_TOKEN;
  if (apifyToken) registerCollectionAdapter(createRobotsPreflightAdapter(createApifyAdapter({ apiToken: apifyToken })));
  registerCollectionAdapter(createSearxngAdapter("http://127.0.0.1:8888"));
  const youtubeKey = process.env.YOUTUBE_DATA_API_KEY;
  if (youtubeKey) registerCollectionAdapter(createYouTubeAdapter(youtubeKey));
}
export async function runBatchFromEnvironment() {
  const supabaseUrl=process.env.SUPABASE_URL,serviceKey=process.env.SUPABASE_SECRET_KEY;
  if(!supabaseUrl||!serviceKey) throw new Error("Required worker secrets are not configured.");
  registerAvailableAdapters();
  const store=createCollectionWorkerStore({supabaseUrl,serviceKey});
  const result=await runCollectionWorkerBatch(store,{limit:1,leaseSeconds:120});
  process.stdout.write(JSON.stringify(result)+"\\n"); return result;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href) {
  const targetedArg = process.argv.find(value => value.startsWith("--health-check-providers="));
  const task = targetedArg
    ? runTargetedProviderHealthCheck(targetedArg.slice("--health-check-providers=".length).split(","))
    : process.argv.includes("--health-check") ? runHealthCheck() : runBatchFromEnvironment();
  task().catch(error=>{process.stderr.write("Collection batch failed: "+String(error?.message??"Unknown error").slice(0,300)+"\\n");process.exitCode=1;});
}
