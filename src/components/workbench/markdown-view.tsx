import type { ReactNode } from "react";

export function MarkdownView({ markdown }: { markdown: string }) {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks: { key: string; node: ReactNode }[] = [];
  let paragraph: string[] = [];
  let list: string[] = [];

  function flushParagraph() {
    if (!paragraph.length) return;
    const text = paragraph.join(" ");
    blocks.push({
      key: `p-${blocks.length}-${text.slice(0, 24)}`,
      node: <p className="font-sans text-sm leading-6">{text}</p>,
    });
    paragraph = [];
  }

  function flushList() {
    if (!list.length) return;
    const items = list;
    blocks.push({
      key: `ul-${blocks.length}-${items[0]?.slice(0, 24)}`,
      node: (
        <ul className="list-disc space-y-1 pl-5 font-sans text-sm leading-6">
          {items.map((item, index) => (
            <li key={`${index}-${item}`}>{item}</li>
          ))}
        </ul>
      ),
    });
    list = [];
  }

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      flushParagraph();
      flushList();
      continue;
    }
    const heading = line.match(/^(#{1,3})\s+(.*)$/);
    if (heading) {
      flushParagraph();
      flushList();
      const level = heading[1].length;
      const text = heading[2];
      blocks.push({
        key: `h-${blocks.length}-${text}`,
        node:
          level === 1 ? (
            <h2 className="font-display text-2xl leading-tight">{text}</h2>
          ) : (
            <h3 className="font-display text-xl leading-tight">{text}</h3>
          ),
      });
      continue;
    }
    if (line.startsWith("- ")) {
      flushParagraph();
      list.push(line.slice(2));
      continue;
    }
    flushList();
    paragraph.push(line);
  }
  flushParagraph();
  flushList();

  return <div className="space-y-4">{blocks.map((block) => <div key={block.key}>{block.node}</div>)}</div>;
}
