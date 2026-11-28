import { config as envConfig } from 'dotenv';

// Runs before any test module loads: point the whole process at the dedicated test
// database. dotenv never overrides an existing variable, so later load-env imports keep
// this value.
envConfig();
process.env.POSTGRES_DB = `${process.env.POSTGRES_DB ?? 'geek'}_test`;
