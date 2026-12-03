"use client";

import { SunMoon } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const themeOptions = ["light", "dark", "system"] as const;

export function ThemeMenuItems() {
  const { setTheme, theme } = useTheme();

  return (
    <DropdownMenuRadioGroup
      onValueChange={setTheme}
      value={theme ?? "system"}
    >
      {themeOptions.map((option) => (
        <DropdownMenuRadioItem
          className="capitalize"
          key={option}
          value={option}
        >
          {option}
        </DropdownMenuRadioItem>
      ))}
    </DropdownMenuRadioGroup>
  );
}

export function ThemeToggle() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button aria-label="Change color theme" size="icon" variant="outline">
          <SunMoon aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        <ThemeMenuItems />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
