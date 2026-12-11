import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as ort from "onnxruntime-node";
import sharp from "sharp";
import { ApiError } from "./ApiError.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MODELS_DIR = path.resolve(__dirname, "../../models");
const DETECTOR_MODEL_PATH = path.join(MODELS_DIR, "det_10g.onnx");
const RECOGNIZER_MODEL_PATH = path.join(MODELS_DIR, "w600k_r50.onnx");

const DETECTOR_INPUT_SIZE = 640;
const RECOGNIZER_INPUT_SIZE = 112;
const SCRFD_STRIDES = [8, 16, 32];
const SCRFD_NUM_ANCHORS = 2;
const DET_SCORE_THRESHOLD = 0.5;
const NMS_IOU_THRESHOLD = 0.4;

// Minimum verification and quality thresholds
export const FACE_MATCH_THRESHOLD = Number(process.env.FACE_MATCH_THRESHOLD || 0.42);
const MIN_IMAGE_SIDE = 160;
const MIN_FACE_SIZE = 64;
const MIN_DETECTION_CONFIDENCE = 0.65;
const MIN_EYE_RATIO = 0.18;
const MIN_LUMA_MEAN = 35;
const MAX_LUMA_MEAN = 235;
const MIN_LUMA_STD = 14;
const MIN_LAPLACIAN_VAR = 40;

// Canonical ArcFace 112x112 target landmarks (left eye, right eye, nose, left mouth, right mouth)
const ARCFACE_DST_LANDMARKS = [
  [38.2946, 51.6963],
  [73.5318, 51.5014],
  [56.0252, 71.7366],
  [41.5493, 92.3655],
  [70.7299, 92.2041],
];

let sessionsPromise = null;

/**
 * Lazily load and cache SCRFD (det_10g.onnx) and ArcFace ResNet-50 (w600k_r50.onnx) ONNX sessions.
 */
async function getFaceSessions() {
  if (!sessionsPromise) {
    sessionsPromise = (async () => {
      if (!fs.existsSync(DETECTOR_MODEL_PATH) || !fs.existsSync(RECOGNIZER_MODEL_PATH)) {
        throw new ApiError(
          500,
          "Face recognition model files (det_10g.onnx, w600k_r50.onnx) are missing in backend/models/."
        );
      }
      const [detector, recognizer] = await Promise.all([
        ort.InferenceSession.create(DETECTOR_MODEL_PATH),
        ort.InferenceSession.create(RECOGNIZER_MODEL_PATH),
      ]);
      return { detector, recognizer };
    })().catch((err) => {
      sessionsPromise = null;
      throw err;
    });
  }
  return sessionsPromise;
}

/**
 * Decode and orient image into raw RGB pixels with basic dimension checks.
 */
async function decodeOrientedImage(imageBuffer) {
  if (!Buffer.isBuffer(imageBuffer) || imageBuffer.length === 0) {
    throw new ApiError(400, "Valid image buffer is required.");
  }

  let decoded;
  try {
    decoded = await sharp(imageBuffer)
      .rotate()
      .removeAlpha()
      .toColorspace("srgb")
      .raw()
      .toBuffer({ resolveWithObject: true });
  } catch {
    throw new ApiError(400, "Invalid or corrupted image file. Upload a valid JPEG, PNG, or WebP.");
  }

  const { data, info } = decoded;
  if (info.width < MIN_IMAGE_SIDE || info.height < MIN_IMAGE_SIDE) {
    throw new ApiError(
      422,
      `Low quality image: resolution ${info.width}x${info.height} is too small (minimum ${MIN_IMAGE_SIDE}x${MIN_IMAGE_SIDE}).`
    );
  }

  return { rgb: data, width: info.width, height: info.height, channels: info.channels };
}

/**
 * Letterbox RGB image onto 640x640 canvas and build SCRFD float32 NCHW tensor.
 */
