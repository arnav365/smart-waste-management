/**
 * Image Validation Middleware for AI Waste Classification
 *
 * Enforces:
 * 1. File presence
 * 2. Maximum size (5 MB)
 * 3. MIME type restriction (JPEG, PNG, WebP)
 * 4. Magic number binary signature inspection to prevent MIME spoofing & malformed files
 */

const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

/**
 * Inspects buffer headers to determine true image format.
 *
 * @param {Buffer} buffer
 * @returns {string|null} - 'image/jpeg' | 'image/png' | 'image/webp' | null
 */
export function detectImageMimeType(buffer) {
  if (!buffer || buffer.length < 12) {
    return null;
  }

  // JPEG: starts with FF D8 FF
  if (buffer[0] === 0xFF && buffer[1] === 0xD8 && buffer[2] === 0xFF) {
    return 'image/jpeg';
  }

  // PNG: starts with 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4E &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0D &&
    buffer[5] === 0x0A &&
    buffer[6] === 0x1A &&
    buffer[7] === 0x0A
  ) {
    return 'image/png';
  }

  // WebP: RIFF (bytes 0-3) and WEBP (bytes 8-11)
  const riff = buffer.toString('ascii', 0, 4);
  const webp = buffer.toString('ascii', 8, 12);
  if (riff === 'RIFF' && webp === 'WEBP') {
    return 'image/webp';
  }

  return null;
}

/**
 * Express middleware to validate uploaded image.
 */
export const validateImageUpload = (req, res, next) => {
  // Check if multer parsed a file
  if (!req.file || !req.file.buffer) {
    return res.status(400).json({
      error: 'Bad Request',
      message: 'No image file uploaded. Please provide a photographic evidence image under the "image" field.'
    });
  }

  // Check file size (in addition to multer limits)
  if (req.file.buffer.length > MAX_IMAGE_SIZE_BYTES) {
    return res.status(400).json({
      error: 'Payload Too Large',
      message: 'Image size exceeds the 5 MB maximum allowed limit.'
    });
  }

  // Verify magic number signature (do not trust req.file.mimetype or file extension alone)
  const detectedMime = detectImageMimeType(req.file.buffer);

  if (!detectedMime) {
    return res.status(400).json({
      error: 'Unsupported Media Type',
      message: 'Invalid, malformed, or unsupported image file. Only valid JPEG, PNG, and WebP images are permitted.'
    });
  }

  req.detectedMimeType = detectedMime;
  next();
};

/**
 * Express middleware for endpoints where an image upload is optional (e.g. Week 7.3 report review).
 * If a file is present, applies the same strict size & binary magic-number checks.
 */
export const validateOptionalImageUpload = (req, res, next) => {
  if (!req.file) {
    req.detectedMimeType = null;
    return next();
  }
  return validateImageUpload(req, res, next);
};
