import { createApp } from './app';
import { env } from './config/env';

const app = createApp();

app.listen(env.port, () => {
  console.log(`[server] Mini Morning Brief API running on port ${env.port}`);
});
