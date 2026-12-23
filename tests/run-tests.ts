// [BE] tests/run-tests.ts
// Integration test untuk Feature 1 (public jobs, companies, saved jobs).
// Membutuhkan database yang sudah di-seed (`npm run seed`) dan Postgres aktif.
import assert from "node:assert/strict";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, describe, test } from "node:test";
import { createApp } from "../src/app.js";
import {
  EMPLOYMENT_TYPES,
  WORK_MODES,
} from "../src/constants/jobAttributes.js";
import { prisma } from "../src/lib/prisma.js";

type JsonBody = Record<string, any>;
type ApiResponse = { status: number; body: JsonBody };

let server: Server;
let baseUrl = "";

async function request(path: string, init?: RequestInit): Promise<ApiResponse> {
  const response = await fetch(`${baseUrl}${path}`, init);
  let body: JsonBody = {};

  try {
    body = (await response.json()) as JsonBody;
  } catch {
    body = {};
  }

  return { status: response.status, body };
}

function authHeaders(token?: string): Record<string, string> {
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function login(email: string, password: string): Promise<string> {
  const response = await request("/auth/login", {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ email, password }),
  });

  assert.equal(
    response.status,
    200,
    `Login ${email} gagal: ${JSON.stringify(response.body)}`,
  );

  const token = response.body.accessToken;

  assert.equal(typeof token, "string");
  return token as string;
}

function assertChronological(
  items: JsonBody[],
  sort: "newest" | "oldest",
) {
  for (let index = 1; index < items.length; index += 1) {
    const previous = new Date(items[index - 1].createdAt).getTime();
    const current = new Date(items[index].createdAt).getTime();

    if (sort === "newest") {
      assert.ok(previous >= current, "urutan newest melanggar createdAt");
    } else {
      assert.ok(previous <= current, "urutan oldest melanggar createdAt");
    }

    if (previous === current) {
      const previousId = BigInt(items[index - 1].id);
      const currentId = BigInt(items[index].id);

      if (sort === "newest") {
        assert.ok(previousId > currentId, "tie-breaker id newest harus menurun");
      } else {
        assert.ok(previousId < currentId, "tie-breaker id oldest harus menaik");
      }
    }
  }
}

before(async () => {
  const app = createApp();

  await new Promise<void>((resolve) => {
    server = app.listen(0, "127.0.0.1", () => resolve());
  });

  const address = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
    server.closeAllConnections?.();
  });
  await prisma.$disconnect();
});

