import cloudinary from '../config/cloudinary.js';

export const uploadBufferToCloudinary = (
    buffer,
    folder = 'spaceshare/venues',
    resourceType = 'image'
) =>
    new Promise((resolve, reject) => {
        const options = {
            folder,
            resource_type: resourceType,
        };

        if (resourceType === 'image') {
            options.transformation = [{ quality: 'auto', fetch_format: 'auto' }];
        }

        const stream = cloudinary.uploader.upload_stream(options, (error, result) => {
            if (error) return reject(error);
            resolve({
                url: result.secure_url,
                publicId: result.public_id,
                resourceType,
            });
        });

        stream.end(buffer);
    });

export const deleteFromCloudinary = async (publicId, resourceType = 'image') => {
    if (!publicId) return;
    try {
        await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
    } catch (err) {
        console.error('Cloudinary delete warning:', err.message);
    }
};