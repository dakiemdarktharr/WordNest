import { useEffect, useRef } from 'react';
import type { Deck } from '@/lib/learning';
type Context = {
  registerTool: (
    tool: {
      name: string;
      description: string;
      inputSchema: object;
      annotations: object;
      execute: (input: unknown) => unknown;
    },
    options: { signal: AbortSignal },
  ) => void | Promise<void>;
};
/** Optional browser API: lets an assistant list decks or open the import
 * dialog. Neither tool sends a file anywhere or creates a deck. */
export function usePageTools(decks: Deck[], openImport: () => void) {
  const latest = useRef({ decks, openImport });
  useEffect(() => {
    latest.current = { decks, openImport };
  }, [decks, openImport]);
  useEffect(() => {
    const context = (document as Document & { modelContext?: Context })
      .modelContext;
    if (!context) return;
    const controller = new AbortController();
    const tools = [
      {
        name: 'wordnest_list_library',
        description:
          'Read locally imported deck titles and question counts. Does not upload files.',
        annotations: { readOnlyHint: true, untrustedContentHint: true },
        run: (): unknown =>
          latest.current.decks.map((d) => ({
            id: d.id,
            title: d.title,
            count: d.questions.length,
          })),
      },
      {
        name: 'wordnest_open_txt_import',
        description:
          'Open the TXT import dialog. This only starts the flow and does not create a deck.',
        annotations: { readOnlyHint: false, untrustedContentHint: false },
        run: async (): Promise<unknown> => {
          latest.current.openImport();
          await new Promise<void>((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
          );
          return { status: 'import_dialog_open' };
        },
      },
    ];
    for (const { run, ...tool } of tools) {
      try {
        void Promise.resolve(
          context.registerTool(
            {
              ...tool,
              inputSchema: {
                type: 'object',
                properties: {},
                additionalProperties: false,
              },
              execute(input) {
                if (
                  !input ||
                  typeof input !== 'object' ||
                  Array.isArray(input) ||
                  Object.keys(input).length
                )
                  throw new Error('Expected an empty object.');
                return run();
              },
            },
            { signal: controller.signal },
          ),
        ).catch(() => {});
      } catch {
        /* Optional browser API. */
      }
    }
    return () => controller.abort();
  }, []);
}
