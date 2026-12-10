"use client";

// 목록 위의 이름 찾기. 글자를 칠 때마다 부르지 않고 찾기를 누르면(엔터) 부른다.

import { useState } from "react";
import { Search } from "lucide-react";

import { AppButton } from "@/components/app-button";
import { AppInput } from "@/components/app-field";

export function SearchBox({
  label,
  placeholder,
  initial = "",
  onSearch,
}: {
  label: string;
  placeholder: string;
  initial?: string;
  onSearch: (keyword: string) => void;
}) {
  const [value, setValue] = useState(initial);

  return (
    <form
      role="search"
      className="flex min-w-0 flex-1 gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        onSearch(value.trim());
      }}
    >
      <div className="relative min-w-0 flex-1">
        <Search
          className="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <AppInput
          type="search"
          className="pl-10"
          aria-label={label}
          placeholder={placeholder}
          maxLength={100}
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
      </div>
      <AppButton type="submit" variant="outline">
        찾기
      </AppButton>
    </form>
  );
}
