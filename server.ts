import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MOPH_OPENDATA_URL = 'https://opendata.moph.go.th/api/report_data';
const MOPH_CATALOG_URLS = [
  'https://opendata.moph.go.th/api/index',
  'https://opendata.moph.go.th/api/report_catalog',
];

interface HdcRawRow {
  hospcode?: string;
  hosname?: string;
  areacode?: string;
  b_year?: string | number;
  target?: string | number;
  result?: string | number;
  total?: string | number;
  patient?: string | number;
  visit?: string | number;
  [key: string]: unknown;
}

interface CatalogTableEntry {
  tableName: string;
  title: string;
  category: string;
  verifiedLive?: boolean;
  suggestedColumns: {
    hospcode: string;
    numerator: string;
    denominator: string;
  };
  source: 'live_moph' | 'curated_moph';
}

const MOPH_REQUEST_HEADERS = {
  'Content-Type': 'application/json',
  Accept: 'application/json',
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
};

const CURATED_DENTAL_CATALOG: CatalogTableEntry[] = [
  {
    tableName: 's_dental_caries_free',
    title: 'ร้อยละเด็กปราศจากฟันผุ (Caries Free — ยืนยันใช้งานได้จริง)',
    category: 'เด็กปฐมวัย / วัยเรียน',
    verifiedLive: true,
    suggestedColumns: { hospcode: 'hospcode', numerator: 'result', denominator: 'target' },
    source: 'curated_moph',
  },
  {
    tableName: 's_dental_12',
    title: 'บริการสุขภาพช่องปากและฟันเด็กอายุ 12 ปี (ยืนยันใช้งานได้จริง)',
    category: 'เด็กวัยเรียน 6–12 ปี',
    verifiedLive: true,
    suggestedColumns: { hospcode: 'hospcode', numerator: 'result', denominator: 'target' },
    source: 'curated_moph',
  },
  {
    tableName: 's_dental_caries_free_05',
    title: 'ร้อยละเด็กอายุ 0–5 ปี ปราศจากฟันผุ (ตรวจสอบชื่อตารางในพื้นที่)',
    category: 'เด็กปฐมวัย 0–5 ปี',
    verifiedLive: false,
    suggestedColumns: { hospcode: 'hospcode', numerator: 'result', denominator: 'target' },
    source: 'curated_moph',
  },
  {
    tableName: 's_dental_exam_05',
    title: 'ร้อยละเด็กอายุ 0–5 ปี ได้รับการตรวจสุขภาพช่องปาก (ตรวจสอบชื่อตาราง)',
    category: 'เด็กปฐมวัย 0–5 ปี',
    verifiedLive: false,
    suggestedColumns: { hospcode: 'hospcode', numerator: 'result', denominator: 'target' },
    source: 'curated_moph',
  },
  {
    tableName: 's_dental_fluoride_05',
    title: 'ร้อยละเด็กอายุ 0–5 ปี ได้รับบริการทาฟลูออไรด์วาร์นิช (ตรวจสอบชื่อตาราง)',
    category: 'เด็กปฐมวัย 0–5 ปี',
    verifiedLive: false,
    suggestedColumns: { hospcode: 'hospcode', numerator: 'result', denominator: 'target' },
    source: 'curated_moph',
  },
  {
    tableName: 's_dental_sealant',
    title: 'ร้อยละเด็กอายุ 6–12 ปี เคลือบหลุมร่องฟัน (ตรวจสอบชื่อตาราง)',
    category: 'เด็กวัยเรียน 6–12 ปี',
    verifiedLive: false,
    suggestedColumns: { hospcode: 'hospcode', numerator: 'result', denominator: 'target' },
    source: 'curated_moph',
  },
  {
    tableName: 's_dental_denture',
    title: 'บริการใส่ฟันเทียมถอดได้ในผู้สูงอายุ (ตรวจสอบชื่อตาราง)',
    category: 'ผู้สูงอายุ',
    verifiedLive: false,
    suggestedColumns: { hospcode: 'hospcode', numerator: 'result', denominator: 'target' },
    source: 'curated_moph',
  },
  {
    tableName: 's_dental_access',
    title: 'อัตราการเข้าถึงบริการทันตกรรมทุกสิทธิ (ตรวจสอบชื่อตาราง)',
    category: 'การเข้าถึงบริการ',
    verifiedLive: false,
    suggestedColumns: { hospcode: 'hospcode', numerator: 'visit', denominator: 'target' },
    source: 'curated_moph',
  },
];

