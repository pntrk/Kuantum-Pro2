export const DEFAULT_SCHOOL_LOGO_PATH = '/assets/aistudio/ATAT_RK_LOGO_5174b057.jpg';

export interface SchoolInfoData {
  name?: string;
  year?: string;
  principal?: string;
  vicePrincipal?: string;
  logo?: string;
}

export function resolveSchoolLogoUrl(logo?: string | null): string {
  const trimmed = typeof logo === 'string' ? logo.trim() : '';
  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  if (trimmed) {
    if (
      trimmed.startsWith('data:image/') ||
      trimmed.startsWith('http://') ||
      trimmed.startsWith('https://') ||
      trimmed.startsWith('blob:')
    ) {
      return trimmed;
    }
    if (trimmed.startsWith('/')) {
      return origin ? `${origin}${trimmed}` : trimmed;
    }
  }

  return origin ? `${origin}${DEFAULT_SCHOOL_LOGO_PATH}` : DEFAULT_SCHOOL_LOGO_PATH;
}

export function escapeHtml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function processUploadedLogoFile(file: File): Promise<string> {
  if (!file || !file.type.startsWith('image/')) {
    throw new Error('Lütfen geçerli bir görsel dosyası (PNG, JPG, WebP veya SVG) seçin.');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Logo dosyası 10 MB boyutundan küçük olmalıdır.');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Görsel dosyası okunamadı.'));
      }
    };
    reader.onerror = () => reject(new Error('Görsel dosyası okunurken hata oluştu.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Yüklenen görsel çözümlenemedi.'));
    image.src = rawDataUrl;
  });

  const maxDim = 360;
  const naturalW = img.naturalWidth || img.width || maxDim;
  const naturalH = img.naturalHeight || img.height || maxDim;
  const scale = Math.min(1, maxDim / Math.max(naturalW, naturalH));
  const targetW = Math.max(1, Math.round(naturalW * scale));
  const targetH = Math.max(1, Math.round(naturalH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return rawDataUrl;
  }

  ctx.clearRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);

  // Preserve transparency via PNG first; fall back to compact JPEG only if very heavy
  const pngUrl = canvas.toDataURL('image/png');
  if (pngUrl.length <= 220_000 || file.type === 'image/png' || file.type === 'image/svg+xml' || file.type === 'image/webp') {
    if (pngUrl.length <= 360_000) {
      return pngUrl;
    }
  }

  const whiteCanvas = document.createElement('canvas');
  whiteCanvas.width = targetW;
  whiteCanvas.height = targetH;
  const wCtx = whiteCanvas.getContext('2d');
  if (!wCtx) return pngUrl;
  wCtx.fillStyle = '#ffffff';
  wCtx.fillRect(0, 0, targetW, targetH);
  wCtx.drawImage(img, 0, 0, targetW, targetH);
  return whiteCanvas.toDataURL('image/jpeg', 0.88);
}

export async function loadLogoImageAsset(
  url: string,
): Promise<{ img: HTMLImageElement; pngDataUrl: string; width: number; height: number } | null> {
  if (!url) return null;
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      if (!url.startsWith('data:') && !url.startsWith('blob:')) {
        image.crossOrigin = 'anonymous';
      }
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Logo yüklenemedi'));
      image.src = url;
    });

    const width = img.naturalWidth || img.width || 100;
    const height = img.naturalHeight || img.height || 100;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, width, height);
    const pngDataUrl = canvas.toDataURL('image/png');

    return { img, pngDataUrl, width, height };
  } catch {
    return null;
  }
}

export const PRINT_GOOGLE_FONTS_LINK = `
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
`;

export function getPrintAutoFitScript(delayMs: number = 180): string {
  return `
    <script>
      (function() {
        var fitAllCells = function() {
          var labels = document.querySelectorAll('.fit-label');
          labels.forEach(function(span) {
            var cell = span.parentElement;
            if (!cell) return;
            span.style.fontSize = '';
            span.style.whiteSpace = 'nowrap';
            span.style.display = 'inline-block';
            span.style.maxWidth = 'none';
            span.style.lineHeight = '1.12';
            cell.style.whiteSpace = 'nowrap';

            var cs = window.getComputedStyle(cell);
            var padL = parseFloat(cs.paddingLeft) || 2;
            var padR = parseFloat(cs.paddingRight) || 2;
            var maxW = cell.clientWidth - padL - padR - 1;
            if (maxW <= 6) return;

            var curPx = parseFloat(window.getComputedStyle(span).fontSize) || 9.2;
            var minPx = 5.0; // ~3.75pt readable floor for single-line fit
            if (span.scrollWidth > maxW) {
              var ratio = maxW / span.scrollWidth;
              curPx = Math.max(minPx, Math.floor(curPx * ratio * 100) / 100);
              span.style.fontSize = curPx + 'px';
              while (span.scrollWidth > maxW && curPx > minPx) {
                curPx = Math.round((curPx - 0.2) * 100) / 100;
                span.style.fontSize = curPx + 'px';
              }
            }

            // Fallback: if multiple very long names still exceed maxW at minPx, wrap neatly instead of ever clipping or adding "..."
            if (span.scrollWidth > maxW) {
              span.style.display = 'block';
              span.style.whiteSpace = 'normal';
              span.style.wordBreak = 'break-word';
              span.style.lineHeight = '1.05';
              span.style.fontSize = Math.max(5.8, minPx) + 'px';
              cell.style.whiteSpace = 'normal';
            }
          });
        };

        window.addEventListener('beforeprint', fitAllCells);
        window.addEventListener('resize', fitAllCells);

        window.onload = function() {
          var printed = false;
          var triggerPrint = function() {
            if (printed) return;
            printed = true;
            fitAllCells();
            window.focus();
            window.print();
          };

          var waitForFonts = (document.fonts && document.fonts.ready)
            ? Promise.race([
                document.fonts.ready,
                new Promise(function(res) { setTimeout(res, 1100); })
              ])
            : Promise.resolve();

          var waitForImages = new Promise(function(resolve) {
            var imgs = Array.prototype.slice.call(document.images || []);
            if (imgs.length === 0) {
              resolve();
              return;
            }
            var pending = imgs.length;
            var doneOne = function() {
              pending--;
              if (pending <= 0) resolve();
            };
            imgs.forEach(function(img) {
              if (img.complete) {
                doneOne();
              } else {
                img.addEventListener('load', doneOne);
                img.addEventListener('error', doneOne);
              }
            });
            setTimeout(resolve, 1600);
          });

          Promise.all([waitForFonts, waitForImages]).then(function() {
            fitAllCells();
            setTimeout(triggerPrint, ${delayMs});
          });

          setTimeout(triggerPrint, 2500);
        };
      })();
    </script>
  `;
}