describe("public jobs API", () => {
  test("GET /jobs mengembalikan daftar aktif terurut waktu publikasi terbaru", async () => {
    const response = await request("/jobs?limit=50");

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);

    const items = response.body.data as JsonBody[];
    const meta = response.body.meta as JsonBody;

    assert.ok(items.length > 0, "seed harus punya lowongan aktif");
    assert.equal(meta.page, 1);
    assert.equal(meta.limit, 50);
    assert.equal(meta.totalItems, items.length);

    for (const job of items) {
      assert.equal(typeof job.id, "string");
      assert.equal(typeof job.title, "string");
      assert.equal(typeof job.company?.name, "string");
      assert.ok(EMPLOYMENT_TYPES.includes(job.employmentType));
      assert.ok(WORK_MODES.includes(job.workMode));
      assert.equal(typeof job.isFeatured, "boolean");
      assert.equal(job.isOpen, true);
      assert.equal(job.distanceKm, null);
    }

    assertChronological(items, "newest");
  });

  test("GET /jobs mendukung pagination dan sort oldest", async () => {
    const page1 = await request("/jobs?limit=5&page=1&sort=oldest");
    const page2 = await request("/jobs?limit=5&page=2&sort=oldest");

    assert.equal(page1.status, 200);
    assert.equal(page2.status, 200);
    assert.ok(page1.body.meta.totalItems > 5);
    assert.equal(page1.body.meta.totalPages, Math.ceil(page1.body.meta.totalItems / 5));
    assert.equal(page2.body.meta.page, 2);
    assert.ok((page1.body.data as JsonBody[]).length <= 5);
    assert.ok((page2.body.data as JsonBody[]).length > 0);

    const page1Ids = new Set(
      (page1.body.data as JsonBody[]).map((job) => job.id),
    );

    for (const job of page2.body.data as JsonBody[]) {
      assert.ok(!page1Ids.has(job.id), "halaman berbeda tidak boleh duplikat");
    }

    assertChronological(page1.body.data as JsonBody[], "oldest");
    assertChronological(page2.body.data as JsonBody[], "oldest");

    const page2Ids = new Set(
      (page2.body.data as JsonBody[]).map((job) => job.id),
    );
    const page3 = await request("/jobs?limit=5&page=3&sort=oldest");

    for (const job of page3.body.data as JsonBody[]) {
      assert.ok(!page2Ids.has(job.id), "halaman 2 dan 3 tidak boleh duplikat");
    }
  });

  test("GET /jobs memfilter category, tipe, mode, keyword, dan tanggal", async () => {
    const all = await request("/jobs?limit=50");
    const sample = (all.body.data as JsonBody[])[0];

    const params = new URLSearchParams({
      limit: "50",
      category: sample.category,
      employmentType: sample.employmentType,
      workMode: sample.workMode,
    });
    const filtered = await request(`/jobs?${params.toString()}`);

    assert.equal(filtered.status, 200);
    assert.ok((filtered.body.data as JsonBody[]).length > 0);

    for (const job of filtered.body.data as JsonBody[]) {
      assert.equal(job.category, sample.category);
      assert.equal(job.employmentType, sample.employmentType);
      assert.equal(job.workMode, sample.workMode);
    }

    const keyword = new URLSearchParams({
      limit: "50",
      keyword: sample.title,
    });
    const searched = await request(`/jobs?${keyword.toString()}`);

    assert.equal(searched.status, 200);
    assert.ok(
      (searched.body.data as JsonBody[]).some((job) => job.id === sample.id),
      "keyword judul harus menemukan lowongan tersebut",
    );

    const posted = await request("/jobs?limit=50&postedWithin=7d");

    assert.equal(posted.status, 200);
    const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;

    for (const job of posted.body.data as JsonBody[]) {
      assert.ok(new Date(job.createdAt).getTime() >= cutoff);
    }
  });

  test("GET /jobs memvalidasi query yang tidak valid", async () => {
    const invalidQueries = [
      "latitude=-6.2",
      "longitude=106.8",
      "category=tidak-ada",
      "employmentType=Freelance",
      "workMode=Drive",
      "sort=bogus",
      "limit=51",
      "postedWithin=custom",
      "postedFrom=21-12-2026",
    ];

    for (const query of invalidQueries) {
      const response = await request(`/jobs?${query}`);

      assert.equal(
        response.status,
        400,
        `query tidak valid harus 400: ${query} -> ${JSON.stringify(response.body)}`,
      );
      assert.equal(typeof response.body.message, "string");
    }
  });

  test("radius menghitung jarak semua lowongan berkoordinat termasuk remote", async () => {
    const all = await request("/jobs?limit=50");
    const allJobs = all.body.data as JsonBody[];
    const remoteJob = allJobs.find(
      (job) =>
        job.workMode === "Remote" &&
        typeof job.latitude === "number" &&
        typeof job.longitude === "number",
    );

    assert.ok(remoteJob, "seed harus punya lowongan remote berkoordinat");

    const params = new URLSearchParams({
      latitude: String(remoteJob.latitude),
      longitude: String(remoteJob.longitude),
      radiusKm: "5",
      sort: "distance",
      limit: "50",
    });
    const nearby = await request(`/jobs?${params.toString()}`);

    assert.equal(nearby.status, 200);

    const items = nearby.body.data as JsonBody[];
    const ids = items.map((job) => job.id);

    assert.ok(ids.includes(remoteJob.id), "lowongan remote harus ikut terhitung");

    for (let index = 0; index < items.length; index += 1) {
      const distance = items[index].distanceKm;

      assert.equal(typeof distance, "number");
      assert.ok(distance >= 0 && distance <= 5);
      if (index > 0) {
        assert.ok(
          items[index - 1].distanceKm <= distance,
          "sort=distance harus non-decreasing",
        );
      }
    }

    assert.ok(
      items.some((job) => job.workMode === "Remote"),
      "hasil radius harus tetap memuat lowongan remote yang berada dalam radius",
    );
  });

  test("koordinat tanpa radius menghitung jarak tanpa membuang lowongan", async () => {
    const plain = await request("/jobs?limit=50");
    const sample = (plain.body.data as JsonBody[])[0];
    const geo = await request(
      `/jobs?limit=50&latitude=${sample.latitude}&longitude=${sample.longitude}`,
    );

    assert.equal(geo.status, 200);
    assert.equal(geo.body.meta.totalItems, plain.body.meta.totalItems);

    for (const job of geo.body.data as JsonBody[]) {
      if (job.latitude !== null && job.longitude !== null) {
        assert.equal(typeof job.distanceKm, "number");
      } else {
        assert.equal(job.distanceKm, null);
      }
    }

    assertChronological(geo.body.data as JsonBody[], "newest");
  });

  test("sort=distance tanpa koordinat jatuh ke urutan newest", async () => {
    const response = await request("/jobs?limit=50&sort=distance");

    assert.equal(response.status, 200);
    assertChronological(response.body.data as JsonBody[], "newest");

    for (const job of response.body.data as JsonBody[]) {
      assert.equal(job.distanceKm, null);
    }
  });

  test("GET /jobs/:id mengembalikan detail dan relatedJobs", async () => {
    const list = await request("/jobs?limit=50");
    const sample = (list.body.data as JsonBody[])[0];
    const detail = await request(`/jobs/${sample.id}`);

    assert.equal(detail.status, 200);
    assert.equal(detail.body.success, true);
    assert.equal(detail.body.data.id, sample.id);
    assert.equal(detail.body.data.company.slug, sample.company.slug);
    assert.equal(detail.body.data.isOpen, true);
    assert.ok(Array.isArray(detail.body.data.relatedJobs));
    assert.ok(detail.body.data.relatedJobs.length <= 4);

    for (const related of detail.body.data.relatedJobs as JsonBody[]) {
      assert.notEqual(related.id, sample.id);
      assert.equal(related.category, sample.category);
    }

    const invalid = await request("/jobs/bukan-angka");
    assert.equal(invalid.status, 400);

    const missing = await request("/jobs/999999999999");
    assert.equal(missing.status, 404);
  });

  test("GET /jobs/stats konsisten dengan daftar dan direktori perusahaan", async () => {
    const [stats, list, companies] = await Promise.all([
      request("/jobs/stats"),
      request("/jobs?limit=1"),
      request("/api/companies?limit=50"),
    ]);

    assert.equal(stats.status, 200);
    const data = stats.body.data as JsonBody;

    assert.equal(data.totalJobs, list.body.meta.totalItems);
    assert.ok(data.totalJobs > 0);
    assert.ok(data.totalCities > 0);

    const categoryTotal = (data.categories as JsonBody[]).reduce(
      (total, category) => total + Number(category.count),
      0,
    );
    assert.equal(categoryTotal, data.totalJobs);

    const companiesWithJobs = (
      companies.body.data as JsonBody[]
    ).filter((company) => company.activeJobCount > 0).length;

    assert.equal(data.totalCompanies, companiesWithJobs);
  });
});

