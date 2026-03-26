const fileInput = document.getElementById("fileInput");
const demoBtn = document.getElementById("demoBtn");
const downloadBtn = document.getElementById("downloadBtn");
const blockSizeInput = document.getElementById("blockSize");
const blockSizeValue = document.getElementById("blockSizeValue");
const algorithmInput = document.getElementById("algorithm");
const contrastInput = document.getElementById("contrast");
const contrastValue = document.getElementById("contrastValue");
const preserveEdgesInput = document.getElementById("preserveEdges");

const originalCanvas = document.getElementById("originalCanvas");
const resultCanvas = document.getElementById("resultCanvas");
const originalCtx = originalCanvas.getContext("2d", { willReadFrequently: true });
const resultCtx = resultCanvas.getContext("2d", { willReadFrequently: true });

let sourceImage = null;

function setCanvasSizeFromImage(img) {
  const size = Math.max(img.width, img.height);
  originalCanvas.width = size;
  originalCanvas.height = size;
  resultCanvas.width = size;
  resultCanvas.height = size;
}

function drawOriginal(img) {
  setCanvasSizeFromImage(img);
  originalCtx.clearRect(0, 0, originalCanvas.width, originalCanvas.height);
  originalCtx.imageSmoothingEnabled = true;
  originalCtx.drawImage(img, 0, 0, originalCanvas.width, originalCanvas.height);
}

function adjustContrast(v, factor) {
  const centered = (v - 128) * factor + 128;
  return Math.max(0, Math.min(255, centered));
}

function getBlockColor(data, width, x0, y0, bs, mode) {
  let r = 0;
  let g = 0;
  let b = 0;
  let count = 0;

  if (mode === "nearest") {
    const cx = Math.min(width - 1, x0 + Math.floor(bs / 2));
    const cy = y0 + Math.floor(bs / 2);
    const idx = (cy * width + cx) * 4;
    return [data[idx], data[idx + 1], data[idx + 2]];
  }

  const bucket = new Map();
  for (let y = y0; y < y0 + bs; y += 1) {
    for (let x = x0; x < x0 + bs; x += 1) {
      const idx = (y * width + x) * 4;
      const rr = data[idx];
      const gg = data[idx + 1];
      const bb = data[idx + 2];
      r += rr;
      g += gg;
      b += bb;
      count += 1;

      const key = `${rr >> 4}_${gg >> 4}_${bb >> 4}`;
      bucket.set(key, (bucket.get(key) || 0) + 1);
    }
  }

  if (mode === "average") {
    return [Math.round(r / count), Math.round(g / count), Math.round(b / count)];
  }

  let winner = null;
  let best = -1;
  bucket.forEach((votes, key) => {
    if (votes > best) {
      best = votes;
      winner = key;
    }
  });
  const [rr, gg, bb] = winner.split("_").map((n) => Number(n) << 4);
  return [rr, gg, bb];
}

function pixelateImage() {
  if (!sourceImage) return;

  drawOriginal(sourceImage);

  const blockSize = Number(blockSizeInput.value);
  const contrast = Number(contrastInput.value);
  const mode = algorithmInput.value;
  const preserveEdges = preserveEdgesInput.checked;

  const w = originalCanvas.width;
  const h = originalCanvas.height;
  const imgData = originalCtx.getImageData(0, 0, w, h);
  const outData = resultCtx.createImageData(w, h);
  const src = imgData.data;
  const dst = outData.data;

  for (let y = 0; y < h; y += blockSize) {
    const by = Math.min(blockSize, h - y);
    for (let x = 0; x < w; x += blockSize) {
      const bx = Math.min(blockSize, w - x);
      const bs = Math.min(bx, by);
      const [baseR, baseG, baseB] = getBlockColor(src, w, x, y, bs, mode);
      const r = adjustContrast(baseR, contrast);
      const g = adjustContrast(baseG, contrast);
      const b = adjustContrast(baseB, contrast);

      for (let yy = y; yy < y + by; yy += 1) {
        for (let xx = x; xx < x + bx; xx += 1) {
          const idx = (yy * w + xx) * 4;

          if (preserveEdges && (xx === 0 || yy === 0 || xx === w - 1 || yy === h - 1)) {
            dst[idx] = src[idx];
            dst[idx + 1] = src[idx + 1];
            dst[idx + 2] = src[idx + 2];
            dst[idx + 3] = 255;
          } else {
            dst[idx] = r;
            dst[idx + 1] = g;
            dst[idx + 2] = b;
            dst[idx + 3] = 255;
          }
        }
      }
    }
  }

  resultCtx.putImageData(outData, 0, 0);
  downloadBtn.disabled = false;
}

function createDemoTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");

  for (let y = 0; y < 16; y += 1) {
    for (let x = 0; x < 16; x += 1) {
      const hue = ((x * 22 + y * 18) % 360).toString();
      ctx.fillStyle = `hsl(${hue} 60% ${45 + ((x + y) % 3) * 8}%)`;
      ctx.fillRect(x * 32, y * 32, 32, 32);
    }
  }

  ctx.globalAlpha = 0.18;
  for (let i = 0; i < 2000; i += 1) {
    ctx.fillStyle = i % 2 ? "#ffffff" : "#000000";
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  ctx.globalAlpha = 1;

  const img = new Image();
  img.onload = () => {
    sourceImage = img;
    pixelateImage();
  };
  img.src = c.toDataURL("image/png");
}

function loadUserImage(file) {
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    sourceImage = img;
    pixelateImage();
    URL.revokeObjectURL(url);
  };
  img.src = url;
}

fileInput.addEventListener("change", (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  loadUserImage(file);
});

demoBtn.addEventListener("click", () => createDemoTexture());

downloadBtn.addEventListener("click", () => {
  const link = document.createElement("a");
  link.href = resultCanvas.toDataURL("image/png");
  link.download = "texture-pixelated.png";
  link.click();
});

[blockSizeInput, algorithmInput, contrastInput, preserveEdgesInput].forEach((el) => {
  el.addEventListener("input", () => {
    blockSizeValue.textContent = blockSizeInput.value;
    contrastValue.textContent = Number(contrastInput.value).toFixed(2);
    pixelateImage();
  });
});

blockSizeValue.textContent = blockSizeInput.value;
contrastValue.textContent = Number(contrastInput.value).toFixed(2);
createDemoTexture();

