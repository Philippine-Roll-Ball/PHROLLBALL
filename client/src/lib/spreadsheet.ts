import JSZip from "jszip";

export type SpreadsheetRow = {
  rowNumber: number;
  cells: string[];
};

export type SpreadsheetTable = {
  headers: string[];
  rows: SpreadsheetRow[];
};

const MAX_SPREADSHEET_BYTES = 5 * 1024 * 1024;

function parseXmlDocument(xml: string, label: string): Document {
  const parser = new DOMParser();
  const document = parser.parseFromString(xml, "application/xml");
  if (document.getElementsByTagName("parsererror").length > 0) {
    throw new Error(`Unable to read the spreadsheet ${label}. The file may be corrupted.`);
  }
  return document;
}

function getAttributeByLocalName(element: Element, localName: string): string | null {
  for (const attribute of Array.from(element.attributes)) {
    if (attribute.localName === localName) return attribute.value;
  }
  return null;
}

function columnIndexFromReference(reference: string): number | null {
  const match = /^([A-Z]+)/i.exec(reference.trim());
  if (!match) return null;
  let index = 0;
  for (const char of match[1].toUpperCase()) {
    index = index * 26 + (char.charCodeAt(0) - 64);
  }
  return index - 1;
}

function resolveZipPath(baseDirectory: string, target: string): string {
  const raw = target.startsWith("/")
    ? target.slice(1).split("/")
    : [...baseDirectory.split("/"), ...target.split("/")];
  const resolved: string[] = [];
  for (const segment of raw) {
    if (!segment || segment === ".") continue;
    if (segment === "..") {
      resolved.pop();
    } else {
      resolved.push(segment);
    }
  }
  return resolved.join("/");
}

async function findFirstWorksheetPath(zip: JSZip): Promise<string | null> {
  const workbookEntry = zip.file("xl/workbook.xml");
  if (workbookEntry) {
    try {
      const workbookDocument = parseXmlDocument(await workbookEntry.async("string"), "workbook");
      const firstSheet = workbookDocument.getElementsByTagNameNS("*", "sheet")[0];
      const relationshipId = firstSheet
        ? getAttributeByLocalName(firstSheet, "id")
        : null;

      if (relationshipId) {
        const relsEntry = zip.file("xl/_rels/workbook.xml.rels");
        if (relsEntry) {
          const relsDocument = parseXmlDocument(
            await relsEntry.async("string"),
            "workbook relationships"
          );
          const relationships = Array.from(
            relsDocument.getElementsByTagNameNS("*", "Relationship")
          );
          const relationship = relationships.find(
            (element) => element.getAttribute("Id") === relationshipId
          );
          const target = relationship?.getAttribute("Target");
          if (target) {
            const candidate = resolveZipPath("xl", target);
            if (zip.file(candidate)) return candidate;
          }
        }
      }
    } catch {
      // Fall back to the first worksheet entry below.
    }
  }

  const worksheetPaths = Object.keys(zip.files)
    .filter((name) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(name))
    .sort((a, b) => {
      const aNumber = Number(/sheet(\d+)\.xml$/i.exec(a)?.[1] ?? 0);
      const bNumber = Number(/sheet(\d+)\.xml$/i.exec(b)?.[1] ?? 0);
      return aNumber - bNumber;
    });
  return worksheetPaths[0] ?? null;
}

async function readSharedStrings(zip: JSZip): Promise<string[]> {
  const entry = zip.file("xl/sharedStrings.xml");
  if (!entry) return [];

  const document = parseXmlDocument(await entry.async("string"), "shared strings");
  return Array.from(document.getElementsByTagNameNS("*", "si")).map((item) =>
    Array.from(item.getElementsByTagNameNS("*", "t"))
      .map((textElement) => textElement.textContent ?? "")
      .join("")
  );
}

function buildTable(rows: SpreadsheetRow[]): SpreadsheetTable {
  const nonEmptyRows = rows.filter((row) =>
    row.cells.some((cell) => (cell ?? "").trim().length > 0)
  );
  if (nonEmptyRows.length === 0) {
    throw new Error("The spreadsheet is empty.");
  }

  const maxColumns = nonEmptyRows.reduce(
    (max, row) => Math.max(max, row.cells.length),
    0
  );
  const normalizedRows = nonEmptyRows.map((row) => ({
    rowNumber: row.rowNumber,
    cells: Array.from({ length: maxColumns }, (_, index) => (row.cells[index] ?? "").trim()),
  }));

  const [headerRow, ...dataRows] = normalizedRows;
  if (dataRows.length === 0) {
    throw new Error("The spreadsheet does not contain any recipient rows below the header row.");
  }

  return {
    headers: headerRow.cells,
    rows: dataRows,
  };
}