async function prepareDetectorTensor(rgb, width, height) {
  const scale = Math.min(DETECTOR_INPUT_SIZE / width, DETECTOR_INPUT_SIZE / height);
  const resizedW = Math.round(width * scale);
  const resizedH = Math.round(height * scale);

  const { data: padded } = await sharp(rgb, {
    raw: { width, height, channels: 3 },
  })
    .resize(resizedW, resizedH, { kernel: "lanczos3" })
    .extend({
      top: 0,
      left: 0,
      bottom: DETECTOR_INPUT_SIZE - resizedH,
      right: DETECTOR_INPUT_SIZE - resizedW,
      background: { r: 0, g: 0, b: 0 },
    })
    .raw()
    .toBuffer({ resolveWithObject: true });

  const planeSize = DETECTOR_INPUT_SIZE * DETECTOR_INPUT_SIZE;
  const tensorData = new Float32Array(3 * planeSize);
  for (let i = 0; i < planeSize; i++) {
    const px = i * 3;
    tensorData[i] = (padded[px] - 127.5) / 128.0;
    tensorData[planeSize + i] = (padded[px + 1] - 127.5) / 128.0;
    tensorData[2 * planeSize + i] = (padded[px + 2] - 127.5) / 128.0;
  }

  return {
    tensor: new ort.Tensor("float32", tensorData, [1, 3, DETECTOR_INPUT_SIZE, DETECTOR_INPUT_SIZE]),
    scale,
  };
}

function iou(a, b) {
  const x1 = Math.max(a.x1, b.x1);
  const y1 = Math.max(a.y1, b.y1);
  const x2 = Math.min(a.x2, b.x2);
  const y2 = Math.min(a.y2, b.y2);
  const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
  const areaA = Math.max(0, a.x2 - a.x1) * Math.max(0, a.y2 - a.y1);
  const areaB = Math.max(0, b.x2 - b.x1) * Math.max(0, b.y2 - b.y1);
  const union = areaA + areaB - inter;
  return union > 0 ? inter / union : 0;
}

function runNms(boxes, iouThreshold) {
  const sorted = [...boxes].sort((a, b) => b.score - a.score);
  const kept = [];
  for (const candidate of sorted) {
    if (!kept.some((existing) => iou(existing, candidate) > iouThreshold)) {
      kept.push(candidate);
    }
  }
  return kept;
}

/**
 * Decode SCRFD multi-stride score, bbox, and 5-landmark tensors.
 */
function decodeScrfdOutputs(detector, outputs, scale) {
  const names = detector.outputNames;
  const fmc = SCRFD_STRIDES.length;
  const candidates = [];

  for (let sIdx = 0; sIdx < fmc; sIdx++) {
    const stride = SCRFD_STRIDES[sIdx];
    const featW = DETECTOR_INPUT_SIZE / stride;
    const featH = DETECTOR_INPUT_SIZE / stride;

    const scores = outputs[names[sIdx]].data;
    const bboxes = outputs[names[sIdx + fmc]].data;
    const kpss = outputs[names[sIdx + fmc * 2]].data;

    let idx = 0;
    for (let y = 0; y < featH; y++) {
      for (let x = 0; x < featW; x++) {
        for (let a = 0; a < SCRFD_NUM_ANCHORS; a++) {
          const score = scores[idx];
          if (score >= DET_SCORE_THRESHOLD) {
            const cx = x * stride;
            const cy = y * stride;
            const bBase = idx * 4;
            const kBase = idx * 10;

            const landmarks = [];
            for (let k = 0; k < 5; k++) {
              landmarks.push([
                (cx + kpss[kBase + k * 2] * stride) / scale,
                (cy + kpss[kBase + k * 2 + 1] * stride) / scale,
              ]);
            }

            candidates.push({
              score,
              x1: (cx - bboxes[bBase] * stride) / scale,
              y1: (cy - bboxes[bBase + 1] * stride) / scale,
              x2: (cx + bboxes[bBase + 2] * stride) / scale,
              y2: (cy + bboxes[bBase + 3] * stride) / scale,
              landmarks,
            });
          }
          idx++;
        }
      }
    }
  }

  return runNms(candidates, NMS_IOU_THRESHOLD);
}

/**
 * Validate single face count, geometry, pose, lighting, and sharpness.
 */
