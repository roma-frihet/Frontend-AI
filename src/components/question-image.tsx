"use client";

// 문제 사진 보여 주기. 문제 사진은 모두 이걸로 그린다.
//
// - 사진 주소는 서버가 준 서명 주소라 정해진 시간이 지나면 열리지 않는다.
//   이미 떠 있는 사진은 그대로 남지만, 새로 그려야 할 때 주소가 지났으면 깨진다.
//   깨지면 onBroken으로 알려 주고, 부르는 쪽이 문제를 다시 받아 새 주소를 넘긴다.
// - 사진이 늦게 뜨면 아래 보기가 밀려 잘못 누를 수 있다. 다 뜨기 전에는 자리를 잡아 둔다.
// - 투명한 그림도 또렷하게 보이도록 흰 바탕(--image-backdrop)을 깐다.
// - onZoom을 넘기면 다 뜬 사진을 눌러 크게 볼 수 있다. 문제 풀이에서만 쓴다.
// - 서명 주소는 Next 이미지 최적화를 거치지 않는다(unoptimized).

import { useCallback, useRef, useState } from "react";
import Image from "next/image";

import { LOADING_TEXT } from "@/components/states";
import { cn } from "cn";

const SIZES = {
  /** 문제 화면. 화면 너비에 맞추고 너무 길면 높이를 줄인다 */
  full: { box: "w-full", image: "max-h-96 w-full", placeholder: "aspect-video w-full", width: 1600, height: 900 },
  /** 목록·표의 작은 사진 */
  thumb: { box: "w-40", image: "max-h-28 w-40", placeholder: "aspect-video w-40", width: 320, height: 180 },
} as const;

const MAX_REFRESH = 2;

/**
 * 사진이 깨졌을 때 문제를 다시 받는 콜백. 파일이 정말 없을 때 끝없이 다시 받지 않게 횟수를 둔다.
 * 반환값을 QuestionImage의 onBroken에 넘긴다.
 */
export function useImageRefresh(refetch: () => unknown) {
  const count = useRef(0);
  return useCallback(() => {
    if (count.current >= MAX_REFRESH) return;
    count.current += 1;
    void refetch();
  }, [refetch]);
}

export function QuestionImage({
  src,
  alt,
  size = "full",
  onBroken,
  onZoom,
  className,
}: {
  src: string;
  alt: string;
  size?: keyof typeof SIZES;
  onBroken?: () => void;
  /** 사진을 눌렀을 때. 화면에 떠 있는 사진을 넘긴다. */
  onZoom?: (image: HTMLImageElement) => void;
  className?: string;
}) {
  // 주소가 바뀌면 처음부터 다시 그린다.
  return (
    <ImageFrame
      key={src}
      src={src}
      alt={alt}
      size={size}
      onBroken={onBroken}
      onZoom={onZoom}
      className={className}
    />
  );
}

function ImageFrame({
  src,
  alt,
  size,
  onBroken,
  onZoom,
  className,
}: {
  src: string;
  alt: string;
  size: keyof typeof SIZES;
  onBroken?: () => void;
  onZoom?: (image: HTMLImageElement) => void;
  className?: string;
}) {
  const [state, setState] = useState<"loading" | "ready" | "broken">("loading");
  const imageRef = useRef<HTMLImageElement>(null);
  const look = SIZES[size];

  return (
    <div className={cn("relative", look.box, className)}>
      {state === "ready" ? null : (
        <div
          role={state === "loading" ? "status" : undefined}
          className={cn(
            "grid place-items-center rounded-md border border-border bg-secondary text-sm text-muted-foreground",
            look.placeholder,
            state === "loading" ? "absolute inset-0 h-full" : null,
          )}
        >
          {state === "loading" ? LOADING_TEXT : "사진을 불러오지 못했어요."}
        </div>
      )}
      {state === "broken" ? null : (
        <Image
          ref={imageRef}
          src={src}
          alt={alt}
          width={look.width}
          height={look.height}
          unoptimized
          loading={size === "thumb" ? "lazy" : "eager"}
          onLoad={() => setState("ready")}
          onError={() => {
            setState("broken");
            onBroken?.();
          }}
          className={cn(
            "h-auto rounded-md border border-border bg-image-backdrop object-contain",
            look.image,
            state === "loading" ? "aspect-video opacity-0" : null,
          )}
        />
      )}
      {onZoom && state === "ready" ? (
        <button
          type="button"
          aria-label={`${alt} 크게 보기`}
          onClick={() => {
            if (imageRef.current) onZoom(imageRef.current);
          }}
          className="absolute inset-0 cursor-zoom-in rounded-md"
        >
          <span className="absolute right-2 bottom-2 rounded-full bg-foreground/80 px-2.5 py-1 text-xs font-bold text-background">
            크게 보기
          </span>
        </button>
      ) : null}
    </div>
  );
}
