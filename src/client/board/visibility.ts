import type { Link, Section } from '../../shared/collection.ts';

export function visitorCanSee(section: Section, link: Link) {
  return !section.private || link.shared === true;
}

export function sharedCount(section: Section) {
  return section.links.filter((link) => link.shared).length;
}

// Undo can restore a deleted public link, a share, or a previously visible section name.
export function revealsContent(current: Section[], restored: Section[]) {
  const visible = new Set<string>();
  for (const section of current) {
    if (!section.private) visible.add(section.id);
    for (const link of section.links) {
      if (visitorCanSee(section, link)) {
        visible.add(section.id);
        visible.add(link.id);
      }
    }
  }
  return restored.some(
    (section) =>
      (!section.private && !visible.has(section.id)) ||
      section.links.some(
        (link) =>
          visitorCanSee(section, link) && (!visible.has(section.id) || !visible.has(link.id)),
      ),
  );
}
