import { PassThrough } from 'node:stream';
import csvParser from 'csv-parser';

export function parseCsvBuffer(buffer, options = {}) {
  return new Promise((resolve, reject) => {
    const rows = [];
    const stream = new PassThrough();
    stream.end(buffer);
    stream
      .pipe(
        csvParser({
          mapHeaders: ({ header }) => header.replace(/^﻿/, '').trim().toLowerCase(),
          mapValues: ({ value }) => (typeof value === 'string' ? value.trim() : value),
          ...options,
        })
      )
      .on('data', (row) => rows.push(row))
      .on('end', () => resolve(rows))
      .on('error', reject);
  });
}

export function csvEscape(v) {
  if (v == null) return '';
  const s = String(v);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function toCsv(rows, columns) {
  const header = columns.join(',');
  const body = rows.map((r) => columns.map((c) => csvEscape(r[c])).join(',')).join('\n');
  return header + '\n' + body + (body ? '\n' : '');
}
