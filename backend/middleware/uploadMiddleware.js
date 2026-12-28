import multer from 'multer';

const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
    if (ALLOWED_TYPES.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error('Only JPG, JPEG, PNG, and WEBP images are allowed'), false);
    }
};

export const uploadVenueMedia = multer({
    storage,
    fileFilter,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB per file
}).fields([
    { name: 'images', maxCount: 8 },
    { name: 'floorPlan', maxCount: 1 },
    { name: 'hostLogo', maxCount: 1 },
]);