function countDelimiterOutsideQuotes(line: string, delimiter: string): number {
  let count = 0;
  let inQuotes = false;
  for (let index = 0; index < line.length; index++) {
    const char = line[index];
    if (char === '"') {
      if (inQuotes && line[index + 1] === '"') {
        index++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (!inQuotes && char === delimiter) {
      count++;
    }
  }
  return count;
}

function detectDelimiter(text: string): string {
  const firstLine =
    text
      .replace(/^\uFEFF/, "")
      .split(/\r?\n/)
      .find((line) => line.trim().length > 0) ?? "";
  const candidates = [",", ";", "\t"].map((delimiter) => ({
    delimiter,
    count: countDelimiterOutsideQuotes(firstLine, delimiter),
  }));
  candidates.sort((a, b) => b.count - a.count);
  return candidates[0].count > 0 ? candidates[0].delimiter : ",";
}

function parseDelimitedText(text: string): SpreadsheetRow[] {
  const input = text.replace(/^\uFEFF/, "");
  const delimiter = detectDelimiter(input);
  const rows: SpreadsheetRow[] = [];
  let cells: string[] = [];
  let field = "";
  let inQuotes = false;
  let rowNumber = 1;

  const pushRow = () => {
    cells.push(field);
    if (cells.some((cell) => cell.trim().length > 0)) {
      rows.push({ rowNumber, cells: cells.map((cell) => cell.trim()) });
    }
    cells = [];
    field = "";
    rowNumber++;
  };

  for (let index = 0; index < input.length; index++) {
    const char = input[index];
    if (inQuotes) {
      if (char === '"') {
        if (input[index + 1] === '"') {
          field += '"';
          index++;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"' && field.length === 0) {
      inQuotes = true;
    } else if (char === delimiter) {
      cells.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && input[index + 1] === "\n") {
        index++;
      }
      pushRow();
    } else {
      field += char;
    }
  }

  if (field.length > 0 || cells.length > 0) {
    pushRow();
  }

  return rows;
}

async function readXlsxRows(buffer: ArrayBuffer): Promise<SpreadsheetRow[]> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(buffer);
  } catch {
    throw new Error("Unable to open the .xlsx file. Make sure it is a valid Excel workbook.");
  }

  const worksheetPath = await findFirstWorksheetPath(zip);
  if (!worksheetPath) {
    throw new Error("The .xlsx file does not contain a readable worksheet.");
  }

  const worksheetEntry = zip.file(worksheetPath);
  if (!worksheetEntry) {
    throw new Error("The .xlsx file does not contain a readable worksheet.");
  }

  const sharedStrings = await readSharedStrings(zip);
  const worksheetDocument = parseXmlDocument(
    await worksheetEntry.async("string"),
    "worksheet"
  );
  const rowElements = Array.from(worksheetDocument.getElementsByTagNameNS("*", "row"));
  const rows: SpreadsheetRow[] = [];

  rowElements.forEach((rowElement, rowIndex) => {
    const rowNumber = Number(rowElement.getAttribute("r")) || rowIndex + 1;
    const cells: string[] = [];
    let nextColumnIndex = 0;

    const cellElements = Array.from(rowElement.children).filter(
      (element) => element.localName === "c"
    );
    for (const cellElement of cellElements) {
      const reference = cellElement.getAttribute("r") ?? "";
      const columnIndex = columnIndexFromReference(reference) ?? nextColumnIndex;
      nextColumnIndex = columnIndex + 1;

      const cellType = cellElement.getAttribute("t");
      let value = "";

      if (cellType === "inlineStr") {
        value = Array.from(cellElement.getElementsByTagNameNS("*", "t"))
          .map((textElement) => textElement.textContent ?? "")
          .join("");
      } else {
        const rawValue =
          cellElement.getElementsByTagNameNS("*", "v")[0]?.textContent ?? "";
        if (cellType === "s") {
          value = sharedStrings[Number(rawValue)] ?? "";
        } else if (cellType === "b") {
          value = rawValue === "1" ? "TRUE" : rawValue === "0" ? "FALSE" : rawValue;
        } else {
          value = rawValue;
        }
      }

      cells[columnIndex] = value.trim();
    }

    if (cells.some((cell) => (cell ?? "").trim().length > 0)) {
      rows.push({ rowNumber, cells });
    }
  });

  return rows;
}

export async function readSpreadsheetTable(file: File): Promise<SpreadsheetTable> {
  if (file.size === 0) {
    throw new Error("The selected file is empty.");
  }
  if (file.size > MAX_SPREADSHEET_BYTES) {
    throw new Error("The selected file is too large. Please upload a spreadsheet under 5 MB.");
  }

  const extension = file.name.toLowerCase().split(".").pop() ?? "";
  if (extension === "csv" || extension === "tsv") {
    const text = await file.text();
    return buildTable(parseDelimitedText(text));
  }

  if (extension === "xlsx") {
    return buildTable(await readXlsxRows(await file.arrayBuffer()));
  }

  throw new Error("Unsupported file type. Please upload an .xlsx or .csv spreadsheet.");
}
