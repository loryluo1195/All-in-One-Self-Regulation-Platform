import { httpServerHandler } from 'cloudflare:node';
import app from '../server';

// The static Vite build is served by Workers Assets. Only /api/* reaches Express.
app.listen(3000);

export default httpServerHandler({ port: 3000 });
