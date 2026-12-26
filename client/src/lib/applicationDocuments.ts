export const MAX_APPLICATION_FILE_BYTES = 10 * 1024 * 1024;

export const ALLOWED_APPLICATION_EXTENSIONS = [".pdf", ".jpg", ".jpeg", ".png"];

export const APPLICATION_FILE_ACCEPT =
  ".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/jpg,image/png";

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/jpg",
  "image/png",
]);

/**
 * Client-side convenience validation matching the backend document rules:
 * PDF/JPEG/PNG only, non-empty, and at most 10 MB. The server remains the
 * source of truth and also verifies file magic bytes.
 */
export function validateApplicationFile(file: File): string | null {
  if (!file) return "Please choose a file.";
  if (file.size <= 0) return `${file.name} is empty.`;
  if (file.size > MAX_APPLICATION_FILE_BYTES) {
    return `${file.name} is larger than 10 MB.`;
  }

  const mimeType = (file.type || "").toLowerCase();
  const fileName = file.name.toLowerCase();
  const lastDot = fileName.lastIndexOf(".");
  const extension = lastDot >= 0 ? fileName.slice(lastDot) : "";

  if (!ALLOWED_MIME_TYPES.has(mimeType) || !ALLOWED_APPLICATION_EXTENSIONS.includes(extension)) {
    return `${file.name} must be a PDF, JPEG, or PNG file.`;
  }

  return null;
}
