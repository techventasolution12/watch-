import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildCloudinarySrcSet,
  getCloudinaryVideoPosterUrl,
  optimizeCloudinaryImageUrl,
  optimizeCloudinaryVideoUrl,
} from './mediaOptimize.ts';

test('optimizeCloudinaryImageUrl injects f_auto,q_auto,c_limit,w_ on raw Cloudinary URLs', () => {
  const raw = 'https://res.cloudinary.com/xrrnaolm/image/upload/v1735000000/nepal-luxury-watch/watch.jpg';
  const optimized = optimizeCloudinaryImageUrl(raw, 800);
  assert.equal(
    optimized,
    'https://res.cloudinary.com/xrrnaolm/image/upload/f_auto,q_auto,c_limit,w_800/v1735000000/nepal-luxury-watch/watch.jpg',
  );

  // Does not double-transform URLs that already have transformations.
  assert.equal(optimizeCloudinaryImageUrl(optimized, 400), optimized);

  // Leaves non-Cloudinary and bundled URLs unchanged.
  assert.equal(
    optimizeCloudinaryImageUrl('/src/assets/images/watch.jpg', 800),
    '/src/assets/images/watch.jpg',
  );
  assert.equal(
    optimizeCloudinaryImageUrl('https://example.com/photo.jpg', 800),
    'https://example.com/photo.jpg',
  );
});

test('buildCloudinarySrcSet produces responsive width candidates for Cloudinary images', () => {
  const raw = 'https://res.cloudinary.com/xrrnaolm/image/upload/v1/watch.png';
  const srcSet = buildCloudinarySrcSet(raw, [480, 960]);
  assert.ok(srcSet?.includes('w_480/v1/watch.png 480w'));
  assert.ok(srcSet?.includes('w_960/v1/watch.png 960w'));
  assert.equal(buildCloudinarySrcSet('https://example.com/a.jpg'), undefined);
});

test('optimizeCloudinaryVideoUrl and getCloudinaryVideoPosterUrl optimize video streaming and poster preview', () => {
  const rawVideo = 'https://res.cloudinary.com/xrrnaolm/video/upload/v1735000000/watch.mp4';
  assert.equal(
    optimizeCloudinaryVideoUrl(rawVideo, 720),
    'https://res.cloudinary.com/xrrnaolm/video/upload/f_auto,vc_auto,q_auto:eco,c_limit,w_720/v1735000000/watch.mp4',
  );
  assert.equal(
    getCloudinaryVideoPosterUrl(rawVideo, 720),
    'https://res.cloudinary.com/xrrnaolm/video/upload/so_0,f_auto,q_auto,c_limit,w_720/v1735000000/watch.jpg',
  );
  assert.equal(getCloudinaryVideoPosterUrl('https://example.com/v.mp4'), undefined);
});
