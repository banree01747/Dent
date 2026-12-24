import { HdcCatalogEntry } from '../types/dental';

const MOPH_OPENDATA_URL = 'https://opendata.moph.go.th/api/report_data';

export type HdcConnectionMode = 'proxy' | 'direct_browser';

export const CURATED_DENTAL_CATALOG: HdcCatalogEntry[] = [
  {
    tableName: 's_dental_caries_free',
    title: 'ร้อยละเด็กปราศจากฟันผุ (Caries Free — ยืนยันใช้งานได้จริง)',
    category: 'เด็กปฐมวัย / วัยเรียน',
    suggestedColumns: { hospcode: 'hospcode', numerator: 'result', denominator: 'target' },
    source: 'curated_moph',
  },
  {
    tableName: 's_dental_12',
    title: 'บริการสุขภาพช่องปากและฟันเด็กอายุ 12 ปี (ยืนยันใช้งานได้จริง)',
    category: 'เด็กวัยเรียน 6–12 ปี',
    suggestedColumns: { hospcode: 'hospcode', numerator: 'result', denominator: 'target' },
    source: 'curated_moph',
  },
  {
    tableName: 's_dental_caries_free_05',
    title: 'ร้อยละเด็กอายุ 0–5 ปี ปราศจากฟันผุ (ตรวจสอบชื่อตารางในพื้นที่)',
    category: 'เด็กปฐมวัย 0–5 ปี',
    suggestedColumns: { hospcode: 'hospcode', numerator: 'result', denominator: 'target' },
    source: 'curated_moph',
  },
  {
    tableName: 's_dental_exam_05',
    title: 'ร้อยละเด็กอายุ 0–5 ปี ได้รับการตรวจสุขภาพช่องปาก (ตรวจสอบชื่อตาราง)',
    category: 'เด็กปฐมวัย 0–5 ปี',
    suggestedColumns: { hospcode: 'hospcode', numerator: 'result', denominator: 'target' },
    source: 'curated_moph',
  },
  {
    tableName: 's_dental_fluoride_05',
    title: 'ร้อยละเด็กอายุ 0–5 ปี ได้รับบริการทาฟลูออไรด์วาร์นิช (ตรวจสอบชื่อตาราง)',
    category: 'เด็กปฐมวัย 0–5 ปี',
    suggestedColumns: { hospcode: 'hospcode', numerator: 'result', denominator: 'target' },
    source: 'curated_moph',
  },
  {
    tableName: 's_dental_sealant',
    title: 'ร้อยละเด็กอายุ 6–12 ปี เคลือบหลุมร่องฟัน (ตรวจสอบชื่อตาราง)',
    category: 'เด็กวัยเรียน 6–12 ปี',
    suggestedColumns: { hospcode: 'hospcode', numerator: 'result', denominator: 'target' },
    source: 'curated_moph',
  },
  {
    tableName: 's_dental_denture',
    title: 'บริการใส่ฟันเทียมถอดได้ในผู้สูงอายุ (ตรวจสอบชื่อตาราง)',
    category: 'ผู้สูงอายุ',
    suggestedColumns: { hospcode: 'hospcode', numerator: 'result', denominator: 'target' },
    source: 'curated_moph',
  },
  {
    tableName: 's_dental_access',
    title: 'อัตราการเข้าถึงบริการทันตกรรมทุกสิทธิ (ตรวจสอบชื่อตาราง)',
    category: 'การเข้าถึงบริการ',
    suggestedColumns: { hospcode: 'hospcode', numerator: 'visit', denominator: 'target' },
    source: 'curated_moph',
  },
];

// แคชฝั่งเบราว์เซอร์ 3 นาที สำหรับโหมดเชื่อมต่อ MOPH โดยตรง
const directBrowserCache = new Map<
  string,
  { cachedAt: number; result: { ok: boolean; status: number; rows: Array<Record<string, unknown>>; error?: string } }
>();
const DIRECT_CACHE_TTL_MS = 3 * 60 * 1000;

function filterDonPhutRows(
  rows: Array<Record<string, unknown>>,
  districtPrefix: string,
  hospcodes: string[],
): Array<Record<string, unknown>> {
  const codeSet = new Set(hospcodes.map((c) => c.trim()).filter(Boolean));
  return rows.filter((row) => {
    const area = String(row.areacode ?? row.ampurcode ?? row.tamboncode ?? '').trim();
    const hosp = String(row.hospcode ?? '').trim();
    const matchesArea = districtPrefix.length > 0 && area.startsWith(districtPrefix);
    const matchesHosp = hosp.length > 0 && codeSet.has(hosp);
    return matchesArea || matchesHosp;
  });
}

