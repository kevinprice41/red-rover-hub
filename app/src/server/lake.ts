import { mkdir, readdir, readFile, rename, writeFile, link, unlink } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
import path from "node:path";
import {
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { loadSettings, usesS3, type Settings } from "./config.js";

export type LakeObject = {
  key: string;
  body: string;
  versionId: string;
  etag?: string;
  bucket: string;
};

export type Lake = {
  listKeys(prefix: string): Promise<string[]>;
  get(key: string, versionId?: string): Promise<LakeObject | null>;
  put(key: string, body: string, expected?: string | null): Promise<string>;
  ping(): Promise<boolean>;
};

function hash(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

class FilesystemLake implements Lake {
  constructor(private root: string, private snapshots: boolean) {}

  async listKeys(prefix: string): Promise<string[]> {
    const keys: string[] = [];
    const walk = async (dir: string) => {
      let entries;
      try {
        entries = await readdir(dir, { withFileTypes: true });
      } catch {
        return;
      }
      for (const entry of entries) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          await walk(full);
          continue;
        }
        const rel = path.relative(this.root, full).split(path.sep).join("/");
        if (rel.startsWith(prefix)) keys.push(rel);
      }
    };
    await walk(path.join(this.root, prefix.endsWith("/") ? prefix : path.dirname(prefix)));
    return keys.sort();
  }

  async get(key: string, versionId?: string): Promise<LakeObject | null> {
    const base = path.join(this.root, ".hydration", "blobs", hash(key));
    if (versionId && versionId !== "local" && !/^sha256:[a-f0-9]{64}$/.test(versionId)) return null;
    const pinned = versionId && versionId !== "local";
    const file = pinned ? path.join(base, versionId.slice(7)) : path.join(this.root, key);
    try {
      const body = await readFile(file, "utf8");
      const digest = hash(body);
      if (this.snapshots && !pinned && !key.startsWith("documentation/projections/")) {
        await mkdir(base, { recursive: true });
        try {
          await writeFile(path.join(base, digest), body, { flag: "wx" });
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
        }
      }
      return { key, body, versionId: "sha256:" + digest, etag: digest, bucket: "local" };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
  }

  async put(key: string, body: string, expected?: string | null): Promise<string> {
    const full = path.join(this.root, key);
    await mkdir(path.dirname(full), { recursive: true });
    const current = await this.get(key);
    if (expected !== undefined && (current?.etag ?? null) !== expected) throw new Error("Concurrent write to " + key);
    if (current?.body === body) return current.versionId;
    const tmp = path.join(path.dirname(full), ".hydration-" + randomUUID());
    await writeFile(tmp, body);
    if (expected === null) {
      try { await link(tmp, full); } finally { await unlink(tmp); }
    } else {
      await rename(tmp, full);
    }
    return "sha256:" + hash(body);
  }

  async ping(): Promise<boolean> {
    try {
      await readdir(this.root);
      return true;
    } catch {
      return false;
    }
  }
}

function s3Client(): S3Client {
  const endpoint = process.env.AWS_ENDPOINT_URL || process.env.S3_ENDPOINT_URL || "";
  if (!endpoint) return new S3Client({});
  return new S3Client({
    endpoint,
    forcePathStyle: true,
    region: process.env.AWS_DEFAULT_REGION || process.env.AWS_REGION || "us-east-1",
  });
}

class S3Lake implements Lake {
  private client = s3Client();
  private foundationBucket: string;
  private productBucket: string;

  constructor(settings: Settings) {
    this.foundationBucket = settings.foundationBucket || settings.productBucket;
    this.productBucket = settings.productBucket || settings.foundationBucket;
  }

  private bucketFor(key: string): string {
    return key.startsWith("documentation/products/") ? this.productBucket : this.foundationBucket;
  }

  async listKeys(prefix: string): Promise<string[]> {
    const bucket = this.bucketFor(prefix);
    const keys: string[] = [];
    let token: string | undefined;
    do {
      const response = await this.client.send(
        new ListObjectsV2Command({
          Bucket: bucket,
          Prefix: prefix,
          ContinuationToken: token,
        }),
      );
      for (const item of response.Contents || []) {
        if (item.Key) keys.push(item.Key);
      }
      token = response.IsTruncated ? response.NextContinuationToken : undefined;
    } while (token);
    return keys;
  }

  async get(key: string, versionId?: string): Promise<LakeObject | null> {
    try {
      const response = await this.client.send(
        new GetObjectCommand({
          Bucket: this.bucketFor(key),
          Key: key,
          VersionId: versionId,
        }),
      );
      const body = await response.Body?.transformToString("utf8");
      if (body == null) return null;
      return {
        key,
        body,
        versionId: response.VersionId || "null",
        etag: response.ETag,
        bucket: this.bucketFor(key),
      };
    } catch (error) {
      const code = (error as { name?: string }).name;
      if (code === "NoSuchKey" || code === "NotFound") return null;
      throw error;
    }
  }

  async put(key: string, body: string, expected?: string | null): Promise<string> {
    const response = await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucketFor(key),
        Key: key,
        Body: body,
        IfNoneMatch: expected === null ? "*" : undefined,
        IfMatch: expected ?? undefined,
        ContentType: key.endsWith(".json") ? "application/json" : "text/markdown; charset=utf-8",
      }),
    );
    return response.VersionId || "null";
  }

  async ping(): Promise<boolean> {
    try {
      await this.listKeys("documentation/");
      return true;
    } catch {
      return false;
    }
  }
}

export function openLake(settings = loadSettings(), snapshots = true): Lake {
  return usesS3(settings) ? new S3Lake(settings) : new FilesystemLake(settings.lakeRoot, snapshots);
}

export async function readJson<T>(lake: Lake, key: string): Promise<T | null> {
  const object = await lake.get(key);
  if (!object) return null;
  return JSON.parse(object.body) as T;
}
