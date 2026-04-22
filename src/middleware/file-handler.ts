import "dotenv/config";
import cloudinary from "cloudinary";
import { Response, NextFunction } from "express";
import multer from "multer";
import { Readable } from "stream";

import { Req } from "../types";
import { serviceReturnType } from "../types";

const { config, uploader } = cloudinary.v2;

let cloudinaryConfigured = false;

const ensureCloudinaryConfig = (): { ok: boolean; message?: string } => {
  if (cloudinaryConfigured) return { ok: true };

  const cloudinaryUrl = process.env.CLOUDINARY_URL || "";
  const cloudName =
    process.env.CLOUDINARY_CLOUD_NAME || process.env.CLOUD_NAME || "";
  const apiKey =
    process.env.CLOUDINARY_API_KEY || process.env.CLOUD_API_KEY || "";
  const apiSecret =
    process.env.CLOUDINARY_API_SECRET || process.env.CLOUD_API_SECRET || "";

  // Prefer native Cloudinary URL config when available (no manual parsing needed).
  if (cloudinaryUrl) {
    config({ cloudinary_url: cloudinaryUrl });
    cloudinaryConfigured = true;
    return { ok: true };
  }

  // Fallback to explicit key config.
  if (!cloudName || !apiKey || !apiSecret) {
    return {
      ok: false,
      message:
        "Cloudinary configuration missing. Set CLOUDINARY_URL or set CLOUD_NAME/CLOUDINARY_API_KEY/CLOUDINARY_API_SECRET.",
    };
  }

  config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
  });

  cloudinaryConfigured = true;
  return { ok: true };
};

// Use memory storage - keeps file in buffer, no disk I/O
export const parser = multer({ storage: multer.memoryStorage() });

// Upload buffer directly to Cloudinary using stream
export const fileUploader = async (
  file: Buffer | string,
  filename?: string,
): Promise<serviceReturnType> => {
  return new Promise((resolve) => {
    try {
      const cloudinaryCheck = ensureCloudinaryConfig();
      if (!cloudinaryCheck.ok) {
        return resolve({
          status: false,
          message: cloudinaryCheck.message || "Cloudinary config error",
          data: null,
        });
      }

      if (!file) {
        return resolve({
          status: false,
          message: "No file provided",
          data: null,
        });
      }

      // Support existing disk-path uploads used by other endpoints.
      if (typeof file === "string") {
        uploader.upload(file, { resource_type: "auto" }, (error, result) => {
          if (error) {
            console.error("Cloudinary upload error:", error);
            return resolve({
              status: false,
              message: error.message || "Cloudinary upload failed",
              data: error,
            });
          }
          return resolve({ status: true, message: "Uploaded", data: result });
        });
        return;
      }

      // Create a readable stream from buffer
      const stream = Readable.from(file);

      // Upload stream directly to Cloudinary
      const uploadStream = uploader.upload_stream(
        {
          resource_type: "auto",
          filename_override: filename || "upload",
        },
        (error, result) => {
          if (error) {
            console.error("Cloudinary upload error:", error);
            return resolve({
              status: false,
              message: error.message || "Cloudinary upload failed",
              data: error,
            });
          }
          return resolve({ status: true, message: "Uploaded", data: result });
        },
      );

      // Pipe buffer to upload stream
      stream.pipe(uploadStream);
    } catch (error: any) {
      console.error("File upload error:", error);
      resolve({
        status: false,
        message: error.message || "Upload failed",
        data: error,
      });
    }
  });
};

export const uploadFile = async (
  req: Req,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { documentFiles, ...otherItems } = req.body;
    const uploadedFiles = [];
    if (documentFiles && documentFiles.length > 0) {
      for (let { path: filePath, fieldname } of documentFiles) {
        const { status, data } = await fileUploader(filePath);
        if (!status) continue;
        uploadedFiles.push({
          name: fieldname,
          publicId: data?.public_id,
          url: data?.url,
          fileType:
            data?.resource_type === "raw" ? "document" : data?.resource_type,
        });
      }
      req.body = { ...otherItems, uploadedFiles };
    }
    next();
  } catch (error) {
    next(error);
  }
};

export const deleteFile = async (
  publicId: string,
  fileType: string,
): Promise<serviceReturnType> => {
  try {
    await uploader.destroy(publicId, {
      resource_type: fileType === "document" ? "raw" : fileType,
    });
    return { status: true, message: "File deleted", data: null };
  } catch (error: any) {
    return { status: false, message: error.message, data: null };
  }
};
