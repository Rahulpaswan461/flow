/** Plain text with `backtick` spans rendered as inline code. No other markup. */
export function InlineText({ text }: { text: string }) {
  const parts = text.split(/(`[^`]+`)/g);
  return (
    <>
      {parts.map((part, i) =>
        part.startsWith("`") && part.endsWith("`") && part.length > 2 ? (
          <code key={i} className="rounded bg-zinc-100 px-1 font-mono text-[0.92em] text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
            {part.slice(1, -1)}
          </code>
        ) : (
          part
        ),
      )}
    </>
  );
}
