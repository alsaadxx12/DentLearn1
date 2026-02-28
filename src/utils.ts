import { deleteObject, getDownloadURL, ref, uploadBytes, uploadBytesResumable } from 'firebase/storage';
import { storage } from './firebase';

/** Delete a file from Firebase Storage by its download URL */
export const deleteFileByUrl = async (url: string): Promise<void> => {
    try {
        const storageRef = ref(storage, url);
        await deleteObject(storageRef);
    } catch {
        console.warn('Could not delete file from storage:', url);
    }
};

/**
 * Compress an image file using Canvas.
 * Resizes to max 800px on longest side and converts to JPEG at 0.7 quality.
 * Typically reduces 3-5MB photos to ~150-300KB.
 */
const compressImage = (file: File, maxSize = 800, quality = 0.7): Promise<Blob> => {
    return new Promise((resolve, reject) => {
        const img = new window.Image();
        img.onload = () => {
            let { width, height } = img;

            // Scale down if larger than maxSize
            if (width > maxSize || height > maxSize) {
                if (width > height) {
                    height = Math.round((height * maxSize) / width);
                    width = maxSize;
                } else {
                    width = Math.round((width * maxSize) / height);
                    height = maxSize;
                }
            }

            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d')!;
            ctx.drawImage(img, 0, 0, width, height);

            canvas.toBlob(
                (blob) => {
                    if (blob) resolve(blob);
                    else reject(new Error('Compression failed'));
                },
                'image/jpeg',
                quality
            );
        };
        img.onerror = () => reject(new Error('Failed to load image'));
        img.src = URL.createObjectURL(file);
    });
};

/**
 * Upload a file to Firebase Storage and return the download URL.
 * Images are automatically compressed before upload (max 800px, JPEG 70%).
 */
export const uploadImage = async (file: File, folder: string): Promise<string> => {
    const timestamp = Date.now();
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/\.[^.]+$/, '') + '.jpg';
    const path = `${folder}/${timestamp}_${safeName}`;
    const storageRef = ref(storage, path);

    // Compress image before upload
    const compressed = await compressImage(file);
    console.log(`📸 Image compressed: ${(file.size / 1024).toFixed(0)}KB → ${(compressed.size / 1024).toFixed(0)}KB (${Math.round((1 - compressed.size / file.size) * 100)}% smaller)`);

    await uploadBytes(storageRef, compressed, { contentType: 'image/jpeg' });
    const url = await getDownloadURL(storageRef);
    return url;
};

/**
 * Detailed progress info for video uploads.
 */
export interface UploadProgressInfo {
    percent: number;
    bytesTransferred: number;
    totalBytes: number;
    speedMBps: number;
    etaSeconds: number;
}

/**
 * Upload a video to Firebase Storage with detailed progress tracking.
 * Returns { promise, cancel } - call cancel() to abort the upload.
 */
export const uploadVideo = (
    file: File,
    folder: string,
    onProgress: (info: UploadProgressInfo) => void
): { promise: Promise<string>; cancel: () => void } => {
    const timestamp = Date.now();
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const path = `${folder}/${timestamp}_${safeName}`;
    const storageRef = ref(storage, path);
    const task = uploadBytesResumable(storageRef, file);
    let startTime = Date.now();
    let lastBytes = 0;
    let lastTime = startTime;
    let smoothSpeed = 0;

    const promise = new Promise<string>((resolve, reject) => {
        task.on('state_changed',
            (snap) => {
                const now = Date.now();
                const elapsed = (now - lastTime) / 1000;
                const pct = Math.round((snap.bytesTransferred / snap.totalBytes) * 100);

                // Calculate speed with smoothing (every 500ms min)
                if (elapsed >= 0.5) {
                    const deltaBytes = snap.bytesTransferred - lastBytes;
                    const instantSpeed = deltaBytes / elapsed / (1024 * 1024); // MB/s
                    smoothSpeed = smoothSpeed === 0 ? instantSpeed : smoothSpeed * 0.3 + instantSpeed * 0.7;
                    lastBytes = snap.bytesTransferred;
                    lastTime = now;
                }

                const remaining = snap.totalBytes - snap.bytesTransferred;
                const eta = smoothSpeed > 0 ? remaining / (smoothSpeed * 1024 * 1024) : 0;

                onProgress({
                    percent: pct,
                    bytesTransferred: snap.bytesTransferred,
                    totalBytes: snap.totalBytes,
                    speedMBps: Math.round(smoothSpeed * 100) / 100,
                    etaSeconds: Math.round(eta),
                });
            },
            (err) => reject(err),
            async () => { const url = await getDownloadURL(task.snapshot.ref); resolve(url); }
        );
    });

    return { promise, cancel: () => task.cancel() };
};

/** Format bytes to human-readable string */
export const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
};

/** Format seconds to mm:ss or hh:mm:ss */
export const formatETA = (seconds: number): string => {
    if (seconds <= 0) return '--:--';
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    return `${m}:${String(s).padStart(2, '0')}`;
};
