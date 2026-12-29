// Settings for your own copy, read from a file named .env that is never committed.
try { process.loadEnvFile('.env'); } catch { } // no such file: everything keeps its default
/** COUNT_VISITS=true keeps private daily totals of visits and finished videos. Off by default. */
export const countVisits = process.env.COUNT_VISITS === 'true';
