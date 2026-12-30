"use client";

// 문제 사진 크게 보기. 사진이 있던 자리에서 커지고, 닫으면 그 자리로 돌아간다.
// 크게 보는 동안에도 시간은 흐르므로 남은 시간을 위에 함께 보인다.
// 확대를 막지 않는 화면이라 커진 사진도 두 손가락으로 더 키울 수 있다.

import { useLayoutEffect, useRef } from "react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { X } from "lucide-react";

import { STUDENT_SCOPE } from "@/components/student/student-scope";
import { prefersReducedMotion } from "@/lib/reduced-motion";

const OPEN_MS = 300;
const CLOSE_MS = 200;

export function PhotoZoom({
  photo,
  open,
  onClose,
  timerSlot,
}: {
  /** 화면에 이미 떠 있는 사진. 주소가 지났을 수 있어 새로 받지 않고 이것을 쓴다. */
  photo: HTMLImageElement | null;
  open: boolean;
  onClose: () => void;
  /** 남은 시간을 그려 넣을 자리 */
  timerSlot: (element: HTMLElement | null) => void;
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={(next) => (next ? undefined : onClose())}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop
          className={`${STUDENT_SCOPE} fixed inset-0 z-50 bg-st-ink/90 transition-opacity duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none`}
        />
        {/* 사진이나 바깥 어디를 눌러도 닫힌다. */}
        <DialogPrimitive.Popup
          onClick={onClose}
          className={`${STUDENT_SCOPE} fixed inset-0 z-50 mx-auto flex max-w-st-col cursor-zoom-out flex-col gap-3 p-3 transition-opacity duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none`}
        >
          <DialogPrimitive.Title className="sr-only">문제 사진 크게 보기</DialogPrimitive.Title>
          <div className="flex items-center gap-2">
            <div
              ref={timerSlot}
              className="min-w-0 flex-1 rounded-st-option bg-white px-3.5 py-2.5"
            />
            <DialogPrimitive.Close
              aria-label="닫기"
              className="flex size-11 shrink-0 items-center justify-center rounded-full bg-white text-st-ink-muted"
            >
              <X className="size-5" aria-hidden />
            </DialogPrimitive.Close>
          </div>
          <div className="@container-size flex min-h-0 flex-1 items-center justify-center">
            {photo ? <BigPhoto photo={photo} open={open} /> : null}
          </div>
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function BigPhoto({ photo, open }: { photo: HTMLImageElement; open: boolean }) {
  const ref = useRef<HTMLImageElement>(null);

  useLayoutEffect(() => {
    const big = ref.current;
    const from = big && placeOf(photo, big);
    if (!from || prefersReducedMotion()) return;
    const animation = open
      ? big.animate([{ transform: from }, { transform: "none" }], {
          duration: OPEN_MS,
          easing: "cubic-bezier(.2,.9,.3,1)",
        })
      : big.animate([{ transform: "none" }, { transform: from }], {
          duration: CLOSE_MS,
          easing: "ease-in",
          fill: "forwards",
        });
    return () => animation.cancel();
  }, [photo, open]);

  const { naturalWidth: width, naturalHeight: height } = photo;
  return (
    // 이미 받아 둔 사진이라 Next 이미지로 다시 다루지 않는다.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={ref}
      src={photo.currentSrc}
      alt="문제 사진"
      className="max-h-full max-w-full rounded-md bg-image-backdrop"
      // 작은 사진도 자리에 꽉 차게, 비율을 지키며 키운다.
      style={{
        width: `min(100cqw, 100cqh * ${width / height})`,
        aspectRatio: `${width} / ${height}`,
      }}
    />
  );
}

/** 문제 속 사진이 그려진 자리로 큰 사진을 옮기는 transform. 사진이 사라졌으면 없다. */
function placeOf(photo: HTMLImageElement, big: HTMLImageElement) {
  const small = photo.getBoundingClientRect();
  const large = big.getBoundingClientRect();
  if (!small.width || !large.width) return null;
  // 세로로 긴 사진은 칸보다 좁게 그려진다.
  const drawn = Math.min(small.width, (small.height * photo.naturalWidth) / photo.naturalHeight);
  const x = small.left + small.width / 2 - (large.left + large.width / 2);
  const y = small.top + small.height / 2 - (large.top + large.height / 2);
  return `translate(${x}px, ${y}px) scale(${drawn / large.width})`;
}
