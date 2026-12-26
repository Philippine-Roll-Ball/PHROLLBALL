export type QrFieldType = "text" | "date" | "select";

export type QrContentFieldDefinition = {
  key: string;
  label: string;
  type: QrFieldType;
  required: boolean;
  maxLength: number;
  options?: string[];
};

export type QrEntityTypeDefinition = {
  id: string;
  label: string;
  placeholder: string;
  bulkPattern: string;
  fields: QrContentFieldDefinition[];
};

export type QrContentValues = Record<string, string>;
export type QrFieldErrors = Record<string, string>;

// Keep this schema aligned with server/Services/QrContentSchema.cs.
export const QR_ENTITY_TYPES: QrEntityTypeDefinition[] = [
  {
    id: "member",
    label: "Member",
    placeholder: "e.g., MEM-2026-0001",
    bulkPattern: "MEM-2026-{n}",
    fields: [
      { key: "fullName", label: "Full Name", type: "text", required: true, maxLength: 200 },
      {
        key: "membershipStatus",
        label: "Membership Status",
        type: "select",
        required: true,
        maxLength: 20,
        options: ["Active", "Inactive", "Expired"],
      },
      {
        key: "organization",
        label: "Organization / Team",
        type: "text",
        required: false,
        maxLength: 200,
      },
      { key: "validUntil", label: "Valid Until", type: "date", required: false, maxLength: 10 },
    ],
  },
  {
    id: "player",
    label: "Player",
    placeholder: "e.g., PLY-2026-0089",
    bulkPattern: "PLY-2026-{n}",
    fields: [
      { key: "fullName", label: "Full Name", type: "text", required: true, maxLength: 200 },
      {
        key: "membershipStatus",
        label: "Membership Status",
        type: "select",
        required: true,
        maxLength: 20,
        options: ["Active", "Inactive", "Expired"],
      },
      {
        key: "organization",
        label: "Organization / Team",
        type: "text",
        required: false,
        maxLength: 200,
      },
      { key: "validUntil", label: "Valid Until", type: "date", required: false, maxLength: 10 },
    ],
  },
  {
    id: "coach",
    label: "Coach",
    placeholder: "e.g., CCH-2026-0012",
    bulkPattern: "CCH-2026-{n}",
    fields: [
      { key: "fullName", label: "Full Name", type: "text", required: true, maxLength: 200 },
      {
        key: "organization",
        label: "Organization / Team",
        type: "text",
        required: false,
        maxLength: 200,
      },
      { key: "role", label: "Role / Title", type: "text", required: false, maxLength: 200 },
    ],
  },
  {
    id: "team",
    label: "Team",
    placeholder: "e.g., TM-MANILA-0001",
    bulkPattern: "TM-{n}",
    fields: [
      { key: "teamName", label: "Team Name", type: "text", required: true, maxLength: 200 },
      { key: "organization", label: "Organization", type: "text", required: true, maxLength: 200 },
      { key: "coach", label: "Coach", type: "text", required: false, maxLength: 200 },
      {
        key: "division",
        label: "Division / Season",
        type: "text",
        required: false,
        maxLength: 200,
      },
    ],
  },
  {
    id: "event",
    label: "Event",
    placeholder: "e.g., EVT-NAT-2026",
    bulkPattern: "EVT-2026-{n}",
    fields: [
      { key: "eventName", label: "Event Name", type: "text", required: true, maxLength: 200 },
      { key: "date", label: "Date", type: "date", required: true, maxLength: 10 },
      { key: "endDate", label: "End Date", type: "date", required: false, maxLength: 10 },
      { key: "location", label: "Location", type: "text", required: true, maxLength: 200 },
    ],
  },
  {
    id: "document",
    label: "Document",
    placeholder: "e.g., DOC-CERT-0001",
    bulkPattern: "DOC-{n}",
    fields: [
      { key: "recipient", label: "Recipient", type: "text", required: true, maxLength: 200 },
      { key: "date", label: "Date", type: "date", required: true, maxLength: 10 },
      { key: "subject", label: "Subject", type: "text", required: true, maxLength: 300 },
    ],
  },
  {
    id: "certificate",
    label: "Certificate",
    placeholder: "e.g., CERT-LRBFC-2026-001",
    bulkPattern: "CERT-LRBFC-2026-{n}",
    fields: [
      { key: "recipient", label: "Recipient / Awardee", type: "text", required: true, maxLength: 200 },
      { key: "dateIssued", label: "Date Issued", type: "date", required: true, maxLength: 10 },
      { key: "subject", label: "Subject / Title", type: "text", required: true, maxLength: 300 },
    ],
  },
];

export function getQrEntityType(id: string | null | undefined): QrEntityTypeDefinition | null {
  if (!id) return null;
  const normalized = id.trim().toLowerCase();
  return QR_ENTITY_TYPES.find((entity) => entity.id === normalized) ?? null;
}

export function isValidDateOnly(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function hasControlCharacters(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code < 32 || code === 127) return true;
  }
  return false;
}

export function validateQrContent(
  entityType: string,
  values: QrContentValues
): { valid: boolean; errors: QrFieldErrors; normalized: QrContentValues } {
  const definition = getQrEntityType(entityType);
  if (!definition) {
    return { valid: false, errors: { content: "Unknown entity type." }, normalized: {} };
  }

  const errors: QrFieldErrors = {};
  const normalized: QrContentValues = {};

  for (const field of definition.fields) {
    const raw = (values[field.key] ?? "").trim();
    if (!raw) {
      if (field.required) {
        errors[field.key] = `${field.label} is required.`;
      }
      continue;
    }

    if (hasControlCharacters(raw)) {
      errors[field.key] = `${field.label} contains invalid control characters.`;
      continue;
    }

    if (raw.length > field.maxLength) {
      errors[field.key] = `${field.label} must be ${field.maxLength} characters or fewer.`;
      continue;
    }

    if (field.type === "date") {
      if (!isValidDateOnly(raw)) {
        errors[field.key] = `${field.label} must be a valid date in YYYY-MM-DD format.`;
        continue;
      }
      normalized[field.key] = raw;
    } else if (field.type === "select") {
      const match = field.options?.find((option) => option.toLowerCase() === raw.toLowerCase());
      if (!match) {
        errors[field.key] = `${field.label} must be one of: ${(field.options ?? []).join(", ")}.`;
        continue;
      }
      normalized[field.key] = match;
    } else {
      normalized[field.key] = raw;
    }
  }

  return { valid: Object.keys(errors).length === 0, errors, normalized };
}