// แคชผลลัพธ์ชั่วคราว 5 นาทีในหน่วยความจำ ลดการชน Rate Limit (HTTP 429) ของ MOPH Open Data
const HDC_CACHE_TTL_MS = 5 * 60 * 1000;
const hdcMemoryCache = new Map<
  string,
  { cachedAt: number; result: { ok: boolean; status: number; rows: HdcRawRow[]; error?: string } }
>();

function isValidTableName(name: unknown): name is string {
  return typeof name === 'string' && /^[a-zA-Z0-9_]{2,80}$/.test(name.trim());
}

function isValidYear(year: unknown): year is string {
  return (typeof year === 'string' || typeof year === 'number') && /^\d{4}$/.test(String(year).trim());
}

function filterDonPhutRecords(rows: HdcRawRow[], districtPrefix: string, hospcodes: string[]): HdcRawRow[] {
  const codeSet = new Set(hospcodes.map((c) => c.trim()).filter(Boolean));
  return rows.filter((row) => {
    const area = String(row.areacode ?? row.ampurcode ?? row.tamboncode ?? '').trim();
    const hosp = String(row.hospcode ?? '').trim();
    const matchesArea = districtPrefix.length > 0 && area.startsWith(districtPrefix);
    const matchesHosp = hosp.length > 0 && codeSet.has(hosp);
    return matchesArea || matchesHosp;
  });
}

function parseMophErrorMessage(status: number, rawText: string, tableName: string): string {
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
    // non-JSON response
  }

  return `MOPH HDC API ตอบกลับ HTTP ${status}`;
}

