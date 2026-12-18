import type { Section, Collection, SearchEngine } from '../../shared/collection.ts';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { cli } from '../messages.ts';
import { importData } from './import.ts';
import { backupCollection } from './backup.ts';

type Settings = { version: number; password_hash: string | null };
type BoardRow = { id: string; name: string; private: number; layout: string } & (
  | { link_id: null }
  | {
      link_id: string;
      link_name: string;
      url: string;
      description: string;
      shared: number;
      link_private: number;
    }
);
export type Store = ReturnType<typeof openStore>;
export function openStore(directory: string, importFile?: string | null) {
  fs.mkdirSync(directory, { mode: 0o700, recursive: true });
  const filename = path.join(directory, 'sites.sqlite');
  const db = new DatabaseSync(filename);
  fs.chmodSync(filename, 0o600);
  db.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;');

  function transaction<T>(fn: () => T, write = true) {
    db.exec(write ? 'BEGIN IMMEDIATE' : 'BEGIN');
    try {
      const result = fn();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  function replaceRows(data: Collection) {
    db.exec('DELETE FROM sections; DELETE FROM engines;');
    const saveSection = db.prepare(
      'INSERT INTO sections (id, name, private, pos, layout) VALUES (?, ?, ?, ?, ?)',
    );
    const saveLink = db.prepare(
      'INSERT INTO links (id, section_id, name, url, description, pos, shared, private) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    );
    const saveEngine = db.prepare('INSERT INTO engines (id, name, url, pos) VALUES (?, ?, ?, ?)');
    data.sections.forEach((s, i) => {
      saveSection.run(s.id, s.name, Number(s.private), i, s.layout ?? 'cards');
      s.links.forEach((link, j) =>
        saveLink.run(
          link.id,
          s.id,
          link.name,
          link.url,
          link.desc ?? '',
          j,
          Number(s.private && link.shared === true),
          Number(link.private === true),
        ),
      );
    });
    data.searchEngines.forEach((e, i) => saveEngine.run(e.id, e.name, e.url, i));
  }

  try {
    transaction(() => {
      const schema = db.prepare('PRAGMA user_version').get()?.user_version;
      const migrations = [
        'schema.sql',
        '002-link-sharing.sql',
        '003-link-privacy.sql',
        '004-section-layout.sql',
      ];
      if (typeof schema !== 'number' || schema < 0 || schema > migrations.length)
        throw new Error(cli.schema);
      for (const file of migrations.slice(schema))
        db.exec(fs.readFileSync(new URL(file, import.meta.url), 'utf8'));
      if (schema === 0) replaceRows(importData(importFile));
    });
  } catch (error) {
    db.close();
    throw error;
  }

  const settings = () =>
    db.prepare('SELECT version, password_hash FROM settings WHERE id = 1').get() as Settings;

  // Filter links in the join so a public heading survives even when every link
  // is hidden. Private headings require at least one visible link.
  const selectBoard = db.prepare(`
    SELECT s.id, s.name, s.private, s.layout, l.id AS link_id, l.name AS link_name,
           l.url, l.description, l.shared, l.private AS link_private
    FROM sections AS s
    LEFT JOIN links AS l ON l.section_id = s.id
      AND (:admin = 1 OR (l.private = 0 AND (s.private = 0 OR l.shared = 1)))
    WHERE :admin = 1 OR s.private = 0 OR l.id IS NOT NULL
    ORDER BY s.pos, l.pos
  `);
  const selectEngines = db.prepare('SELECT id, name, url FROM engines ORDER BY pos');

  function read(admin = false) {
    return transaction(() => {
      const { version, password_hash } = settings();
      const sections = new Map<string, Section>();
      for (const row of selectBoard.iterate({ admin: Number(admin) }) as Iterable<BoardRow>) {
        if (!sections.has(row.id)) {
          sections.set(row.id, {
            id: row.id,
            name: row.name,
            private: admin && Boolean(row.private),
            ...(row.layout === 'articles' ? { layout: row.layout } : {}),
            links: [],
          });
        }
        if (row.link_id !== null)
          sections.get(row.id)!.links.push({
            id: row.link_id,
            name: row.link_name,
            url: row.url,
            desc: row.description,
            ...(admin && row.shared ? { shared: true } : {}),
            ...(admin && row.link_private ? { private: true } : {}),
          });
      }
      return {
        version,
        needsSetup: !password_hash,
        sections: Array.from(sections.values()),
        searchEngines: selectEngines.all().map(({ id, name, url }): SearchEngine => ({
          id: String(id),
          name: String(name),
          url: String(url),
        })),
      };
    }, false);
  }
  // A full-board write and its version check are one atomic operation.
  function save(data: Collection, version: number) {
    return transaction(() => {
      const result = db
        .prepare('UPDATE settings SET version = version + 1 WHERE id = 1 AND version = ?')
        .run(version);
      if (!result.changes) return false;
      replaceRows(data);
      return true;
    });
  }
  function setPassword(previous: string | null, next: string) {
    return transaction(() => {
      const result = db
        .prepare('UPDATE settings SET password_hash = ? WHERE id = 1 AND password_hash IS ?')
        .run(next, previous);
      if (!result.changes) return false;
      db.exec('DELETE FROM sessions');
      return true;
    });
  }

  return {
    read,
    save,
    setPassword,
    backup: (now?: Date) => backupCollection(directory, read, now),
    passwordHash: () => settings().password_hash,
    sessionExpiry(digest: string) {
      return db
        .prepare('SELECT expires_at FROM sessions WHERE digest = ? AND expires_at > ?')
        .get(digest, Date.now())?.expires_at as number | undefined;
    },
    addSession(digest: string, expiry: number) {
      db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(Date.now());
      db.prepare('INSERT INTO sessions (digest, expires_at) VALUES (?, ?)').run(digest, expiry);
    },
    logout: (digest: string) => db.prepare('DELETE FROM sessions WHERE digest = ?').run(digest),
    close: () => db.close(),
  };
}
