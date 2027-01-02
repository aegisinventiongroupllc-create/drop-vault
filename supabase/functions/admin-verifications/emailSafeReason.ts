/**
 * Review notes are written by an administrator and reach the creator by email from the DTT domain.
 * Only a short plain sentence goes out: web addresses, email addresses, markup and control characters are removed,
 * so a review email can never carry a link or contact detail other than DTT's own dashboard button.
 */
export function emailSafeReason(notes: string | null | undefined): string {
  const cleaned = (notes ?? "")
    .replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202f]/g, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/\b[a-z][a-z0-9+.-]*:\/\/\S+/gi, " ")
    .replace(/\S+@\S+/g, " ")
    .replace(/\b(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}(?:\/\S*)?/gi, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 300);
  return cleaned || "Please review the photo and detail requirements, then submit again.";
}
