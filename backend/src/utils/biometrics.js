import crypto from "crypto";

/**
 * Extract a 128-dimensional biometric vector from an image buffer.
 * In production, this would call a face-recognition ML model (e.g. FaceNet, InsightFace).
 * For now, generates a deterministic normalized 128-d unit vector seeded from the image data.
 * @param {Buffer} imageBuffer - Raw image file buffer
 * @returns {number[]} - Normalized 128-dimensional float array
 */
export const extractBiometricVector = (imageBuffer) => {
  const hash = crypto.createHash("sha512").update(imageBuffer).digest();

  // Generate 128 floats from hash bytes (extend hash if needed)
  const vector = [];
  let hashBuffer = hash;

  while (vector.length < 128) {
    for (let i = 0; i < hashBuffer.length && vector.length < 128; i++) {
      // Map byte to float in [-1, 1] range
      vector.push((hashBuffer[i] / 127.5) - 1);
    }
    if (vector.length < 128) {
      hashBuffer = crypto.createHash("sha512").update(hashBuffer).digest();
    }
  }

  // L2-normalize the vector to produce a unit vector
  const magnitude = Math.sqrt(vector.reduce((sum, v) => sum + v * v, 0));
  return vector.map((v) => v / magnitude);
};

/**
 * Convert a JavaScript float array to pgvector string format.
 * @param {number[]} vectorArray - Array of 128 floats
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
