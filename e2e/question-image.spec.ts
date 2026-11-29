// 문제 사진. 문제 본문에만 한 장 붙인다.
//
// - 올리기 전에 브라우저에서 줄여 WebP로 다시 저장한다(교실 회선을 30명이 나눠 쓴다).
// - 수정은 전체 치환(PUT)이라 imageId를 빠뜨리면 서버가 사진 파일까지 지운다. 그대로 다시 보내야 한다.
// - 사진 주소는 시간이 지나면 열리지 않는다. 깨지면 문제를 다시 받아 새 주소로 그린다.

import { deflateSync } from "node:zlib";

import { expect, test, type Page, type Request } from "@playwright/test";

import { TEACHER_QUESTIONS, mockApi, mockSupabaseAuth, signInAsTeacher, teacherStubs } from "./fixtures";

const IMAGE_URL = "https://images.test/question.png";

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buffer: Buffer) => {
  let c = 0xffffffff;
  for (const byte of buffer) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type: string, data: Buffer) => {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
};

/** 한 가지 색으로 칠한 PNG. 휴대폰 사진처럼 큰 그림을 흉내 낸다. */
const makePng = (width: number, height: number) => {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // 8비트
  header[9] = 2; // RGB
  const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(width * 3, 0x80)]);
  const raw = Buffer.concat(Array.from({ length: height }, () => row));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
};

const SMALL_PNG = makePng(4, 3);

const serveImages = (page: Page) =>
  page.route("https://images.test/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: SMALL_PNG }),
  );

const watch = (page: Page, method: string, path: string) => {
  const requests: Request[] = [];
  page.on("request", (request) => {
    if (request.method() === method && new URL(request.url()).pathname === path) {
      requests.push(request);
    }
  });
  return requests;
};

test("새 문제에 사진을 넣으면 줄여서 올리고 그 사진으로 저장한다", async ({ page }) => {
  await mockSupabaseAuth(page, "teacher");
  await mockApi(
    page,
    teacherStubs({ "/api/v1/teacher/question-images": { id: 55, url: IMAGE_URL } }),
  );
  await serveImages(page);
  const uploads = watch(page, "POST", "/api/v1/teacher/question-images");
  const saves = watch(page, "POST", "/api/v1/teacher/courses/2/lessons/2/questions");

  await signInAsTeacher(page);
  await page.goto("/teacher/prepare");
  await page.getByRole("button", { name: /2차시/ }).click();

  await page.getByLabel("문제 사진 파일").setInputFiles({
    name: "phone.png",
    mimeType: "image/png",
    buffer: makePng(3000, 1500),
  });

  await expect(page.getByRole("img", { name: "문제 사진" })).toBeVisible();
  await expect(page.getByRole("button", { name: "사진 빼기" })).toBeVisible();

  // 원본 PNG가 아니라 다시 저장한 WebP가 나간다.
  expect(uploads).toHaveLength(1);
  const body = uploads[0].postDataBuffer()!.toString("latin1");
  expect(body).toContain("Content-Type: image/webp");
  expect(body).not.toContain("phone.png");

  // 그림만 있는 문제도 저장할 수 있다.
  await page.getByLabel("보기 1").fill("3");
  await page.getByLabel("보기 2").fill("4");
  await page.getByRole("button", { name: "문제 추가" }).click();

  await expect.poll(() => saves.length).toBe(1);
  expect(saves[0].postDataJSON()).toMatchObject({ content: null, imageId: 55 });
});

test("올릴 수 없는 파일이면 이유를 알려 주고 저장 값에 넣지 않는다", async ({ page }) => {
  await mockSupabaseAuth(page, "teacher");
  await mockApi(page, teacherStubs());
  await signInAsTeacher(page);
  await page.goto("/teacher/prepare");
  await page.getByRole("button", { name: /2차시/ }).click();

  await page.getByLabel("문제 사진 파일").setInputFiles({
    name: "note.png",
    mimeType: "image/png",
    buffer: Buffer.from("사진이 아니에요"),
  });

  await expect(
    page.getByRole("alert").filter({ hasText: "열 수 없는 파일이에요. PNG, JPG, WebP 사진을 골라 주세요." }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: /사진 넣기/ })).toBeVisible();
});

test("사진이 있는 문제를 수정하면 사진을 그대로 두고, 빼면 지운다", async ({ page }) => {
  await mockSupabaseAuth(page, "teacher");
  await mockApi(
    page,
    teacherStubs({
      "/api/v1/teacher/courses/2/lessons/1/questions": [
        { ...TEACHER_QUESTIONS[0], imageId: 77, imageUrl: IMAGE_URL },
      ],
      "/api/v1/teacher/questions/102": { ...TEACHER_QUESTIONS[0], imageId: 77 },
    }),
  );
  await serveImages(page);
  const puts = watch(page, "PUT", "/api/v1/teacher/questions/102");

  await signInAsTeacher(page);
  await page.goto("/teacher/prepare");
  await expect(page.getByRole("img", { name: "1번 문제 사진" })).toBeVisible();

  await page.getByRole("button", { name: "1번 문제 수정" }).click();
  await page.getByRole("button", { name: "수정 저장" }).click();
  await expect.poll(() => puts.length).toBe(1);
  expect(puts[0].postDataJSON()).toMatchObject({ imageId: 77 });

  await page.getByRole("button", { name: "1번 문제 수정" }).click();
  await page.getByRole("button", { name: "사진 빼기" }).click();
  await page.getByRole("button", { name: "수정 저장" }).click();
  await expect.poll(() => puts.length).toBe(2);
  expect(puts[1].postDataJSON()).toMatchObject({ imageId: null });
});

test("사진 주소가 지나 깨지면 문제를 다시 받아 새 주소로 그린다", async ({ page }) => {
  await mockSupabaseAuth(page, "teacher");
  await mockApi(page, teacherStubs());
  // 처음 받은 주소는 이미 지났고, 다시 받으면 새 주소가 온다.
  let reads = 0;
  await page.route("**/api/v1/teacher/courses/2/lessons/1/questions", (route) => {
    reads += 1;
    return route.fulfill({
      contentType: "application/json",
      body: JSON.stringify([
        { ...TEACHER_QUESTIONS[0], imageId: 77, imageUrl: `https://images.test/q.png?token=${reads}` },
      ]),
    });
  });
  await page.route("https://images.test/**", (route) =>
    new URL(route.request().url()).searchParams.get("token") === "1"
      ? route.fulfill({ status: 400 })
      : route.fulfill({ status: 200, contentType: "image/png", body: SMALL_PNG }),
  );

  await signInAsTeacher(page);
  await page.goto("/teacher/prepare");

  await expect.poll(() => reads).toBe(2);
  await expect(page.getByRole("img", { name: "1번 문제 사진" })).toHaveAttribute(
    "src",
    /token=2/,
  );
  await expect(page.getByText("사진을 불러오지 못했어요.")).toHaveCount(0);
});