function parseMophErrorText(status: number, rawText: string, tableName: string): string {
  const trimmed = rawText.trim();
  const isCloudflareChallenge =
    trimmed.toLowerCase().includes('just a moment') ||
    trimmed.toLowerCase().includes('cloudflare') ||
    trimmed.startsWith('<!doctype html') ||
    trimmed.startsWith('<html');

  if (status === 429 || (isCloudflareChallenge && status >= 400)) {
    return 'MOPH Open Data จำกัดการเรียกชั่วคราว (HTTP 429) — รอ 10–15 วินาทีแล้วลองซิงค์ใหม่';
  }

  try {
    const parsed = JSON.parse(trimmed) as { message?: string; error?: string };
    const msg = parsed.message || parsed.error;
    if (msg) {
      if (msg.includes('ไม่พบรายงาน')) {
        return `ไม่พบตาราง "${tableName}" บน MOPH Open Data (HTTP ${status}) — แก้ชื่อตารางหรือกรอกข้อมูลในหน้าผู้ดูแลระบบ`;
      }
      return `${msg} (HTTP ${status})`;
    }
  } catch {
    // non-json
  }

  return `MOPH HDC API ตอบกลับ HTTP ${status}`;
}

async function fetchMophDirectFromBrowser(params: {
  tableName: string;
  year: string;
  province: string;
  limit?: number;
  offset?: number;
}): Promise<{ ok: boolean; status: number; rows: Array<Record<string, unknown>>; error?: string }> {
  const cleanTable = params.tableName.trim();
  const cleanYear = params.year.trim();
  const cleanProvince = params.province.trim();
  const cacheKey = `${cleanTable}:${cleanYear}:${cleanProvince}`;

  const cached = directBrowserCache.get(cacheKey);
  if (cached && Date.now() - cached.cachedAt < DIRECT_CACHE_TTL_MS && cached.result.ok) {
    return cached.result;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const resp = await fetch(MOPH_OPENDATA_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        tableName: cleanTable,
        year: cleanYear,
        province: cleanProvince,
        type: 'json',
        limit: params.limit ?? 2000,
        offset: params.offset ?? 0,
      }),
      signal: controller.signal,
    });
    clearTimeout(timeout);
    const rawText = await resp.text();

    if (!resp.ok) {
      return {
        ok: false,
        status: resp.status,
        rows: [],
        error: parseMophErrorText(resp.status, rawText, cleanTable),
      };
    }

    if (
      rawText.trim().toLowerCase().startsWith('<!doctype html') ||
      rawText.trim().toLowerCase().includes('just a moment')
    ) {
      return {
        ok: false,
        status: 429,
        rows: [],
        error: 'MOPH Open Data แสดงหน้าตรวจสอบอัตโนมัติ (Cloudflare) — รอสักครู่แล้วลองใหม่',
      };
    }

    const payload = JSON.parse(rawText);
    const rows: Array<Record<string, unknown>> = Array.isArray(payload)
      ? payload
      : Array.isArray((payload as { data?: unknown })?.data)
        ? ((payload as { data: Array<Record<string, unknown>> }).data)
        : [];

    const result = { ok: true, status: resp.status, rows };
    directBrowserCache.set(cacheKey, { cachedAt: Date.now(), result });
    return result;
  } catch (err) {
    clearTimeout(timeout);
    return {
      ok: false,
      status: 0,
      rows: [],
      error:
        err instanceof Error
          ? `เชื่อมต่อ MOPH Open Data โดยตรงไม่สำเร็จ (${err.message})`
          : 'เชื่อมต่อ MOPH Open Data โดยตรงไม่สำเร็จ',
    };
  }
}

export interface SyncBatchResponse {
  ok: boolean;
  fetchedAt: string;
  connectionMode: HdcConnectionMode;
  results: Array<{
    kpiId: string;
    tableName: string;
    ok: boolean;
    status: number;
    totalProvinceRecords: number;
    donphutRecords: Array<Record<string, unknown>>;
    error?: string;
  }>;
}

