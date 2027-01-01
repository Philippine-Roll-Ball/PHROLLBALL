import type { SpreadsheetTable } from "@/lib/spreadsheet";

export const CERTIFICATE_MAX_RECIPIENTS = 500;

export type CertificateRecipientEntry = {
  rowNumber: number;
  recipient: string;
  recordId?: string;
};

export type CertificateRecipientParseResult = {
  ok: boolean;
  entries: CertificateRecipientEntry[];
  errors: string[];
};

const RECIPIENT_HEADER_CANDIDATES = [
  "recipient",
  "recipientawardee",
  "awardee",
  "recipientname",
  "awardeename",
  "fullname",
  "name",
  "participantname",
  "participant",
  "studentname",
];

const RECORD_ID_HEADER_CANDIDATES = [
  "recordid",
  "qrid",
  "certificateid",
  "certificateno",
  "certificatenumber",
  "trackingnumber",
  "referenceno",
  "reference",
  "id",
  "data",
];

function normalizeHeader(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");
}

function findHeaderIndex(headers: string[], candidates: string[]): number {
  const normalizedHeaders = headers.map(normalizeHeader);
  for (const candidate of candidates) {
    const index = normalizedHeaders.indexOf(candidate);
    if (index >= 0) return index;
  }
  return -1;
}

function findRecipientColumn(headers: string[]): number {
  const exactMatch = findHeaderIndex(headers, RECIPIENT_HEADER_CANDIDATES);
  if (exactMatch >= 0) return exactMatch;

  const normalizedHeaders = headers.map(normalizeHeader);
  return normalizedHeaders.findIndex(
    (header) => header.includes("recipient") || header.includes("awardee")
  );
}

function findRecordIdColumn(headers: string[]): number {
  const exactMatch = findHeaderIndex(headers, RECORD_ID_HEADER_CANDIDATES);
  if (exactMatch >= 0) return exactMatch;

  const normalizedHeaders = headers.map(normalizeHeader);
  return normalizedHeaders.findIndex(
    (header) =>
      header.includes("recordid") ||
      header.includes("certificateid") ||
      header.includes("qrid")
  );
}

function hasControlCharacters(value: string): boolean {
  for (let index = 0; index < value.length; index++) {
    const code = value.charCodeAt(index);
    if (code < 32 || code === 127) return true;
  }
  return false;
}

function compactErrors(errors: string[]): string[] {
  const maxVisibleErrors = 10;
  if (errors.length <= maxVisibleErrors) return errors;
  return [
    ...errors.slice(0, maxVisibleErrors),
    `...and ${errors.length - maxVisibleErrors} more issue${errors.length - maxVisibleErrors === 1 ? "" : "s"}.`,
  ];
}

export function extractCertificateRecipients(
  table: SpreadsheetTable
): CertificateRecipientParseResult {
  const recipientColumn = findRecipientColumn(table.headers);
  if (recipientColumn < 0) {
    const headers = table.headers.filter((header) => header.length > 0).join(", ");
    return {
      ok: false,
      entries: [],
      errors: [
        `Could not find a recipient column. Add a header named "Recipient / Awardee" (found: ${headers || "none"}).`,
      ],
    };
  }

  const recordIdColumn = findRecordIdColumn(table.headers);
  const errors: string[] = [];
  const entries: CertificateRecipientEntry[] = [];
  const seenRecordIds = new Map<string, number>();

  for (const row of table.rows) {
    const recipient = (row.cells[recipientColumn] ?? "").trim();
    const rawRecordId =
      recordIdColumn >= 0 ? (row.cells[recordIdColumn] ?? "").trim() : "";

    if (!recipient && !rawRecordId) continue;

    if (!recipient) {
      errors.push(`Row ${row.rowNumber}: recipient/awardee is empty.`);
      continue;
    }
    if (hasControlCharacters(recipient)) {
      errors.push(`Row ${row.rowNumber}: recipient/awardee contains invalid control characters.`);
      continue;
    }
    if (recipient.length > 200) {
      errors.push(`Row ${row.rowNumber}: recipient/awardee must be 200 characters or fewer.`);
      continue;
    }

    let recordId: string | undefined;
    if (rawRecordId) {
      if (hasControlCharacters(rawRecordId)) {
        errors.push(`Row ${row.rowNumber}: record ID contains invalid control characters.`);
        continue;
      }
      if (rawRecordId.length > 200) {
        errors.push(`Row ${row.rowNumber}: record ID must be 200 characters or fewer.`);
        continue;
      }

      const key = rawRecordId.toLowerCase();
      const existingRow = seenRecordIds.get(key);
      if (existingRow !== undefined) {
        errors.push(
          `Row ${row.rowNumber}: duplicate record ID "${rawRecordId}" (already used on row ${existingRow}).`
        );
        continue;
      }
      seenRecordIds.set(key, row.rowNumber);
      recordId = rawRecordId;
    }

    entries.push({
      rowNumber: row.rowNumber,
      recipient,
      recordId,
    });
  }

  if (entries.length > CERTIFICATE_MAX_RECIPIENTS) {
    errors.push(
      `The spreadsheet contains ${entries.length} recipients. The maximum is ${CERTIFICATE_MAX_RECIPIENTS} per batch.`
    );
  }
  if (entries.length === 0 && errors.length === 0) {
    errors.push("No recipient rows were found in the spreadsheet.");
  }

  if (errors.length > 0) {
    return { ok: false, entries: [], errors: compactErrors(errors) };
  }

  return { ok: true, entries, errors: [] };
}

export function buildCertificateRecipientTemplate(): Blob {
  const csv = "\uFEFFRecipient / Awardee,Record ID\r\n";
  return new Blob([csv], { type: "text/csv;charset=utf-8" });
}
