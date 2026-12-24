import { auth } from '../lib/firebase';

export type MediaKind = 'image' | 'video';

export interface MediaUploadResult {
  secureUrl: string;
  resourceType: string;
  bytes: number;
}

interface SignedUploadResponse {
  cloudName?: string;
  apiKey?: string;
  timestamp?: number;
  signature?: string;
  folder?: string;
  allowedFormats?: string;
  resourceType?: MediaKind;
  uploadUrl?: string;
  error?: string;
}

const SIGN_ENDPOINT = '/.netlify/functions/sign-cloudinary-upload';
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
const ALLOWED_VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];
const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // 8 MB
const MAX_VIDEO_BYTES = 40 * 1024 * 1024; // 40 MB

export function validateMediaFile(file: File, kind: MediaKind): string | null {
  if (kind === 'image') {
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      return 'Please select a JPG, PNG, WebP, or AVIF image file.';
    }
    if (file.size > MAX_IMAGE_BYTES) {
      return 'Image must be 8 MB or smaller. Compress it slightly before uploading.';
    }
  } else {
    if (!ALLOWED_VIDEO_TYPES.includes(file.type)) {
      return 'Please select an MP4, WebM, or MOV video file.';
    }
    if (file.size > MAX_VIDEO_BYTES) {
      return 'Video must be 40 MB or smaller for fast mobile loading in Nepal.';
    }
  }
  return null;
}

async function requestSignedUploadParams(kind: MediaKind): Promise<Required<Omit<SignedUploadResponse, 'error'>>> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('You must be signed in as the verified admin to upload media.');
  }

  const idToken = await currentUser.getIdToken();
  const response = await fetch(SIGN_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ resourceType: kind }),
  });

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    if (response.status === 404) {
      throw new Error(
        'Signed upload function is only active after deploying to Netlify (or running Netlify Dev locally). You can paste a direct https:// media link below in the meantime.',
      );
    }
    throw new Error(`Upload authorization failed (HTTP ${response.status}).`);
  }

  const data = (await response.json()) as SignedUploadResponse;
  if (!response.ok) {
    throw new Error(data.error || `Upload authorization failed (HTTP ${response.status}).`);
  }

  if (
    !data.cloudName ||
    !data.apiKey ||
    typeof data.timestamp !== 'number' ||
    !data.signature ||
    !data.folder ||
    !data.allowedFormats ||
    !data.uploadUrl ||
    !data.uploadUrl.startsWith('https://api.cloudinary.com/v1_1/')
  ) {
    throw new Error('Server returned incomplete upload signature data.');
  }

  return {
    cloudName: data.cloudName,
    apiKey: data.apiKey,
    timestamp: data.timestamp,
    signature: data.signature,
    folder: data.folder,
    allowedFormats: data.allowedFormats,
    resourceType: data.resourceType || kind,
    uploadUrl: data.uploadUrl,
  };
}

/**
 * Uploads an image or video directly to Cloudinary using a short-lived server-generated signature.
 * No Cloudinary secrets or unsigned upload presets ever exist in frontend code.
 */
export async function uploadSignedMedia(
  file: File,
  kind: MediaKind,
  onProgress?: (percent: number) => void,
): Promise<MediaUploadResult> {
  const validationError = validateMediaFile(file, kind);
  if (validationError) {
    throw new Error(validationError);
  }

  const signed = await requestSignedUploadParams(kind);

  const formData = new FormData();
  formData.append('file', file);
  formData.append('api_key', signed.apiKey);
  formData.append('timestamp', String(signed.timestamp));
  formData.append('signature', signed.signature);
  formData.append('folder', signed.folder);
  formData.append('allowed_formats', signed.allowedFormats);

  return new Promise<MediaUploadResult>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', signed.uploadUrl, true);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      try {
        const parsed = JSON.parse(xhr.responseText) as {
          secure_url?: string;
          resource_type?: string;
          bytes?: number;
          error?: { message?: string };
        };
        if (xhr.status < 200 || xhr.status >= 300) {
          reject(
            new Error(parsed.error?.message || `Upload failed with status ${xhr.status}.`),
          );
          return;
        }
        if (!parsed.secure_url || !parsed.secure_url.startsWith('https://')) {
          reject(new Error('Upload provider did not return a valid HTTPS media URL.'));
          return;
        }
        resolve({
          secureUrl: parsed.secure_url,
          resourceType: parsed.resource_type || kind,
          bytes: parsed.bytes || file.size,
        });
      } catch {
        reject(new Error('Unexpected response received from media upload service.'));
      }
    };

    xhr.onerror = () => {
      reject(new Error('Network error during media upload. Check your internet connection.'));
    };

    xhr.send(formData);
  });
}
