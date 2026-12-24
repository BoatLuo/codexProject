import { readFile as readUtf8File, stat } from 'node:fs/promises';
import { resolve } from 'node:path';

const MAX_FILE_BYTES = 1024 * 1024;

export async function readFile(relativePath: string): Promise<string> {
  const root = process.env.AGENT_WORKSPACE_ROOT;
  if (!root?.trim()) {
    throw new Error('未配置 AGENT_WORKSPACE_ROOT。');
  }
  if (!relativePath.trim()) {
    throw new Error('文件路径不能为空。');
  }

  const target = resolve(root, relativePath);
  try {
    const info = await stat(target);
    console.log(`读取文件: ${target}, 大小: ${info.size} 字节`);
    if (!info.isFile()) throw new Error('目标不是普通文件。');
    if (info.size > MAX_FILE_BYTES) throw new Error('文件大小超过 1MB。');

    const content = await readUtf8File(target);
    console.log(`读取文件内容: ${content.length} 字节`);
    if (content.byteLength > MAX_FILE_BYTES) throw new Error('文件大小超过 1MB。');
    return content.toString('utf8');
  } catch (error: unknown) {
    console.error(`读取文件时出错: ${target}`);
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'ENOENT') {
      throw new Error('文件不存在。');
    }
    throw error;
  }
}
