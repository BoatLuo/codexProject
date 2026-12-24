import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ChatCompletionMessageFunctionToolCall } from 'openai/resources/chat/completions';
import { runAgent } from '../src/agent/loop.js';
import { createAgentRegistry, ToolRegistry } from '../src/tools/registry.js';

const initial = [{ role: 'user' as const, content: '介绍项目' }];
const call = (id: string, name = 'get_project_info'): ChatCompletionMessageFunctionToolCall => ({
  id, type: 'function', function: { name, arguments: '{}' },
});

test('直接返回模型答案', async () => {
  const result = await runAgent(initial, async () => ({ content: '你好' }), createAgentRegistry());
  assert.equal(result.status, 'completed');
  assert.equal(result.answer, '你好');
  assert.equal(result.iterations, 1);
});

test('执行工具后继续调用模型并保留消息', async () => {
  let round = 0;
  const result = await runAgent(initial, async (messages) => {
    if (round++ === 0) return { content: null, tool_calls: [call('call_1')] };
    assert.deepEqual(messages[1], { role: 'assistant', content: null, tool_calls: [call('call_1')] });
    assert.equal(messages[2].role, 'tool');
    if (messages[2].role === 'tool') {
      assert.equal(messages[2].tool_call_id, 'call_1');
      assert.match(String(messages[2].content), /Express/);
    }
    return { content: '项目使用 Express' };
  }, createAgentRegistry());
  assert.equal(result.iterations, 2);
  assert.equal(result.status, 'completed');
});

test('多个工具结果分别关联调用 ID', async () => {
  let round = 0;
  const result = await runAgent(initial, async (messages) => {
    if (round++ === 0) return { content: null, tool_calls: [call('a'), call('b')] };
    assert.deepEqual(messages.filter(m => m.role === 'tool').map(m => m.tool_call_id), ['a', 'b']);
    return { content: '完成' };
  }, createAgentRegistry());
  assert.equal(result.status, 'completed');
});

test('工具失败后返回错误并继续', async () => {
  const registry = new ToolRegistry();
  registry.register({ type: 'function', function: { name: 'failing', parameters: { type: 'object' } } }, async () => {
    throw new Error('模拟执行失败');
  });
  let round = 0;
  const result = await runAgent(initial, async (messages) => {
    if (round++ === 0) return { content: null, tool_calls: [call('bad', 'failing')] };
    const tool = messages.find(m => m.role === 'tool');
    assert.ok(tool && tool.role === 'tool');
    assert.equal(tool.tool_call_id, 'bad');
    assert.match(String(tool.content), /模拟执行失败/);
    return { content: '无法调用' };
  }, registry);
  assert.equal(result.status, 'completed');
});

test('达到最大轮数时终止', async () => {
  const result = await runAgent(initial, async () => ({ content: null, tool_calls: [call('again')] }), createAgentRegistry(), 2);
  assert.equal(result.status, 'max_iterations');
  assert.equal(result.iterations, 2);
  assert.equal(result.answer, null);
});