async function fetchHdcReport(params: {
  tableName: string;
  year: string;
  province: string;
  limit?: number;
  offset?: number;
  skipCache?: boolean;
}): Promise<{ ok: boolean; status: number; rows: HdcRawRow[]; error?: string }> {
  const cleanTable = params.tableName.trim();
  const cleanYear = params.year.trim();
  const cleanProvince = params.province.trim();
  const cacheKey = `${cleanTable}:${cleanYear}:${cleanProvince}`;

  if (!params.skipCache) {
    const cached = hdcMemoryCache.get(cacheKey);
    if (cached && Date.now() - cached.cachedAt < HDC_CACHE_TTL_MS && cached.result.ok) {
      return cached.result;
    }
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  try {
    const response = await fetch(MOPH_OPENDATA_URL, {
      method: 'POST',
      headers: MOPH_REQUEST_HEADERS,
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
    const rawText = await response.text();

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        rows: [],
        error: parseMophErrorMessage(response.status, rawText, cleanTable),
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
    const rows: HdcRawRow[] = Array.isArray(payload)
      ? payload
      : Array.isArray((payload as { data?: unknown })?.data)
        ? ((payload as { data: HdcRawRow[] }).data)
        : [];

    const result = { ok: true, status: response.status, rows };
    hdcMemoryCache.set(cacheKey, { cachedAt: Date.now(), result });
    return result;
  } catch (err) {
    clearTimeout(timeout);
    const message =
      err instanceof Error ? err.message : 'ไม่สามารถเชื่อมต่อ MOPH Open Data ได้';
    return { ok: false, status: 502, rows: [], error: message };
  }
}

async function fetchLiveMophCatalog(): Promise<{ liveEntries: CatalogTableEntry[]; liveOk: boolean }> {
  for (const url of MOPH_CATALOG_URLS) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      const resp = await fetch(url, {
        headers: {
          Accept: 'application/json',
          'User-Agent': MOPH_REQUEST_HEADERS['User-Agent'],
        },
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (!resp.ok) continue;
      const text = await resp.text();
      if (text.trim().toLowerCase().startsWith('<!doctype html')) continue;
      const json = JSON.parse(text);
      const arr = Array.isArray(json)
        ? json
        : Array.isArray((json as { data?: unknown })?.data)
          ? ((json as { data: Array<Record<string, unknown>> }).data)
          : [];
      const dentalRows = arr
        .filter((item) => {
          const textItem = JSON.stringify(item).toLowerCase();
          return (
            textItem.includes('dental') ||
            textItem.includes('oral') ||
            textItem.includes('caries') ||
            textItem.includes('ทันต') ||
            textItem.includes('ฟัน') ||
            textItem.includes('ช่องปาก')
          );
        })
        .slice(0, 40)
        .map((item) => ({
          tableName: String(item.tableName ?? item.table_name ?? item.report_id ?? item.id ?? ''),
          title: String(item.title ?? item.report_name ?? item.name ?? item.tableName ?? ''),
          category: String(item.category ?? item.group_name ?? 'MOPH Open Data Live'),
          verifiedLive: true,
          suggestedColumns: { hospcode: 'hospcode', numerator: 'result', denominator: 'target' },
          source: 'live_moph' as const,
        }))
        .filter((entry) => entry.tableName.length > 0);

      if (dentalRows.length > 0) {
        return { liveEntries: dentalRows, liveOk: true };
      }
    } catch {
      clearTimeout(timeout);
    }
  }
  return { liveEntries: [], liveOk: false };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'donphut-dental-hdc-proxy', timestamp: new Date().toISOString() });
  });

  app.get('/api/hdc/catalog', async (req, res) => {
    const query = String(req.query.q ?? '').trim().toLowerCase();
    const { liveEntries, liveOk } = await fetchLiveMophCatalog();

    const mergedMap = new Map<string, CatalogTableEntry>();
    for (const entry of CURATED_DENTAL_CATALOG) {
      mergedMap.set(entry.tableName, entry);
    }
    for (const entry of liveEntries) {
      if (!mergedMap.has(entry.tableName)) {
        mergedMap.set(entry.tableName, entry);
      }
    }

    const all = Array.from(mergedMap.values());
    const filtered = query
      ? all.filter(
          (item) =>
            item.tableName.toLowerCase().includes(query) ||
            item.title.toLowerCase().includes(query) ||
            item.category.toLowerCase().includes(query),
        )
      : all;

    res.json({
      ok: true,
      liveCatalogConnected: liveOk,
      count: filtered.length,
      tables: filtered,
      fetchedAt: new Date().toISOString(),
    });
  });

  app.post('/api/hdc/query', async (req, res) => {
    const {
      tableName,
      year = '2569',
      province = '19',
      district = '1906',
      hospcodes = ['10812', '04321', '04322', '04323', '04324'],
      limit = 1500,
      offset = 0,
    } = req.body ?? {};

    if (!isValidTableName(tableName)) {
      res.status(400).json({ ok: false, error: 'รหัสตาราง HDC (tableName) ไม่ถูกต้อง' });
      return;
    }

    if (!isValidYear(year)) {
      res.status(400).json({ ok: false, error: 'ปีงบประมาณ (year) ต้องเป็นตัวเลข 4 หลัก เช่น 2569' });
      return;
    }

    const provinceCode = /^\d{2}$/.test(String(province)) ? String(province) : '19';
    const districtCode = /^\d{4}$/.test(String(district)) ? String(district) : '1906';
    const safeHospcodes = Array.isArray(hospcodes) ? hospcodes.map(String) : [];

    const result = await fetchHdcReport({
      tableName,
      year: String(year),
      province: provinceCode,
      limit: Math.min(Math.max(Number(limit) || 1500, 1), 5000),
      offset: Math.max(Number(offset) || 0, 0),
    });

    const filtered = result.ok ? filterDonPhutRecords(result.rows, districtCode, safeHospcodes) : [];
    const sampleRows = (filtered.length > 0 ? filtered : result.rows).slice(0, 5);
    const detectedColumns =
      sampleRows.length > 0 ? Object.keys(sampleRows[0]) : ['hospcode', 'areacode', 'b_year', 'target', 'result'];

    res.json({
      ok: result.ok,
      source: 'moph_opendata',
      endpoint: MOPH_OPENDATA_URL,
      tableName,
      year: String(year),
      province: provinceCode,
      district: districtCode,
      fetchedAt: new Date().toISOString(),
      status: result.status,
      totalProvinceRecords: result.rows.length,
      donphutRecords: filtered,
      sampleRecord: sampleRows[0] ?? null,
      sampleRecords: sampleRows,
      detectedColumns,
      error: result.error,
    });
  });

  app.post('/api/hdc/sync-batch', async (req, res) => {
    const {
      year = '2569',
      province = '19',
      district = '1907',
      hospcodes = ['10812', '04321', '04322', '04323', '04324'],
      mappings = [],
    } = req.body ?? {};

    if (!isValidYear(year)) {
      res.status(400).json({ ok: false, error: 'ปีงบประมาณไม่ถูกต้อง' });
      return;
    }

    if (!Array.isArray(mappings) || mappings.length === 0 || mappings.length > 20) {
      res.status(400).json({ ok: false, error: 'รายการ mappings ต้องมี 1–20 รายการ' });
      return;
    }

    const provinceCode = /^\d{2}$/.test(String(province)) ? String(province) : '19';
    const districtCode = /^\d{4}$/.test(String(district)) ? String(district) : '1907';
    const safeHospcodes = Array.isArray(hospcodes) ? hospcodes.map(String) : [];

    // เรียกทีละตารางแบบเว้นระยะและไม่ยิงซ้ำ เพื่อลดโอกาสติด Rate Limit (HTTP 429) จาก MOPH
    const batchTableCache = new Map<
      string,
      { ok: boolean; status: number; rows: HdcRawRow[]; error?: string }
    >();
    const results: Array<{
      kpiId: string;
      tableName: string;
      ok: boolean;
      status: number;
      totalProvinceRecords: number;
      donphutRecords: HdcRawRow[];
      error?: string;
    }> = [];

    let madeNetworkCall = false;
    for (const item of mappings as Array<{ kpiId?: string; tableName?: string }>) {
      const kpiId = String(item?.kpiId ?? '');
      const tableName = String(item?.tableName ?? '').trim();

      if (!isValidTableName(tableName)) {
        results.push({
          kpiId,
          tableName,
          ok: false,
          status: 400,
          totalProvinceRecords: 0,
          donphutRecords: [],
          error: 'ชื่อตารางไม่ถูกต้อง (ใช้เฉพาะตัวอักษรภาษาอังกฤษ ตัวเลข และ _)',
        });
        continue;
      }

      let resData = batchTableCache.get(tableName);
      if (!resData) {
        if (madeNetworkCall) {
          await new Promise((resolve) => setTimeout(resolve, 650));
        }
        resData = await fetchHdcReport({
          tableName,
          year: String(year),
          province: provinceCode,
        });
        batchTableCache.set(tableName, resData);
        madeNetworkCall = true;
      }

      const donphutRecords = resData.ok
        ? filterDonPhutRecords(resData.rows, districtCode, safeHospcodes)
        : [];

      results.push({
        kpiId,
        tableName,
        ok: resData.ok,
        status: resData.status,
        totalProvinceRecords: resData.rows.length,
        donphutRecords,
        error: resData.error,
      });
    }

    res.json({
      ok: true,
      fetchedAt: new Date().toISOString(),
      year: String(year),
      province: provinceCode,
      district: districtCode,
      results,
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Don Phut Dental Dashboard server running on http://0.0.0.0:${port}`);
  });
}

startServer();
