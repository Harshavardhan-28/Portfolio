import type { BlockInput } from "@/lib/admin/types";

// Converts between the stored write-up (string[] with "## " / "> " prefixes,
// parsed by lib/collection.ts) and the block editor's typed blocks.

export function toBlockInputs(lines: string[]): BlockInput[] {
  return lines.map((line, i): BlockInput => {
    const id = `b${i}`;
    if (line.startsWith("## ")) return { id, kind: "h", text: line.slice(3) };
    if (line.startsWith("> ")) return { id, kind: "q", text: line.slice(2) };
    return { id, kind: "p", text: line };
  });
}

export function fromBlockInputs(blocks: BlockInput[]): string[] {
  return blocks.map((b) => (b.kind === "h" ? `## ${b.text}` : b.kind === "q" ? `> ${b.text}` : b.text));
}