async function validateFaceAndQuality(faces, rgb, width, height) {
  if (faces.length === 0) {
    throw new ApiError(
      422,
      "No face found in the image. Position your face clearly in front of the camera."
    );
  }

  if (faces.length > 1) {
    throw new ApiError(
      422,
      `Multiple faces found (${faces.length}). Ensure only one person is visible in the frame.`
    );
  }

  const face = faces[0];
  if (face.score < MIN_DETECTION_CONFIDENCE) {
    throw new ApiError(
      422,
      "Low quality image: face detection confidence is too low. Improve lighting and face the camera."
    );
  }

  const faceW = face.x2 - face.x1;
  const faceH = face.y2 - face.y1;
  if (faceW < MIN_FACE_SIZE || faceH < MIN_FACE_SIZE) {
    throw new ApiError(
      422,
      "Low quality image: face is too small or too far from the camera."
    );
  }

  if (face.x1 < -faceW * 0.25 || face.y1 < -faceH * 0.25 || face.x2 > width + faceW * 0.25 || face.y2 > height + faceH * 0.25) {
    throw new ApiError(
      422,
      "Low quality image: face is partially cropped out of frame. Center your face."
    );
  }

  const [leftEye, rightEye] = face.landmarks;
  const eyeDist = Math.hypot(rightEye[0] - leftEye[0], rightEye[1] - leftEye[1]);
  if (eyeDist < faceW * MIN_EYE_RATIO) {
    throw new ApiError(
      422,
      "Low quality image: face is turned too far sideways. Look straight at the camera."
    );
  }

  // Crop face region and evaluate brightness, contrast, and Laplacian sharpness
  const cropLeft = Math.max(0, Math.floor(face.x1));
  const cropTop = Math.max(0, Math.floor(face.y1));
  const cropRight = Math.min(width, Math.ceil(face.x2));
  const cropBottom = Math.min(height, Math.ceil(face.y2));
  const cropW = Math.max(1, cropRight - cropLeft);
  const cropH = Math.max(1, cropBottom - cropTop);

  const gray = await sharp(rgb, { raw: { width, height, channels: 3 } })
    .extract({ left: cropLeft, top: cropTop, width: cropW, height: cropH })
    .resize(RECOGNIZER_INPUT_SIZE, RECOGNIZER_INPUT_SIZE)
    .grayscale()
    .raw()
    .toBuffer();

  const size = RECOGNIZER_INPUT_SIZE;
  const n = size * size;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += gray[i];
  const mean = sum / n;

  let varSum = 0;
  for (let i = 0; i < n; i++) {
    const diff = gray[i] - mean;
    varSum += diff * diff;
  }
  const std = Math.sqrt(varSum / n);

  if (mean < MIN_LUMA_MEAN) {
    throw new ApiError(422, "Low quality image: lighting is too dark. Move to a brighter area.");
  }
  if (mean > MAX_LUMA_MEAN) {
    throw new ApiError(422, "Low quality image: image is overexposed. Reduce glare on your face.");
  }
  if (std < MIN_LUMA_STD) {
    throw new ApiError(422, "Low quality image: insufficient facial contrast or obscured face.");
  }

  // Discrete 4-neighbor Laplacian variance across interior pixels
  let lapSum = 0;
  let lapSqSum = 0;
  let lapCount = 0;
  for (let y = 1; y < size - 1; y++) {
    for (let x = 1; x < size - 1; x++) {
      const idx = y * size + x;
      const lap = 4 * gray[idx] - gray[idx - 1] - gray[idx + 1] - gray[idx - size] - gray[idx + size];
      lapSum += lap;
      lapSqSum += lap * lap;
      lapCount++;
    }
  }
  const lapMean = lapSum / lapCount;
  const lapVar = lapSqSum / lapCount - lapMean * lapMean;
  if (lapVar < MIN_LAPLACIAN_VAR) {
    throw new ApiError(422, "Low quality image: face image is too blurry. Hold steady and try again.");
  }

  return face;
}

/**
 * Estimate 2D similarity transform mapping src5 -> ARCFACE_DST_LANDMARKS
 * and bilinearly warp RGB image into 112x112 ArcFace NCHW Float32Tensor.
 */
