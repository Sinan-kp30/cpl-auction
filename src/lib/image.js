// Resize uploaded images before storing them: LocalStorage only holds ~5 MB in total.

export function fileToDataUrl(file, { max = 480, type = 'image/jpeg', quality = 0.82 } = {}) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) return reject(new Error('Please choose an image file.'));
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read that file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('That image could not be decoded.'));
      img.onload = () => {
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL(type, quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export const photoFromFile = (file) => fileToDataUrl(file, { max: 520, type: 'image/jpeg', quality: 0.82 });
export const logoFromFile = (file) => fileToDataUrl(file, { max: 160, type: 'image/png' });
