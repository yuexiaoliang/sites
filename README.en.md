# Sites

[简体中文](README.md) · English

Sites is a self-hosted bookmark homepage for one editor and many readers. Organize links into sections, share individual links or whole sections with visitors and keep the rest private.

The web app uses Vue 3, TypeScript and Vite. The server runs TypeScript directly on Node.js and stores data in its built-in SQLite database.

![Admin view with site cards, two columns of saved articles, a private Figma link and only the reading list shared in Project resources](docs/preview.en.png)

## Choose a language

Sites supports English and Simplified Chinese. On your first visit, Sites picks the first supported language in your browser preferences and falls back to English. Anyone can use the globe in the top right to switch languages. Your browser remembers your choice. Section names, links and notes stay as written.

## Run locally

Install Node.js 24 and npm, then run these commands in the project directory.

```sh
npm ci
npm run build
npm start
```

Open [Sites](http://127.0.0.1:38471/) and choose **Set password**. The startup log shows the path to the file containing your one-time setup code. By default, this is `.local/setup-code.txt`. Copy the code into the form and choose an admin password of at least 12 characters. Sites deletes the code file once setup succeeds.

A new database starts empty. You can [save an article](#save-articles) right away or create a section and add a link. On subsequent starts, run `npm start`. After updating the source, reinstall dependencies, rebuild and restart.

## Control access

New sections are **private**. When you sign in, a lock marks private sections and links hidden from visitors. Public items have no badge. A private section with shared links is labeled **Private by default**.

- **Keep one link private.** In a public section, open a link’s **···** menu and choose **Make this link private**. You can also check this option when adding or editing a link. Visitors still see the section name and other public links. The link and its note stay private when you move it or change section visibility. To share it again, choose **Make this link public** and confirm.
- **Share one link.** Open a link’s **···** menu in a private section and choose **Share this link**. Review the section name, link title, URL and note, then choose **Make public**. Visitors see the link and note under the original section name. You can also check **Share this link** when creating or editing a bookmark.
- **Stop sharing.** Choose **Stop sharing** in the link’s **···** menu. A private section disappears from the visitor view once you stop sharing its last shared link. Moving a shared link between private sections keeps it public. Sites asks before exposing a previously hidden section name.
- **Share a section.** Open the section’s **···** menu, uncheck **Private section** and save. Visitors see the section name, links and notes except for links marked private. This clears individual sharing settings. Making the section private again hides every link in it.
- Visitors can always see search engine names and URLs. Keep secrets out of search templates.
- Choose **Sign out** to see the visitor view. Choose **Edit** to sign back in. If nothing is public, use **Admin sign-in** on the homepage.
- Sessions last seven days. Use **Change password** in the footer to change your password and sign out other devices. Five failed attempts within ten minutes temporarily block sign-in.

## Search and organize

Google and Bing are included by default. As an admin, choose **Manage search engines** in the search dropdown to add a custom engine.

| Action                        | How                                                                                                                        |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Search the web                | Enter a query and press Enter.                                                                                             |
| Filter bookmarks              | Type `/` followed by a name, URL or note. Press Enter to open the first match.                                             |
| Switch search modes           | Use ↑ or ↓ in the search box, or swipe across the search engine icon on a phone.                                           |
| Open a link with the keyboard | Press Ctrl twice, then type the letters shown on the link. Press Esc to cancel.                                            |
| Reorder links or sections     | Sign in and drag a handle. On a phone, press and hold it first. You can also focus the handle and use the arrow keys.      |
| Move several links            | Choose **Select**, mark links and choose a destination. Sites asks for confirmation if moving links will make them public. |
| Undo                          | Choose **Undo** or press Ctrl / Cmd + Z. The current page keeps up to 30 changes.                                          |

### Save articles

Sign in and choose **Save article** (**Article** on the mobile toolbar). Enter the title and URL. If you have no article list yet, saving creates a private section named **Saved articles**.

Articles appear in two columns on wide screens and one on narrow screens. Use the note as a custom title or leave it blank to show the original. Titles longer than two lines end with an ellipsis. On a computer, hover over the title to read it in full.

Only the domain appears below the title. Click either to open the article. You can still search and edit the original title and full URL. The same [sharing rules](#control-access) apply.

When creating or editing a section, choose **Article list** or **Site cards** under **Layout**. Switching layouts keeps the bookmarks intact.

## Save and restore

Sites saves changes automatically. If another editor saves first, the server rejects the outdated version. Make a copy of your unsaved changes before choosing **Reload** to load the latest version.

| Path                             | Contents                                                                                                                           |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `.local/sites.sqlite`            | Bookmarks, search engines, password hash and session digests                                                                       |
| `.local/backups/YYYY-MM-DD.json` | Bookmarks, section and link visibility, and search engines. Passwords and sessions are excluded.                                   |
| `data.json`                      | Optional import file read when the default database is first created. Sections with no visibility setting are imported as private. |

Sites checks for a daily backup at startup, once an hour and before writes. It keeps the last 14 backups by UTC date. Both the database and the backups contain private data and are stored unencrypted. Restrict access to the data folder and keep a separate copy in a safe place.

To restore a backup, use a new, empty directory so your current database stays intact. Replace the date below with an actual backup date.

```sh
DATA_DIR="$PWD/.local/restore" IMPORT_FILE="$PWD/.local/backups/YYYY-MM-DD.json" PORT=38472 npm start
```

Open the [restored copy](http://127.0.0.1:38472/), set a password using the code in the new directory and verify the contents.

## Configuration

| Variable      | Default                                                                  | Purpose                                                                                                                                                |
| ------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `PORT`        | `38471`                                                                  | Local listening port                                                                                                                                   |
| `DATA_DIR`    | `.local` in the project directory                                        | Database, backups and setup code. A new custom directory starts empty unless you specify an import file.                                               |
| `IMPORT_FILE` | Project-root `data.json` if present and using the default data directory | Optional file to import when creating the database. Ignored for existing databases.                                                                    |
| `SITE_ORIGIN` | Local loopback                                                           | For an HTTPS reverse proxy on the same machine, use an origin such as `https://bookmarks.example.org` with no path. Preserve the original Host header. |

The server binds to `127.0.0.1`. Before enabling a reverse proxy, set the admin password and review public sections. Proxy only the application port. Keep the project root and data directory outside any public file server.

## Development

Run `npm run dev` for live reload at [localhost](http://localhost:5173/). Development uses a separate `.local/dev` directory by default. Install Chromium with `npx playwright install chromium`, then run `npm run check` for formatting, linting, type checks, the production build and tests. Tests use temporary databases.

See the [contributing guide in Chinese](CONTRIBUTING.md) for the project structure, translations and source export.

## License

Sites uses the [MIT License](LICENSE). Keep the copyright and permission notice when distributing copies or substantial portions of the software.
