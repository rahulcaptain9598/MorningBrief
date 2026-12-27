import fs from 'fs';
import path from 'path';
import { parse } from 'csv-parse/sync';
import { Pool } from 'pg';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const REQUIRED_HEADERS = [
  'date',
  'symbol',
  'name',
  'sector',
  'open',
  'high',
  'low',
  'close',
  'volume',
] as const;

export interface ValidatedCsvRow {
  tradingDate: string;
  symbol: string;
  name: string;
  sector: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface CsvImportSummary {
  fileName: string;
  totalRows: number;
  insertedRows: number;
  skippedRows: number;
  failedRows: number;
  errors: Array<{ row: number; reason: string }>;
}

export function validateHeaders(headers: string[]): { ok: boolean; error?: string } {
  if (!headers || headers.length === 0) {
    return { ok: false, error: 'CSV file has no headers.' };
  }
  const normalized = new Set(headers.map((h) => h.trim().toLowerCase()));
  const missing = REQUIRED_HEADERS.filter((req) => !normalized.has(req));
  if (missing.length > 0) {
    return {
      ok: false,
      error: `Missing required CSV columns: ${missing.join(', ')}`,
    };
  }
  return { ok: true };
}

function normalizeDate(dateStr: string): string | null {
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const parsed = new Date(`${dateStr}T00:00:00Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(dateStr)
      ? dateStr
      : null;
  }
  const mdy = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(dateStr);
  if (mdy) {
    const m = mdy[1].padStart(2, '0');
    const d = mdy[2].padStart(2, '0');
    const y = mdy[3];
    const iso = `${y}-${m}-${d}`;
    const parsed = new Date(`${iso}T00:00:00Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(iso)
      ? iso
      : null;
  }
  return null;
}

export function validateCsvRow(
  rawRow: Record<string, string>,
  rowNumber: number
): { data?: ValidatedCsvRow; error?: string } {
  const norm: Record<string, string> = {};
  for (const [k, v] of Object.entries(rawRow)) {
    norm[k.trim().toLowerCase()] = typeof v === 'string' ? v.trim() : '';
  }

  const dateStr = norm.date || '';
  const symbol = (norm.symbol || '').toUpperCase();
  const name = norm.name || '';
  const sector = norm.sector || '';

  if (!dateStr) return { error: `Row ${rowNumber}: Missing required field 'date'.` };
  const normalizedDate = normalizeDate(dateStr);
  if (!normalizedDate) {
    return {
      error: `Row ${rowNumber}: Invalid date format '${dateStr}' (expected YYYY-MM-DD or M/D/YYYY).`,
    };
  }

  if (!symbol) return { error: `Row ${rowNumber}: Missing required field 'symbol'.` };
  if (!name) return { error: `Row ${rowNumber}: Missing required field 'name'.` };
  if (!sector) return { error: `Row ${rowNumber}: Missing required field 'sector'.` };

  const open = Number(norm.open);
  const high = Number(norm.high);
  const low = Number(norm.low);
  const close = Number(norm.close);

  if (
    norm.open === '' ||
    norm.high === '' ||
    norm.low === '' ||
    norm.close === '' ||
    Number.isNaN(open) ||
    Number.isNaN(high) ||
    Number.isNaN(low) ||
    Number.isNaN(close) ||
    !Number.isFinite(open) ||
    !Number.isFinite(high) ||
    !Number.isFinite(low) ||
    !Number.isFinite(close)
  ) {
    return { error: `Row ${rowNumber}: Non-numeric OHLC price value.` };
  }

  if (open <= 0 || high <= 0 || low <= 0 || close <= 0) {
    return { error: `Row ${rowNumber}: Price values must be greater than zero.` };
  }

  if (high < low) {
    return {
      error: `Row ${rowNumber}: Invalid OHLC relationship (high ${high} < low ${low}).`,
    };
  }

  if (open < low || open > high || close < low || close > high) {
    return {
      error: `Row ${rowNumber}: Open/Close price must be within [low, high].`,
    };
  }

  const volume = Number(norm.volume);
  if (norm.volume === '' || Number.isNaN(volume) || !Number.isInteger(volume)) {
    return { error: `Row ${rowNumber}: Volume '${norm.volume}' must be a valid integer.` };
  }
  if (volume < 0) {
    return { error: `Row ${rowNumber}: Negative volume (${volume}) is not allowed.` };
  }

  return {
    data: {
      tradingDate: normalizedDate,
      symbol,
      name,
      sector,
      open,
      high,
      low,
      close,
      volume,
    },
  };
}

export function parseAndValidateCsvContent(
  content: string,
  fileName: string
): { validRows: ValidatedCsvRow[]; summary: CsvImportSummary } {
  const records = parse(content, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  }) as Record<string, string>[];

