// 문제 사진을 올리기 전에 브라우저에서 줄인다.
//
// - 수업 중에는 한 반 30명이 같은 사진을 한꺼번에 받는다. 교실 회선 하나를 나눠 쓰므로
//   휴대폰 원본(3~8MB)을 그대로 보내면 사진이 늦게 뜨고, 그동안에도 제한 시간이 줄어든다.
// - 다시 그려서 저장하므로 사진에 붙은 위치 정보(EXIF)도 빠진다. 서버도 한 번 더 지우지만
//   브라우저를 거쳐 올리는 사진은 여기서 먼저 지운다.
// - Vercel을 거쳐 서버로 가므로 요청 본문 한도(약 4.5MB)보다 작아야 한다.
//
// 그릴 수 있는 사진이면 형식을 가리지 않는다(사파리의 HEIC 포함). 결과는 WebP이고,
// WebP로 저장하지 못하는 브라우저에서는 JPEG다.

export const MAX_IMAGE_EDGE = 2000;
/** 줄인 뒤에도 이보다 크면 올리지 않는다. 서버 한도(5MB)와 Vercel 한도 아래로 둔다. */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
/** 원본을 열어 보기 전에 거르는 크기. 너무 큰 파일은 기기 메모리를 먹는다. */
export const MAX_SOURCE_BYTES = 30 * 1024 * 1024;
const QUALITY = 0.85;

export class QuestionImageError extends Error {}

const toBlob = (canvas: HTMLCanvasElement, type: string) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, QUALITY));

/** 긴 변이 MAX_IMAGE_EDGE를 넘지 않는 크기. 작은 사진은 키우지 않는다. */
export const fitSize = (width: number, height: number, max = MAX_IMAGE_EDGE) => {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
};

export async function prepareQuestionImage(file: File): Promise<File> {
  if (file.size > MAX_SOURCE_BYTES) {
    throw new QuestionImageError("사진이 너무 커요. 30MB보다 작은 사진을 골라 주세요.");
  }

  let bitmap: ImageBitmap;
  try {
    // 휴대폰 사진의 회전 정보는 그릴 때 반영된다(from-image가 기본값이다).
    bitmap = await createImageBitmap(file);
  } catch {
    throw new QuestionImageError("열 수 없는 파일이에요. PNG, JPG, WebP 사진을 골라 주세요.");
  }

  const { width, height } = fitSize(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    throw new QuestionImageError("사진을 준비하지 못했어요. 다시 시도해 주세요.");
  }
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  // 지원하지 않는 형식을 달라고 하면 브라우저는 조용히 PNG를 준다. 그래서 type을 확인한다.
  let blob = await toBlob(canvas, "image/webp");
  let extension = "webp";
  if (!blob || blob.type !== "image/webp") {
    // JPEG에는 투명이 없어 검게 칠해진다. 흰 바탕을 먼저 깐다.
    context.globalCompositeOperation = "destination-over";
    context.fillStyle = "white";
    context.fillRect(0, 0, width, height);
    blob = await toBlob(canvas, "image/jpeg");
    extension = "jpg";
  }

  if (!blob) throw new QuestionImageError("사진을 준비하지 못했어요. 다시 시도해 주세요.");
  if (blob.size > MAX_UPLOAD_BYTES) {
    throw new QuestionImageError("사진이 너무 커요. 더 단순한 사진으로 골라 주세요.");
  }

  return new File([blob], `question.${extension}`, { type: blob.type });
}
