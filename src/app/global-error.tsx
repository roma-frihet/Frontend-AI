"use client";

// 맨 바깥 레이아웃에서 오류가 났을 때. 레이아웃을 대신하므로 html과 스타일을 직접 갖춘다.

import "./globals.css";
import { AppButton } from "@/components/app-button";
import { Panel } from "@/components/surface";

export default function GlobalError() {
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <title>다시봄</title>
        <main className="flex flex-1 justify-center px-4 pt-16 pb-16">
          <Panel size="lg" className="h-fit w-full max-w-xl gap-6">
            <div className="grid gap-1">
              <h1 className="text-2xl font-extrabold text-foreground">화면을 불러오지 못했어요</h1>
              <p className="text-muted-foreground">
                다시 시도해 주세요. 계속 안 되면 처음 화면으로 가 주세요.
              </p>
            </div>
            <div className="grid gap-2">
              <AppButton block onClick={() => window.location.reload()}>
                다시 시도
              </AppButton>
              <AppButton
                block
                variant="outline"
                // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- 라우터를 쓸 수 없다
                onClick={() => window.location.assign("/")}
              >
                처음 화면으로
              </AppButton>
            </div>
          </Panel>
        </main>
      </body>
    </html>
  );
}
