import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ["title", "heading", "action-large", "input-phone", "body", "meta", "small", "label"],
      font: ["sans"],
      "font-weight": ["regular", "medium", "semibold", "bold"],
      tracking: ["title"],
      leading: ["body", "tight"],
      spacing: [
        "touch",
        "control",
        "control-large",
        "field",
        "topbar",
        "tabbar",
        "page",
        "gate",
        "dialog",
        "gutter",
        "scene",
        "sprite",
        "shelf-sprite",
      ],
      radius: ["control", "field", "card", "container", "pill"],
      shadow: ["card", "dialog"],
    },
  },
  override: {
    conflictingClassGroups: { "font-size": [] },
  },
});

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
