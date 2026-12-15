import { preferredLocale, type Locale } from '../shared/locale.ts';

// Terminal messages use the host locale. HTTP requests choose their language independently.
const systemLanguage =
  process.env.LC_ALL ||
  process.env.LC_MESSAGES ||
  process.env.LANG ||
  Intl.DateTimeFormat().resolvedOptions().locale;
export const terminalLocale = preferredLocale([systemLanguage.split('.')[0].replaceAll('_', '-')]);

const en = {
  title: 'Sites',
  build: 'Run npm run build to build the frontend first.',
  port: 'PORT must be an integer between 1 and 65535.',
  origin: 'SITE_ORIGIN must be an HTTPS origin such as https://example.com.',
  directory: 'SQLite data directory',
  devDirectory: 'Development data directory',
  setup: 'Read the one-time code from this file to set the admin password',
  backupFailed: 'Backup failed',
  schema: 'Unsupported database version.',
  symlink: 'Cannot package a symbolic link',
  exportFailed: 'Source export failed.',
  exported: (count: number, path: string) => `Exported ${count} files to ${path}`,
};

const messages: Record<Locale, typeof en> = {
  en,
  'zh-CN': {
    title: '网址导航',
    build: '请先运行 npm run build 构建前端',
    port: 'PORT 应为 1 到 65535 之间的整数',
    origin: 'SITE_ORIGIN 必须为 HTTPS 来源，例如 https://example.com',
    directory: 'SQLite 数据目录',
    devDirectory: '开发数据目录',
    setup: '首次设置管理员密码时，请从此文件读取一次性设置码',
    backupFailed: '备份失败',
    schema: '数据库版本不兼容',
    symlink: '不打包符号链接',
    exportFailed: '打包失败',
    exported: (count, path) => `已导出 ${count} 个文件到 ${path}`,
  },
};
export const cli = messages[terminalLocale];
