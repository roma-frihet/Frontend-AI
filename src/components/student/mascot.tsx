// 마스코트 "봄이"와 풀밭 배경. 모두 장식이라 화면 읽기 도구에는 읽히지 않는다.

import Image from "next/image";

import { cn } from "cn";

/** 봄이. 크기는 className의 너비로 정한다. */
export function Mascot({ className }: { className?: string }) {
  return (
    <Image
      src="/mascot/bomi-wave.webp"
      alt=""
      width={706}
      height={762}
      sizes="14rem"
      priority
      className={cn("pointer-events-none h-auto select-none", className)}
    />
  );
}

/** 봄이의 말풍선. 꼬리는 봄이가 있는 오른쪽을 향한다. */
export function MascotBubble({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "relative w-fit rounded-md border-2 border-border bg-card px-4 py-2 font-display text-lg text-card-foreground",
        className,
      )}
    >
      {children}
      <span className="absolute top-1/2 -right-2 size-3.5 -translate-y-1/2 rotate-45 border-t-2 border-r-2 border-border bg-card" />
    </span>
  );
}

/** 부모(relative)를 채우는 풀밭. */
export function Meadow({ className }: { className?: string }) {
  return (
    <Image
      src="/mascot/meadow-day.webp"
      alt=""
      fill
      sizes="100vw"
      priority
      className={cn("pointer-events-none object-cover object-bottom select-none", className)}
    />
  );
}

/** 카드 바로 위에서 한마디 건네는 봄이. 아래 카드에 발이 닿도록 간격을 줄인다. */
export function MascotSays({ children }: { children: React.ReactNode }) {
  return (
    <div className="-mb-gap flex items-center justify-end gap-4 pr-4">
      <MascotBubble>{children}</MascotBubble>
      <Mascot className="w-24" />
    </div>
  );
}
