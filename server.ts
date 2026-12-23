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
  suggestedColumns: {
    hospcode: string;
    numerator: string;
    denominator: string;
  };
  source: 'live_moph' | 'curated_moph';
}

const CURATED_DENTAL_CATALOG: CatalogTableEntry[] = [
  {
    tableName: 's_dental_caries_free_05',
    title: 'ร้อยละเด็กอายุ 0–5 ปี ปราศจากฟันผุ (Caries Free)',
    category: 'เด็กปฐมวัย 0–5 ปี',
    suggestedColumns: { hospcode: 'hospcode', numerator: 'result', denominator: 'target' },
    source: 'curated_moph',
  },
  {
    tableName: 's_dental_exam_05',
    title: 'ร้อยละเด็กอายุ 0–5 ปี ได้รับการตรวจสุขภาพช่องปาก',
    category: 'เด็กปฐมวัย 0–5 ปี',
    suggestedColumns: { hospcode: 'hospcode', numerator: 'result', denominator: 'target' },
    source: 'curated_moph',
  },
  {
    tableName: 's_dental_fluoride_05',
    title: 'ร้อยละเด็กอายุ 0–5 ปี ได้รับบริการทาฟลูออไรด์วาร์นิช',
    category: 'เด็กปฐมวัย 0–5 ปี',
    suggestedColumns: { hospcode: 'hospcode', numerator: 'result', denominator: 'target' },
    source: 'curated_moph',
  },
  {
    tableName: 's_dental_caries_free_12',
    title: 'ร้อยละเด็กอายุ 12 ปี ปราศจากฟันผุ (Caries Free)',
    category: 'เด็กวัยเรียน 6–12 ปี',
    suggestedColumns: { hospcode: 'hospcode', numerator: 'result', denominator: 'target' },
    source: 'curated_moph',
  },
  {
    tableName: 's_dental_exam_12',
    title: 'ร้อยละเด็กอายุ 12 ปี ได้รับการตรวจสุขภาพช่องปาก',
    category: 'เด็กวัยเรียน 6–12 ปี',
    suggestedColumns: { hospcode: 'hospcode', numerator: 'result', denominator: 'target' },
    source: 'curated_moph',
  },
  {
    tableName: 's_dental_sealant',
    title: 'ร้อยละเด็กอายุ 6–12 ปี ได้รับบริการเคลือบหลุมร่องฟันกรามถาวรซี่ที่ 1',
    category: 'เด็กวัยเรียน 6–12 ปี',
    suggestedColumns: { hospcode: 'hospcode', numerator: 'result', denominator: 'target' },
    source: 'curated_moph',
  },
  {
    tableName: 's_dental_service_6_12',
    title: 'ความครอบคลุมบริการทันตกรรมเด็กวัยเรียน 6–12 ปี',
    category: 'เด็กวัยเรียน 6–12 ปี',
    suggestedColumns: { hospcode: 'hospcode', numerator: 'result', denominator: 'target' },
    source: 'curated_moph',
  },
  {
    tableName: 's_dental_denture',
    title: 'บริการใส่ฟันเทียมถอดได้ในผู้สูงอายุ',
    category: 'ผู้สูงอายุ',
    suggestedColumns: { hospcode: 'hospcode', numerator: 'result', denominator: 'target' },
    source: 'curated_moph',
  },
  {
    tableName: 's_dental_access',
    title: 'อัตราการเข้าถึงบริการทันตกรรมประชาชนทุกสิทธิการรักษา',
    category: 'การเข้าถึงบริการ',
    suggestedColumns: { hospcode: 'hospcode', numerator: 'visit', denominator: 'target' },
    source: 'curated_moph',
  },
  {
    tableName: 's_dental_anc',
    title: 'ร้อยละหญิงตั้งครรภ์ได้รับบริการตรวจและขูดหินน้ำลาย',
    category: 'หญิงตั้งครรภ์ / PPFS',
    suggestedColumns: { hospcode: 'hospcode', numerator: 'result', denominator: 'target' },
    source: 'curated_moph',
  },
  {
    tableName: 's_oral_cancer_screen',
    title: 'ร้อยละผู้สูงอายุได้รับการตรวจคัดกรองรอยโรคก่อนมะเร็งช่องปาก',
    category: 'ผู้สูงอายุ / PPFS',
    suggestedColumns: { hospcode: 'hospcode', numerator: 'result', denominator: 'target' },
    source: 'curated_moph',
  },
];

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
    const matchesArea = area.startsWith(districtPrefix);
    const matchesHosp = hosp.length > 0 && codeSet.has(hosp);
    return matchesArea || matchesHosp;
  });
}

