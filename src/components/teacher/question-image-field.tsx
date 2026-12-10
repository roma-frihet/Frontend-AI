"use client";

// 문제 사진 한 장 넣기. 보기에는 사진을 붙이지 않는다(문제 본문에만 한 장).
//
// 파일 고르기, 끌어다 놓기, 붙여넣기로 넣는다. 고르면 바로 줄여서(question-image.ts) 올리고,
// 서버가 준 id를 폼에 돌려준다. 문제를 저장할 때 그 id를 imageId로 보낸다.
//
// 수정은 전체 치환(PUT)이라 imageId를 빠뜨리면 서버가 연결을 끊고 파일까지 지운다.
// 그래서 폼은 처음 받은 imageId를 그대로 들고 있다가 다시 보낸다.

import { useEffect, useRef, useState } from "react";
import { ImagePlus } from "lucide-react";

import { AppButton } from "@/components/app-button";
import { QuestionImage } from "@/components/question-image";
import { ErrorText } from "@/components/states";
import { useUploadQuestionImage } from "@/api/generated";
import { ApiError } from "@/lib/api-fetcher";
import { QuestionImageError, prepareQuestionImage } from "@/lib/question-image";
import { isId } from "@/lib/id";
import { cn } from "cn";

export type QuestionImageValue = { id: number; url: string | null };

const uploadMessage = (caught: unknown) => {
  if (caught instanceof QuestionImageError) return caught.message;
  if (caught instanceof ApiError) {
    if (caught.status === 413) return "사진이 너무 커요. 더 작은 사진을 골라 주세요.";
    if (caught.code === "LS008") return "PNG, JPG, WebP 사진만 넣을 수 있어요.";
    return caught.message;
  }
  return "사진을 올리지 못했어요. 잠시 뒤 다시 시도해 주세요.";
};

export function QuestionImageField({
  value,
  onChange,
  locked = false,
  onUploadingChange,
}: {
  value: QuestionImageValue | null;
  onChange: (value: QuestionImageValue | null) => void;
  /** 학생이 이미 푼 문제는 사진을 바꿀 수 없다 */
  locked?: boolean;
  /** 올리는 동안 문제 저장을 막는다. 저장이 먼저 나가면 사진이 빠진다 */
  onUploadingChange?: (uploading: boolean) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const upload = useUploadQuestionImage();
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const busy = preparing || upload.isPending;
  useEffect(() => onUploadingChange?.(busy), [busy, onUploadingChange]);

  const take = async (file: File | undefined) => {
    if (!file || busy || locked) return;
    setError(null);
    setPreparing(true);
    try {
      const prepared = await prepareQuestionImage(file);
      setPreparing(false);
      const response = await upload.mutateAsync({ data: { file: prepared } });
      const id = response.data.id;
      if (!isId(id)) throw new Error("no id");
      onChange({ id, url: response.data.url ?? null });
    } catch (caught) {
      setError(uploadMessage(caught));
    } finally {
      setPreparing(false);
    }
  };

  const pick = () => input.current?.click();

  return (
    <div
      className="grid gap-2"
      onPaste={(event) => {
        const file = Array.from(event.clipboardData.files).find((item) =>
          item.type.startsWith("image/"),
        );
        if (file) {
          event.preventDefault();
          void take(file);
        }
      }}
    >
      <span className="text-sm font-bold">사진 (선택)</span>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        aria-label="문제 사진 파일"
        onChange={(event) => {
          void take(event.target.files?.[0]);
          event.target.value = "";
        }}
      />

      {value ? (
        <div className="grid gap-2">
          {value.url ? (
            <QuestionImage src={value.url} alt="문제 사진" className="max-w-md" />
          ) : (
            <p className="text-sm text-muted-foreground">사진이 있어요.</p>
          )}
          {locked ? (
            <p className="text-sm text-muted-foreground">
              학생이 이미 푼 문제라 사진은 바꿀 수 없어요.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              <AppButton type="button" variant="outline" className="h-9 px-3" disabled={busy} onClick={pick}>
                {busy ? "올리는 중…" : "다른 사진으로 바꾸기"}
              </AppButton>
              <AppButton
                type="button"
                variant="outline"
                className="h-9 px-3"
                disabled={busy}
                onClick={() => onChange(null)}
              >
                사진 빼기
              </AppButton>
            </div>
          )}
        </div>
      ) : locked ? (
        <p className="text-sm text-muted-foreground">
          학생이 이미 푼 문제라 사진을 넣을 수 없어요.
        </p>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={pick}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            void take(event.dataTransfer.files[0]);
          }}
          className={cn(
            "grid place-items-center gap-1.5 rounded-md border border-dashed px-4 py-6 text-sm text-muted-foreground hover:border-primary hover:text-primary",
            dragging ? "border-primary bg-primary-soft text-primary" : "border-input bg-card",
          )}
        >
          <ImagePlus className="size-6" aria-hidden />
          {busy ? "올리는 중…" : "사진 넣기"}
          {busy ? null : (
            <span className="text-xs">끌어다 놓거나 붙여넣어도 돼요.</span>
          )}
        </button>
      )}

      <ErrorText error={error} />
    </div>
  );
}
