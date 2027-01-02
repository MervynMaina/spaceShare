import { useState } from 'react';

const getVideoEmbedUrl = (url = '') => {
    const yt = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]+)/i);
    if (yt) return `https://www.youtube.com/embed/${yt[1]}`;
    const vimeo = url.match(/vimeo\.com\/(\d+)/i);
    if (vimeo) return `https://player.vimeo.com/video/${vimeo[1]}`;
    return null;
};

const MediaGallery = ({ photos = [], videos = [], title = 'Venue' }) => {
    const items = [
        ...photos.map((url, i) => ({ type: 'image', url, key: `img-${i}-${url}` })),
        ...videos.map((url, i) => ({ type: 'video', url, key: `vid-${i}-${url}` })),
    ];
    const [activeIdx, setActiveIdx] = useState(0);

    if (items.length === 0) {
        return (
            <div className="ratio ratio-16x9 bg-light border rounded d-flex align-items-center justify-content-center text-muted">
                <span>No photos or videos added yet</span>
            </div>
        );
    }

    const current = items[Math.min(activeIdx, items.length - 1)];
    const embedUrl = current.type === 'video' ? getVideoEmbedUrl(current.url) : null;

    return (
        <div>
            <div className="ratio ratio-16x9 bg-dark rounded overflow-hidden mb-2">
                {current.type === 'image' ? (
                    <img
                        src={current.url}
                        alt={title}
                        className="w-100 h-100 object-fit-cover"
                    />
                ) : embedUrl ? (
                    <iframe
                        src={embedUrl}
                        title={`${title} video`}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                    />
                ) : (
                    <video src={current.url} controls className="w-100 h-100 object-fit-cover" />
                )}
            </div>

            {items.length > 1 && (
                <div className="d-flex flex-wrap gap-2">
                    {items.map((item, idx) => (
                        <button
                            key={item.key}
                            type="button"
                            className={`btn btn-sm p-0 border overflow-hidden ${idx === activeIdx ? 'border-primary border-2' : 'border-secondary-subtle'
                                }`}
                            style={{ width: '76px', height: '52px' }}
                            onClick={() => setActiveIdx(idx)}
                        >
                            {item.type === 'image' ? (
                                <img
                                    src={item.url}
                                    alt={`Thumb ${idx + 1}`}
                                    className="w-100 h-100 object-fit-cover"
                                />
                            ) : (
                                <div className="w-100 h-100 bg-dark text-white d-flex align-items-center justify-content-center small">
                                    Video
                                </div>
                            )}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
};

export default MediaGallery;