async function fetchHdcReport(params: {
  tableName: string;
  year: string;
  province: string;
  limit?: number;
  offset?: number;
}): Promise<{ ok: boolean; status: number; rows: HdcRawRow[]; error?: string }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);

  try {
    const response = await fetch(MOPH_OPENDATA_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        tableName: params.tableName.trim(),
        year: params.year.trim(),
        province: params.province.trim(),
        type: 'json',
        limit: params.limit ?? 1500,
        offset: params.offset ?? 0,
      }),
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        rows: [],
        error: `MOPH HDC API returned HTTP ${response.status}`,
      };
    }

    const payload = await response.json();
    const rows: HdcRawRow[] = Array.isArray(payload)
      ? payload
      : Array.isArray((payload as { data?: unknown })?.data)
        ? ((payload as { data: HdcRawRow[] }).data)
        : [];

    return { ok: true, status: response.status, rows };
  } catch (err) {
    clearTimeout(timeout);
    const message = err instanceof Error ? err.message : 'Network error connecting to MOPH Open Data';
    return { ok: false, status: 502, rows: [], error: message };
  }
}

async function fetchLiveMophCatalog(): Promise<{ liveEntries: CatalogTableEntry[]; liveOk: boolean }> {
  for (const url of MOPH_CATALOG_URLS) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      const resp = await fetch(url, { headers: { Accept: 'application/json' }, signal: controller.signal });
      clearTimeout(timeout);
      if (!resp.ok) continue;
      const json = await resp.json();
      const arr = Array.isArray(json)
        ? json
        : Array.isArray((json as { data?: unknown })?.data)
          ? ((json as { data: Array<Record<string, unknown>> }).data)
          : [];
      const dentalRows = arr
        .filter((item) => {
          const text = JSON.stringify(item).toLowerCase();
          return (
            text.includes('dental') ||
            text.includes('oral') ||
            text.includes('caries') ||
            text.includes('ทันต') ||
            text.includes('ฟัน') ||
            text.includes('ช่องปาก')
          );
        })
        .slice(0, 40)
        .map((item) => ({
          tableName: String(item.tableName ?? item.table_name ?? item.report_id ?? item.id ?? ''),
          title: String(item.title ?? item.report_name ?? item.name ?? item.tableName ?? ''),
          category: String(item.category ?? item.group_name ?? 'MOPH Open Data Live'),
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
      district = '1906',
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
    const districtCode = /^\d{4}$/.test(String(district)) ? String(district) : '1906';
    const safeHospcodes = Array.isArray(hospcodes) ? hospcodes.map(String) : [];

    const settled = await Promise.allSettled(
      mappings.map(async (item: { kpiId?: string; tableName?: string }) => {
        const kpiId = String(item?.kpiId ?? '');
        const tableName = String(item?.tableName ?? '');

        if (!isValidTableName(tableName)) {
          return {
            kpiId,
            tableName,
            ok: false,
            status: 400,
            totalProvinceRecords: 0,
            donphutRecords: [],
            error: 'ชื่อตารางไม่ถูกต้อง',
          };
        }

        const resData = await fetchHdcReport({
          tableName,
          year: String(year),
          province: provinceCode,
        });

        const donphutRecords = resData.ok
          ? filterDonPhutRecords(resData.rows, districtCode, safeHospcodes)
          : [];

        return {
          kpiId,
          tableName,
          ok: resData.ok,
          status: resData.status,
          totalProvinceRecords: resData.rows.length,
          donphutRecords,
          error: resData.error,
        };
      }),
    );

    const results = settled.map((entry) =>
      entry.status === 'fulfilled'
        ? entry.value
        : {
            kpiId: '',
            tableName: '',
            ok: false,
            status: 500,
            totalProvinceRecords: 0,
            donphutRecords: [],
            error: 'Unexpected proxy failure',
          },
    );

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
