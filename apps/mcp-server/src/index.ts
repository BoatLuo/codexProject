import { McpServer } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import * as z from 'zod/v4';

const handle = serveStdio(() => {
  const server = new McpServer({ name: 'ai-coding-agent', version: '0.1.0' });
  server.registerTool('get_project_info', {
    description: '获取当前 AI Agent 项目的基本信息。',
    inputSchema: z.object({}),
  }, async () => ({
    content: [{
      type: 'text',
      text: JSON.stringify({
        name: 'AI Coding Agent',
        frontend: 'React',
        backend: 'Express',
        language: 'TypeScript',
        buildTool: 'Vite',
      }),
    }],
  }));
  return server;
});

console.error('AI Coding Agent MCP server listening on stdio');
process.once('SIGINT', () => { void handle.close(); });
process.once('SIGTERM', () => { void handle.close(); });
