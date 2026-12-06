const express = require('express');
const multer = require('multer');
const cloudinary = require('../../config/cloudinary');
const env = require('../../config/env');
const ApiError = require('../../utils/ApiError');
const asyncHandler = require('../../utils/asyncHandler');
const { ok } = require('../../utils/response');
const { logAudit } = require('../../utils/audit');
const { protect, authorize } = require('../../middleware/auth');

const FOLDERS = ['branding', 'signatures', 'products', 'banners', 'projects', 'employees', 'leave'];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) =>
    /^image\/(jpeg|png|webp)$/.test(file.mimetype) ? cb(null, true) : cb(ApiError.badRequest('Only JPG, PNG or WEBP images are allowed')),
});

/** Never trust the declared mimetype: check the file's magic bytes. */
function looksLikeImage(buf) {
  const hex = buf.slice(0, 12).toString('hex');
  return hex.startsWith('ffd8ff') || hex.startsWith('89504e47') || (hex.startsWith('52494646') && hex.slice(16, 24) === '57454250');
}

const router = express.Router();
router.use(protect, authorize('admin', 'manager'));

router.post(
  '/image',
  upload.single('file'),
  asyncHandler(async (req, res) => {
    if (!env.cloudinaryEnabled) throw ApiError.badRequest('Image uploads are not configured on the server');
    if (!req.file) throw ApiError.badRequest('Choose an image to upload');
    if (!looksLikeImage(req.file.buffer)) throw ApiError.badRequest('That file is not a valid image');
    const folder = FOLDERS.includes(req.body.folder) ? req.body.folder : 'branding';

    const result = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder: `glamsugga/${folder}`, resource_type: 'image', overwrite: false },
        (err, r) => (err ? reject(err) : resolve(r))
      );
      stream.end(req.file.buffer);
    });
    await logAudit(req, { action: 'upload.image', entity: 'Upload', entityId: result.public_id, summary: folder });
    return ok(res, { url: result.secure_url, publicId: result.public_id, width: result.width, height: result.height }, 'Uploaded', 201);
  })
);

router.delete(
  '/image',
  express.json(),
  asyncHandler(async (req, res) => {
    const id = String(req.body?.publicId || '');
    if (!id.startsWith('glamsugga/')) throw ApiError.badRequest('Invalid image id');
    await cloudinary.uploader.destroy(id, { resource_type: 'image' });
    return ok(res, null, 'Removed');
  })
);

module.exports = router;
