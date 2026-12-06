import { AppError } from "@/lib/errors/app-error";
import { toAppError } from "@/lib/errors/classify";
import { createCaseImageUpload } from "./studio.functions";

export const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_BYTES = 10 * 1024 * 1024;

export interface UploadedImage {
  url: string;
  fileName: string;
}

/**
 * Upload one image for a case. The server checks the account and issues a
 * one-time upload URL; the browser then sends the file straight to the
 * `case-images` bucket, so big scans never pass through the app server
 * (which caps request bodies at 4.5 MB on Vercel).
 */
export async function uploadCaseImage(caseId: string, file: File): Promise<UploadedImage> {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
    throw new AppError("Use a JPEG, PNG, WebP or GIF image.", "validation");
  }
  if (file.size > MAX_BYTES) {
    throw new AppError("Images can be at most 10 MB.", "payload_too_large");
  }
  const target = await createCaseImageUpload({
    data: { caseId, fileName: file.name, contentType: file.type, size: file.size },
  });
  // Same request shape as supabase-js `uploadToSignedUrl`.
  const body = new FormData();
  body.append("cacheControl", "31536000");
  body.append("", file);
  let response: Response;
  try {
    response = await fetch(target.uploadUrl, {
      method: "PUT",
      body,
      headers: { "x-upsert": "false" },
    });
  } catch (error) {
    // Offline → "network"; anything else → the upload message below.
    throw toAppError(error, { code: "upload_failed" });
  }
  if (!response.ok) {
    throw new AppError(
      response.status === 413 ? "Images can be at most 10 MB." : undefined,
      response.status === 413 ? "payload_too_large" : "upload_failed",
      { status: response.status },
    );
  }
  return { url: target.publicUrl, fileName: target.fileName };
}
