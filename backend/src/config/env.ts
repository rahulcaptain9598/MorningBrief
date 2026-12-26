import path from 'path';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

export const env = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl:
    process.env.DATABASE_URL ||
    'postgresql://mini_brief_user:mini_brief_password@localhost:5432/mini_brief',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
};
