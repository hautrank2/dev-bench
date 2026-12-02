import { z } from "zod";

/** GitHub repository that publishes HauBench releases. */
export const releaseRepository = "hautrank2/hau-bench";
export const releasesPage = `https://github.com/${releaseRepository}/releases`;

export const versionSchema = z.string().regex(/^\d+\.\d+\.\d+$/);

/** A release whose notes contain this marker must be installed to keep using the app. */
export const requiredMarker = /\[required\]/i;

export type ReleaseInfo = {
  version: string;
  name: string;
  notes: string;
  publishedAt?: string;
  required: boolean;
};

export type UpdatePhase =
  | "idle"
  | "checking"
  | "latest"
  | "available"
  | "downloading"
  | "ready"
  | "error";

export type UpdateStatus = {
  current: string;
  phase: UpdatePhase;
  /** Newest release above the current version. */
  latest?: ReleaseInfo;
  /** A newer release is marked [required]. */
  required: boolean;
  /** Download percentage while downloading. */
  progress?: number;
  error?: string;
  /** Downloading and installing inside the app (packaged Windows build). */
  canInstall: boolean;
  checkedAt?: string;
};

/** Compares x.y.z versions; prerelease suffixes are ignored. */
export const compareVersions = (a: string, b: string) => {
  const parts = (value: string) =>
    value
      .replace(/^v/, "")
      .split("-")[0]
      .split(".")
      .map((part) => Number.parseInt(part, 10) || 0);
  const left = parts(a);
  const right = parts(b);
  for (let index = 0; index < 3; index += 1) {
    const difference = (left[index] ?? 0) - (right[index] ?? 0);
    if (difference) return Math.sign(difference);
  }
  return 0;
};

/** Newer releases than `current`, newest first, and whether one is required. */
export const pendingUpdate = (releases: ReleaseInfo[], current: string) => {
  const newer = releases
    .filter((release) => compareVersions(release.version, current) > 0)
    .sort((a, b) => compareVersions(b.version, a.version));
  return {
    latest: newer[0],
    required: newer.some((release) => release.required),
  };
};

const githubReleaseSchema = z.object({
  tag_name: z.string(),
  name: z.string().nullable(),
  body: z.string().nullable(),
  draft: z.boolean(),
  prerelease: z.boolean(),
  published_at: z.string().nullable(),
});

export const parseReleases = (payload: unknown): ReleaseInfo[] =>
  z
    .array(githubReleaseSchema)
    .parse(payload)
    .filter((release) => !release.draft && !release.prerelease)
    .flatMap((release) => {
      const version = release.tag_name.replace(/^v/, "");
      if (!versionSchema.safeParse(version).success) return [];
      const body = release.body ?? "";
      return [
        {
          version,
          name: release.name || `v${version}`,
          notes: body.replace(requiredMarker, "").trim(),
          publishedAt: release.published_at ?? undefined,
          required: requiredMarker.test(body),
        },
      ];
    });
