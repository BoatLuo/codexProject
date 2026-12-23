import 'dotenv/config';
import cors from 'cors';
import express from 'express';

const app = express();
const port = Number(process.env.PORT) || 3001;

app.use(cors({ origin: 'http://localhost:5174' }));
app.use(express.json());

app.get('/api/health', (_request, response) => {
  response.json({ status: 'ok', service: 'ai-coding-agent-server' });
});

app.listen(port, () => {
  console.log(`API server listening at http://localhost:${port}`);
});