export async function syncHdcBatchWithFallback(params: {
  year: string;
  province: string;
  district: string;
  hospcodes: string[];
  mappings: Array<{ kpiId: string; tableName: string }>;
}): Promise<SyncBatchResponse> {
  let shouldFallbackDirect = false;
  let proxyFailureDetail = '';

  try {
    const response = await fetch('/api/hdc/sync-batch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });

    const contentType = response.headers.get('content-type') ?? '';
    if (response.ok && contentType.includes('application/json')) {
      const data = (await response.json()) as Omit<SyncBatchResponse, 'connectionMode'>;
      if (data && Array.isArray(data.results)) {
        return {
          ...data,
          connectionMode: 'proxy',
        };
      }
    }

    // ถ้า backend proxy ไม่ถูกเปิดใช้งาน (เช่น Shared App URL ที่เสิร์ฟเฉพาะ static dist -> 404/405/HTML)
    if (
      response.status === 404 ||
      response.status === 405 ||
      response.status === 502 ||
      response.status === 503 ||
      !contentType.includes('application/json')
    ) {
      shouldFallbackDirect = true;
      proxyFailureDetail = `Proxy HTTP ${response.status}`;
    } else {
      throw new Error(`Proxy error ${response.status}`);
    }
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('Proxy error 400')) {
      throw err;
    }
    shouldFallbackDirect = true;
    proxyFailureDetail = err instanceof Error ? err.message : 'Proxy unreachable';
  }

  if (!shouldFallbackDirect) {
    throw new Error(proxyFailureDetail || 'ไม่สามารถเชื่อมต่อ Proxy ได้');
  }

  // Fallback: เรียก MOPH Open Data API โดยตรงจากเบราว์เซอร์ (รองรับ CORS *)
  const tableCache = new Map<
    string,
    { ok: boolean; status: number; rows: Array<Record<string, unknown>>; error?: string }
  >();
  const results: SyncBatchResponse['results'] = [];
  let madeNetworkCall = false;

  for (const item of params.mappings) {
    const tableName = item.tableName.trim();
    if (!/^[a-zA-Z0-9_]{2,80}$/.test(tableName)) {
      results.push({
        kpiId: item.kpiId,
        tableName,
        ok: false,
        status: 400,
        totalProvinceRecords: 0,
        donphutRecords: [],
        error: 'ชื่อตารางไม่ถูกต้อง (ใช้เฉพาะตัวอักษรภาษาอังกฤษ ตัวเลข และ _)',
      });
      continue;
    }

    let resData = tableCache.get(tableName);
    if (!resData) {
      if (madeNetworkCall) {
        await new Promise((resolve) => setTimeout(resolve, 650));
      }
      resData = await fetchMophDirectFromBrowser({
        tableName,
        year: params.year,
        province: params.province,
      });
      tableCache.set(tableName, resData);
      madeNetworkCall = true;
    }

    const donphutRecords = resData.ok
      ? filterDonPhutRows(resData.rows, params.district, params.hospcodes)
      : [];

    results.push({
      kpiId: item.kpiId,
      tableName,
      ok: resData.ok,
      status: resData.status,
      totalProvinceRecords: resData.rows.length,
      donphutRecords,
      error: resData.error,
    });
  }

  return {
    ok: true,
    fetchedAt: new Date().toISOString(),
    connectionMode: 'direct_browser',
    results,
  };
}

export async function queryHdcSingleWithFallback(params: {
  tableName: string;
  year: string;
  province: string;
  district: string;
  hospcodes: string[];
  limit?: number;
}): Promise<{
  ok: boolean;
  connectionMode: HdcConnectionMode;
  detectedColumns?: string[];
  sampleRecords?: Array<Record<string, unknown>>;
  totalProvinceRecords?: number;
  error?: string;
}> {
  try {
    const resp = await fetch('/api/hdc/query', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const contentType = resp.headers.get('content-type') ?? '';
    if (resp.ok && contentType.includes('application/json')) {
      const data = await resp.json();
      return { ...data, connectionMode: 'proxy' };
    }
    if (
      resp.status !== 404 &&
      resp.status !== 405 &&
      resp.status !== 502 &&
      resp.status !== 503 &&
      contentType.includes('application/json')
    ) {
      const errData = await resp.json();
      return { ok: false, connectionMode: 'proxy', error: errData.error || `HTTP ${resp.status}` };
    }
  } catch {
    // fall through to direct browser query
  }

  const resData = await fetchMophDirectFromBrowser({
    tableName: params.tableName,
    year: params.year,
    province: params.province,
    limit: params.limit ?? 1500,
  });
  const filtered = resData.ok
    ? filterDonPhutRows(resData.rows, params.district, params.hospcodes)
    : [];
  const sampleRows = (filtered.length > 0 ? filtered : resData.rows).slice(0, 5);
  const detectedColumns =
    sampleRows.length > 0
      ? Object.keys(sampleRows[0])
      : ['hospcode', 'areacode', 'b_year', 'target', 'result'];

  return {
    ok: resData.ok,
    connectionMode: 'direct_browser',
    detectedColumns,
    sampleRecords: sampleRows,
    totalProvinceRecords: resData.rows.length,
    error: resData.error,
  };
}

export async function fetchHdcCatalogWithFallback(query: string): Promise<{
  liveCatalogConnected: boolean;
  tables: HdcCatalogEntry[];
}> {
  try {
    const resp = await fetch(`/api/hdc/catalog?q=${encodeURIComponent(query)}`);
    const contentType = resp.headers.get('content-type') ?? '';
    if (resp.ok && contentType.includes('application/json')) {
      const data = (await resp.json()) as {
        liveCatalogConnected: boolean;
        tables: HdcCatalogEntry[];
      };
      return {
        liveCatalogConnected: Boolean(data.liveCatalogConnected),
        tables: data.tables ?? CURATED_DENTAL_CATALOG,
      };
    }
  } catch {
    // fallback below
  }

  const q = query.trim().toLowerCase();
  const filtered = q
    ? CURATED_DENTAL_CATALOG.filter(
        (item) =>
          item.tableName.toLowerCase().includes(q) ||
          item.title.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q),
      )
    : CURATED_DENTAL_CATALOG;

  return {
    liveCatalogConnected: false,
    tables: filtered,
  };
}
