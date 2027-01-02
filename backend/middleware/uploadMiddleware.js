import multer from 'multer';

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const ALLOWED_VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];
const ALLOWED_TYPES = [...ALLOWED_IMAGE_TYPES, ...ALLOWED_VIDEO_TYPES];

const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
    if (ALLOWED_TYPES.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(
            new Error(
                'Only JPG, JPEG, PNG, WEBP images and MP4, WEBM, MOV videos are allowed'
            ),
            false
        );
    }
};

export const uploadVenueMedia = multer({
    storage,
    fileFilter,
    limits: { fileSize: 50 * 1024 * 1024 }, // 50MB max per file (supports video)
}).fields([
    { name: 'images', maxCount: 8 },
    { name: 'videos', maxCount: 4 },
    { name: 'media', maxCount: 10 },
    { name: 'floorPlan', maxCount: 1 },
    { name: 'hostLogo', maxCount: 1 },
]);