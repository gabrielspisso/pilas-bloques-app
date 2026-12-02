/**
 * The read-only copy of the site (see site-rips/): it is built with VITE_STATIC_DUMP=1 and, instead of asking a
 * server, reads the JSON files of the dump that were generated beside it.
 */
export const isStaticDump = (): boolean => process.env.VITE_STATIC_DUMP === '1'

/** Message key shown when something that needs a server is attempted. */
export const READ_ONLY_MESSAGE_KEY = 'staticDump.readOnly'

/** Address of a dump file, relative to where the site is published (the hash router never changes the path). */
export const dumpUrl = (path: string): string => new URL(`dump/${path}`, document.baseURI).toString()

export type DumpMeta = { schema: 1, generatedAt: string, appCommit: string, challenges: number }

/** When and from which version the copy was made, or null if the file cannot be read. */
export const loadDumpMeta = (): Promise<DumpMeta | null> =>
    fetch(dumpUrl('meta.json')).then(response => response.ok ? response.json() : null).catch(() => null)