function alignFaceToArcFaceTensor(rgb, width, height, srcLandmarks) {
  let meanSrcX = 0;
  let meanSrcY = 0;
  let meanDstX = 0;
  let meanDstY = 0;
  const count = srcLandmarks.length;

  for (let i = 0; i < count; i++) {
    meanSrcX += srcLandmarks[i][0];
    meanSrcY += srcLandmarks[i][1];
    meanDstX += ARCFACE_DST_LANDMARKS[i][0];
    meanDstY += ARCFACE_DST_LANDMARKS[i][1];
  }
  meanSrcX /= count;
  meanSrcY /= count;
  meanDstX /= count;
  meanDstY /= count;

  let denom = 0;
  let numA = 0;
  let numB = 0;
  for (let i = 0; i < count; i++) {
    const sx = srcLandmarks[i][0] - meanSrcX;
    const sy = srcLandmarks[i][1] - meanSrcY;
    const dx = ARCFACE_DST_LANDMARKS[i][0] - meanDstX;
    const dy = ARCFACE_DST_LANDMARKS[i][1] - meanDstY;
    denom += sx * sx + sy * sy;
    numA += sx * dx + sy * dy;
    numB += sx * dy - sy * dx;
  }

  const a = denom > 0 ? numA / denom : 1;
  const b = denom > 0 ? numB / denom : 0;
  const tx = meanDstX - (a * meanSrcX - b * meanSrcY);
  const ty = meanDstY - (b * meanSrcX + a * meanSrcY);
  const scaleSq = a * a + b * b || 1;

  const outSize = RECOGNIZER_INPUT_SIZE;
  const planeSize = outSize * outSize;
  const tensorData = new Float32Array(3 * planeSize);

  for (let v = 0; v < outSize; v++) {
    for (let u = 0; u < outSize; u++) {
      const du = u - tx;
      const dv = v - ty;
      const srcX = (a * du + b * dv) / scaleSq;
      const srcY = (-b * du + a * dv) / scaleSq;
      const outIdx = v * outSize + u;

      if (srcX < 0 || srcY < 0 || srcX >= width - 1 || srcY >= height - 1) {
        tensorData[outIdx] = -1;
        tensorData[planeSize + outIdx] = -1;
        tensorData[2 * planeSize + outIdx] = -1;
        continue;
      }

      const x0 = Math.floor(srcX);
      const y0 = Math.floor(srcY);
      const wx = srcX - x0;
      const wy = srcY - y0;

      const i00 = (y0 * width + x0) * 3;
      const i10 = (y0 * width + x0 + 1) * 3;
      const i01 = ((y0 + 1) * width + x0) * 3;
      const i11 = ((y0 + 1) * width + x0 + 1) * 3;

      for (let c = 0; c < 3; c++) {
        const val =
          (1 - wx) * (1 - wy) * rgb[i00 + c] +
          wx * (1 - wy) * rgb[i10 + c] +
          (1 - wx) * wy * rgb[i01 + c] +
          wx * wy * rgb[i11 + c];
        tensorData[c * planeSize + outIdx] = (val - 127.5) / 127.5;
      }
    }
  }

  return new ort.Tensor("float32", tensorData, [1, 3, outSize, outSize]);
}

/**
 * Detect single high-quality face, align landmarks, and extract L2-normalized 512-d ArcFace embedding.
 * @param {Buffer} imageBuffer - Raw JPEG/PNG/WebP image buffer
 * @returns {Promise<number[]>} - Normalized 512-dimensional float array
 */
export const extractBiometricVector = async (imageBuffer) => {
  const { detector, recognizer } = await getFaceSessions();
  const { rgb, width, height } = await decodeOrientedImage(imageBuffer);

  const { tensor: detTensor, scale } = await prepareDetectorTensor(rgb, width, height);
  const detOutputs = await detector.run({ [detector.inputNames[0]]: detTensor });
  const faces = decodeScrfdOutputs(detector, detOutputs, scale);

  const face = await validateFaceAndQuality(faces, rgb, width, height);

  const recTensor = alignFaceToArcFaceTensor(rgb, width, height, face.landmarks);
  const recOutputs = await recognizer.run({ [recognizer.inputNames[0]]: recTensor });
  const rawEmbedding = recOutputs[recognizer.outputNames[0]].data;

  let normSq = 0;
  for (let i = 0; i < rawEmbedding.length; i++) {
    normSq += rawEmbedding[i] * rawEmbedding[i];
  }
  const magnitude = Math.sqrt(normSq);
  if (!magnitude) {
    throw new ApiError(422, "Failed to extract valid facial features from the image.");
  }

  return Array.from(rawEmbedding, (v) => v / magnitude);
};

/**
 * Convert a JavaScript float array to pgvector string format.
 * @param {number[]} vectorArray - Array of 512 floats
 * @returns {string} - pgvector format string e.g. '[0.120000,-0.450000,...]'
 */
export const vectorToPgString = (vectorArray) => {
  return `[${vectorArray.map((v) => v.toFixed(6)).join(",")}]`;
};

/**
 * Calculate cosine similarity between two vectors.
 * @param {number[]} v1
 * @param {number[]} v2
 * @returns {number} - Cosine similarity in range [-1, 1]
 */
export const calculateCosineSimilarity = (v1, v2) => {
  if (v1.length !== v2.length) {
    throw new Error("Vectors must have the same dimensionality");
  }

  let dotProduct = 0;
  let mag1 = 0;
  let mag2 = 0;

  for (let i = 0; i < v1.length; i++) {
    dotProduct += v1[i] * v2[i];
    mag1 += v1[i] * v1[i];
    mag2 += v2[i] * v2[i];
  }

  const magnitude = Math.sqrt(mag1) * Math.sqrt(mag2);
  if (magnitude === 0) return 0;

  return dotProduct / magnitude;
};
