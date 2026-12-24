/** The website's config reads import.meta.env; web-security.test.ts imports a few of its plain functions. */
interface ImportMeta { env: Record<string, string | undefined> }
