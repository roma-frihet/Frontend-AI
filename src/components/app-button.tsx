// shadcn Button을 목업 치수에 맞춰 감싼다.
// shadcn 기본 버튼은 h-8(32px)인데 목업은 44px에 radius 12px이다.
// components/ui는 직접 고치지 않고 여기서 감싸 쓴다.

import Link from "next/link";

import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "cn";

// 학생 화면(그림책 테마)의 버튼. 두꺼운 아랫면이 있어 누르면 내려앉는다.
const STORYBOOK_BUTTON =
  "storybook:h-12 storybook:border-2 storybook:border-border storybook:font-display storybook:text-lg storybook:shadow-button storybook:focus-visible:border-ring storybook:focus-visible:ring-ring storybook:active:translate-y-1 storybook:active:shadow-none";

type AppButtonProps = React.ComponentProps<typeof Button> & {
  /** 가로 전체를 채운다 (목업의 .btn.block) */
  block?: boolean;
};

export function AppButton({
  className,
  block = false,
  variant = "default",
  ...props
}: AppButtonProps) {
  return (
    <Button
      variant={variant}
      className={cn(
        "h-11 rounded-md px-5 text-base",
        STORYBOOK_BUTTON,
        variant === "default" && "font-bold hover:bg-primary-deep storybook:hover:bg-primary",
        variant === "outline" && "font-medium hover:bg-secondary storybook:bg-card",
        block && "w-full",
        className,
      )}
      {...props}
    />
  );
}

/** AppButton과 같은 치수의 링크. 이동하는 동작에 쓴다(button 안에 a를 넣지 않는다). */
export function AppLinkButton({
  className,
  ...props
}: React.ComponentProps<typeof Link>) {
  return (
    <Link
      className={cn(
        buttonVariants(),
        "h-11 w-fit rounded-md px-5 text-base font-bold hover:bg-primary-deep storybook:hover:bg-primary",
        STORYBOOK_BUTTON,
        className,
      )}
      {...props}
    />
  );
}