describe("public companies API", () => {
  test("GET /api/companies mengembalikan daftar terurut nama", async () => {
    const response = await request("/api/companies?limit=50");

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);

    const items = response.body.data as JsonBody[];
    assert.ok(items.length > 0);
    assert.equal(response.body.meta.totalItems, items.length);

    for (const company of items) {
      assert.equal(typeof company.id, "string");
      assert.equal(typeof company.name, "string");
      assert.equal(typeof company.slug, "string");
      assert.equal(typeof company.activeJobCount, "number");
      assert.equal(typeof company.rating.reviewCount, "number");
    }

    const names = items.map((company) => company.name as string);
    assert.deepEqual(
      names,
      [...names].sort((a, b) => a.localeCompare(b, "id")),
    );
  });

  test("GET /api/companies mendukung search, city, sort, dan pagination", async () => {
    const all = await request("/api/companies?limit=50");
    const sample = (all.body.data as JsonBody[])[0];

    const searchParams = new URLSearchParams({
      limit: "50",
      search: sample.name,
    });
    const searched = await request(`/api/companies?${searchParams.toString()}`);
    assert.equal(searched.status, 200);
    assert.ok(
      (searched.body.data as JsonBody[]).some(
        (company) => company.id === sample.id,
      ),
    );

    if (sample.city) {
      const cityParams = new URLSearchParams({
        limit: "50",
        city: sample.city,
      });
      const byCity = await request(`/api/companies?${cityParams.toString()}`);

      assert.equal(byCity.status, 200);
      for (const company of byCity.body.data as JsonBody[]) {
        assert.match(company.city ?? "", new RegExp(sample.city, "i"));
      }
    }

    const byJobs = await request("/api/companies?limit=50&sort=jobs");
    const jobCounts = (byJobs.body.data as JsonBody[]).map(
      (company) => company.activeJobCount as number,
    );
    for (let index = 1; index < jobCounts.length; index += 1) {
      assert.ok(jobCounts[index - 1] >= jobCounts[index]);
    }

    const byRating = await request("/api/companies?limit=50&sort=rating");
    const averages = (byRating.body.data as JsonBody[]).map(
      (company) => (company.rating.average as number | null) ?? -1,
    );
    for (let index = 1; index < averages.length; index += 1) {
      assert.ok(averages[index - 1] >= averages[index]);
    }

    const page1 = await request("/api/companies?limit=2&page=1");
    const page2 = await request("/api/companies?limit=2&page=2");

    assert.equal(page1.status, 200);
    assert.equal(page2.status, 200);
    assert.equal(page2.body.meta.page, 2);

    const ids = new Set((page1.body.data as JsonBody[]).map((item) => item.id));
    for (const company of page2.body.data as JsonBody[]) {
      assert.ok(!ids.has(company.id));
    }
  });

  test("GET /api/companies memvalidasi query yang tidak valid", async () => {
    for (const query of ["sort=bogus", "limit=51"]) {
      const response = await request(`/api/companies?${query}`);
      assert.equal(response.status, 400);
    }
  });

  test("GET /api/companies/:slug mengembalikan detail dan review path tersedia", async () => {
    const list = await request("/api/companies?limit=50");
    const sample = (list.body.data as JsonBody[])[0];
    const detail = await request(`/api/companies/${sample.slug}`);

    assert.equal(detail.status, 200);
    assert.equal(detail.body.data.slug, sample.slug);
    assert.equal(typeof detail.body.data.description, "string");
    assert.equal(typeof detail.body.data.rating.reviewCount, "number");
    for (const key of ["average", "culture", "workLife", "facilities", "career"]) {
      const value = detail.body.data.rating[key];
      assert.ok(
        value === null || typeof value === "number",
        `rating.${key} harus number atau null`,
      );
    }

    const jobs = await request(`/jobs?limit=50&company=${sample.slug}`);
    assert.equal(detail.body.data.activeJobCount, jobs.body.meta.totalItems);

    const reviews = await request(`/api/companies/${sample.slug}/reviews`);
    assert.equal(reviews.status, 200, "path review perusahaan harus /api/companies/:slug/reviews");

    const missing = await request("/api/companies/tidak-ada-perusahaan");
    assert.equal(missing.status, 404);
  });
});