  const firstRowKeys = records.length > 0 ? Object.keys(records[0]) : [];
  if (firstRowKeys.length > 0) {
    const headerCheck = validateHeaders(firstRowKeys);
    if (!headerCheck.ok) {
      throw new Error(headerCheck.error);
    }
  } else {
    const firstLine = content.split(/\r?\n/)[0] || '';
    const headerCheck = validateHeaders(firstLine ? firstLine.split(',') : []);
    if (!headerCheck.ok) {
      throw new Error(headerCheck.error);
    }
  }

  const summary: CsvImportSummary = {
    fileName,
    totalRows: records.length,
    insertedRows: 0,
    skippedRows: 0,
    failedRows: 0,
    errors: [],
  };

  const validRows: ValidatedCsvRow[] = [];

  records.forEach((rawRow, idx) => {
    const rowNumber = idx + 2; // 1-indexed + header
    const { data, error } = validateCsvRow(rawRow, rowNumber);
    if (error) {
      summary.failedRows += 1;
      summary.errors.push({ row: rowNumber, reason: error });
    } else if (data) {
      validRows.push(data);
    }
  });

  return { validRows, summary };
}

export async function importCsvContent(
  content: string,
  fileName: string,
  databaseUrl: string
): Promise<CsvImportSummary> {
  const { validRows, summary } = parseAndValidateCsvContent(content, fileName);

  const pool = new Pool({ connectionString: databaseUrl });

  try {
    await pool.query('BEGIN');

    const instrumentIds = new Map<string, number>();

    for (const row of validRows) {
      if (!instrumentIds.has(row.symbol)) {
        const res = await pool.query<{ id: number }>(
          `INSERT INTO instruments (symbol, name, sector)
           VALUES ($1, $2, $3)
           ON CONFLICT (symbol) DO UPDATE
           SET name = EXCLUDED.name, sector = EXCLUDED.sector
           RETURNING id`,
          [row.symbol, row.name, row.sector]
        );
        instrumentIds.set(row.symbol, res.rows[0].id);
      }
    }

    for (const row of validRows) {
      const instrumentId = instrumentIds.get(row.symbol)!;
      const res = await pool.query<{ id: number }>(
        `INSERT INTO daily_prices (
           instrument_id, symbol, trading_date,
           open_price, high_price, low_price, close_price, volume
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (trading_date, symbol) DO NOTHING
         RETURNING id`,
        [
          instrumentId,
          row.symbol,
          row.tradingDate,
          row.open,
          row.high,
          row.low,
          row.close,
          row.volume,
        ]
      );

      if (res.rows.length > 0) {
        summary.insertedRows += 1;
      } else {
        summary.skippedRows += 1;
      }
    }

    await pool.query(
      `INSERT INTO import_logs (
         file_name, total_rows, inserted_rows, skipped_rows, failed_rows, error_details
       )
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        summary.fileName,
        summary.totalRows,
        summary.insertedRows,
        summary.skippedRows,
        summary.failedRows,
        JSON.stringify(summary.errors),
      ]
    );

    await pool.query('COMMIT');
  } catch (err) {
    await pool.query('ROLLBACK');
    throw err;
  } finally {
    await pool.end();
  }

  return summary;
}

export async function importCsvFile(
  csvPath: string,
  databaseUrl: string
): Promise<CsvImportSummary> {
  if (!fs.existsSync(csvPath)) {
    throw new Error(`CSV file not found: ${csvPath}`);
  }
  const content = fs.readFileSync(csvPath, 'utf-8');
  return importCsvContent(content, path.basename(csvPath), databaseUrl);
}

if (require.main === module) {
  const defaultCsv = path.resolve(__dirname, '../../../database/seeds/official_stocks.csv');
  const csvPath = process.argv[2] ? path.resolve(process.argv[2]) : defaultCsv;
  const databaseUrl =
    process.env.DATABASE_URL ||
    'postgresql://mini_brief_user:mini_brief_password@localhost:5432/mini_brief';

  importCsvFile(csvPath, databaseUrl)
    .then((summary) => {
      console.log(
        `[importer] Complete | File: ${summary.fileName} | Total: ${summary.totalRows} | Inserted: ${summary.insertedRows} | Skipped: ${summary.skippedRows} | Failed: ${summary.failedRows}`
      );
      if (summary.errors.length > 0) {
        console.warn('[importer] Row errors:', summary.errors);
      }
      process.exit(0);
    })
    .catch((err) => {
      console.error('[importer] Fatal error:', err);
      process.exit(1);
    });
}
