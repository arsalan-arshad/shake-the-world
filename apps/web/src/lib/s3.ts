import {
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { CONFIG } from "@stw/shared";

export type S3Config = {
  endpoint?: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
};

let cached: S3Client | null | undefined;

export function readS3Config(): S3Config | null {
  const bucket = process.env.S3_BUCKET?.trim();
  const accessKeyId = process.env.S3_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY?.trim();
  const region = process.env.S3_REGION?.trim() || "auto";
  if (!bucket || !accessKeyId || !secretAccessKey) return null;
  return {
    endpoint: process.env.S3_ENDPOINT?.trim() || undefined,
    region,
    bucket,
    accessKeyId,
    secretAccessKey,
  };
}

export function isS3Configured(): boolean {
  return readS3Config() !== null;
}

export function getS3Client(): S3Client | null {
  if (cached !== undefined) return cached;
  const cfg = readS3Config();
  if (!cfg) {
    cached = null;
    return null;
  }
  cached = new S3Client({
    region: cfg.region,
    endpoint: cfg.endpoint,
    forcePathStyle: Boolean(cfg.endpoint),
    credentials: {
      accessKeyId: cfg.accessKeyId,
      secretAccessKey: cfg.secretAccessKey,
    },
  });
  return cached;
}

export function proofObjectKey(opts: {
  userId: string;
  roundId: string;
  sha256: string;
  contentType: string;
}): string {
  const ext =
    opts.contentType === "image/png"
      ? "png"
      : opts.contentType === "image/webp"
        ? "webp"
        : "jpg";
  const day = new Date().toISOString().slice(0, 10);
  return `proofs/${day}/${opts.roundId}/${opts.userId}/${opts.sha256.slice(0, 16)}.${ext}`;
}

export async function createProofUploadUrl(opts: {
  key: string;
  contentType: string;
  contentLength: number;
}): Promise<{ uploadUrl: string; bucket: string; expiresIn: number } | null> {
  const client = getS3Client();
  const cfg = readS3Config();
  if (!client || !cfg) return null;
  const expiresIn = CONFIG.proof.presignExpiresSeconds;
  const command = new PutObjectCommand({
    Bucket: cfg.bucket,
    Key: opts.key,
    ContentType: opts.contentType,
    ContentLength: opts.contentLength,
    // Private by default — no ACL public-read
  });
  const uploadUrl = await getSignedUrl(client, command, { expiresIn });
  return { uploadUrl, bucket: cfg.bucket, expiresIn };
}

export async function createProofDownloadUrl(
  key: string,
): Promise<{ url: string; expiresIn: number } | null> {
  const client = getS3Client();
  const cfg = readS3Config();
  if (!client || !cfg) return null;
  const expiresIn = CONFIG.proof.presignExpiresSeconds;
  const command = new GetObjectCommand({
    Bucket: cfg.bucket,
    Key: key,
  });
  const url = await getSignedUrl(client, command, { expiresIn });
  return { url, expiresIn };
}

/** Optional health probe — never throws; used by /api/health when wired. */
export async function probeS3(): Promise<boolean> {
  const client = getS3Client();
  const cfg = readS3Config();
  if (!client || !cfg) return false;
  try {
    await client.send(new HeadBucketCommand({ Bucket: cfg.bucket }));
    return true;
  } catch {
    return false;
  }
}