describe("saved jobs API", () => {
  test("endpoint simpan lowongan menolak request tanpa login", async () => {
    const list = await request("/jobs?limit=1");
    const jobId = (list.body.data as JsonBody[])[0].id as string;

    const save = await request(`/jobs/${jobId}/save`, { method: "POST" });
    assert.equal(save.status, 401);

    const saved = await request("/me/saved-jobs");
    assert.equal(saved.status, 401);

    const ids = await request("/me/saved-jobs/ids");
    assert.equal(ids.status, 401);
  });

  test("USER dapat save, melihat daftar, dan unsave lowongan", async () => {
    const token = await login("pelamar1@mail.com", "Password123!");
    const headers = authHeaders(token);
    const list = await request("/jobs?limit=50");
    const jobId = (list.body.data as JsonBody[])[0].id as string;

    const before = await request("/me/saved-jobs/ids", { headers });
    assert.equal(before.status, 200);
    const initiallySaved = (before.body.data as string[]).includes(jobId);

    try {
      const save = await request(`/jobs/${jobId}/save`, {
        method: "POST",
        headers,
      });
      assert.equal(save.status, 201);
      assert.equal(save.body.data.saved, true);

      const idsAfterSave = await request("/me/saved-jobs/ids", { headers });
      assert.ok((idsAfterSave.body.data as string[]).includes(jobId));

      const savedList = await request("/me/saved-jobs?limit=50", { headers });
      assert.equal(savedList.status, 200);
      const entry = (savedList.body.data as JsonBody[]).find(
        (job) => job.id === jobId,
      );
      assert.ok(entry, "lowongan tersimpan harus muncul di /me/saved-jobs");
      assert.equal(entry.isOpen, true);
      assert.equal(typeof entry.savedAt, "string");
      assert.equal(typeof entry.company?.name, "string");

      const unsave = await request(`/jobs/${jobId}/save`, {
        method: "DELETE",
        headers,
      });
      assert.equal(unsave.status, 200);
      assert.equal(unsave.body.data.saved, false);

      const idsAfterUnsave = await request("/me/saved-jobs/ids", { headers });
      assert.ok(!(idsAfterUnsave.body.data as string[]).includes(jobId));
    } finally {
      if (initiallySaved) {
        await request(`/jobs/${jobId}/save`, { method: "POST", headers });
      } else {
        await request(`/jobs/${jobId}/save`, { method: "DELETE", headers });
      }
    }
  });

  test("USER dapat memfilter dan mengurutkan lowongan tersimpan", async () => {
    const token = await login("pelamar1@mail.com", "Password123!");
    const headers = authHeaders(token);
    const list = await request("/jobs?limit=50");
    const activeJobs = list.body.data as JsonBody[];

    const before = await request("/me/saved-jobs/ids", { headers });
    const initiallySaved = new Set(before.body.data as string[]);
    const picked = activeJobs
      .filter((job) => !initiallySaved.has(job.id))
      .slice(0, 2);

    assert.equal(picked.length, 2, "butuh dua lowongan aktif untuk diuji");

    try {
      for (const job of picked) {
        const save = await request(`/jobs/${job.id}/save`, {
          method: "POST",
          headers,
        });
        assert.equal(save.status, 201);
      }

      const keyword = new URLSearchParams({
        limit: "50",
        keyword: picked[0].title,
      });
      const searched = await request(
        `/me/saved-jobs?${keyword.toString()}`,
        { headers },
      );
      assert.equal(searched.status, 200);
      const searchedItems = searched.body.data as JsonBody[];
      assert.ok(searchedItems.some((job) => job.id === picked[0].id));
      for (const job of searchedItems) {
        const haystack = `${job.title} ${job.company?.name ?? ""}`.toLowerCase();
        assert.ok(haystack.includes(String(picked[0].title).toLowerCase()));
      }

      const openOnly = await request("/me/saved-jobs?limit=50&status=open", {
        headers,
      });
      assert.equal(openOnly.status, 200);
      for (const job of openOnly.body.data as JsonBody[]) {
        assert.equal(job.isOpen, true);
      }

      const closedOnly = await request("/me/saved-jobs?limit=50&status=closed", {
        headers,
      });
      assert.equal(closedOnly.status, 200);
      for (const job of closedOnly.body.data as JsonBody[]) {
        assert.equal(job.isOpen, false);
      }

      const byDeadline = await request(
        "/me/saved-jobs?limit=50&sort=deadline_asc",
        { headers },
      );
      assert.equal(byDeadline.status, 200);
      const deadlineItems = byDeadline.body.data as JsonBody[];
      for (let index = 1; index < deadlineItems.length; index += 1) {
        assert.ok(
          new Date(deadlineItems[index - 1].deadline).getTime() <=
            new Date(deadlineItems[index].deadline).getTime(),
          "sort deadline_asc harus menaik",
        );
      }

      const bySaved = await request("/me/saved-jobs?limit=50&sort=saved_asc", {
        headers,
      });
      assert.equal(bySaved.status, 200);
      const savedItems = bySaved.body.data as JsonBody[];
      for (let index = 1; index < savedItems.length; index += 1) {
        assert.ok(
          new Date(savedItems[index - 1].savedAt).getTime() <=
            new Date(savedItems[index].savedAt).getTime(),
          "sort saved_asc harus menaik",
        );
      }

      for (const query of ["sort=bogus", "status=bogus", "limit=51"]) {
        const invalid = await request(`/me/saved-jobs?${query}`, { headers });
        assert.equal(invalid.status, 400, `query tidak valid: ${query}`);
      }
    } finally {
      for (const job of picked) {
        await request(`/jobs/${job.id}/save`, { method: "DELETE", headers });
      }
    }
  });

  test("save lowongan memvalidasi id dan role", async () => {
    const token = await login("pelamar1@mail.com", "Password123!");
    const headers = authHeaders(token);

    const invalid = await request("/jobs/bukan-angka/save", {
      method: "POST",
      headers,
    });
    assert.equal(invalid.status, 400);

    const missing = await request("/jobs/999999999999/save", {
      method: "POST",
      headers,
    });
    assert.equal(missing.status, 404);

    const developerToken = await login(
      "developer@hirehub.id",
      "Developer123!",
    );
    const list = await request("/jobs?limit=1");
    const jobId = (list.body.data as JsonBody[])[0].id as string;
    const forbidden = await request(`/jobs/${jobId}/save`, {
      method: "POST",
      headers: authHeaders(developerToken),
    });
    assert.equal(forbidden.status, 403);
  });
});
