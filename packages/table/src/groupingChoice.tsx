/* Where a grouping is chosen and where it is named.

   The column menu offers every groupable column and every group key; pressing
   one adds a level, pressing it again takes the level away, and at three levels
   the others wait. The table toolbar carries one tag for the whole grouping -
   "Grouped by Line › Customer" - so that the order of the levels shows. A
   fixed grouping has neither. */

import { Menu, MenuItem, MenuSeparator, Tag, TagGroup, useWording } from "@umriss-ui/core";
import { useRef } from "react";
import type { HookSnapshot, Registry } from "./registry";
import { MOST_LEVELS } from "./model/grouping";
import { cx } from "./cx";
import styles from "./Table.module.css";

const labelOf = (registry: Registry, hook: HookSnapshot, id: string): string =>
  registry.groupingEntries(hook.rows).find((e) => e.spec.id === id)?.spec.label ?? id;

/** The grouping section of the column menu. */
export function GroupingChoice({ registry, hook }: { registry: Registry; hook: HookSnapshot }) {
  const wording = useWording();
  const entries = registry.groupingEntries(hook.rows);
  if (!registry.tableGroupable || entries.length === 0) return null;
  const { grouping, setGrouping } = hook.publicSnapshot;
  return (
    <section className={styles.groupingChoice} aria-label={wording.grouping}>
      <h3 className={styles.groupingHeading}>{wording.grouping}</h3>
      <div className={styles.groupingOptions}>
        {entries.map((entry) => {
          const { id, label } = entry.spec;
          const level = grouping.indexOf(id);
          const active = level !== -1;
          return (
            <button
              key={id}
              type="button"
              className={styles.groupingOption}
              aria-label={wording.groupBy(label)}
              aria-pressed={active}
              disabled={!active && grouping.length >= MOST_LEVELS}
              onClick={() => setGrouping(active ? grouping.filter((g) => g !== id) : [...grouping, id])}
            >
              {active && (
                <span className={styles.groupingLevel} aria-hidden="true">
                  {level + 1}
                </span>
              )}
              {label}
            </button>
          );
        })}
      </div>
    </section>
  );
}

/** Unfold all and fold all, where the column menu has no grouping to offer: in
    a table with tree rows - tree rows and grouping both build levels - for its
    branches, and in one with a fixed grouping, which has no tag, for its
    groups. */
export function FoldChoice({ registry, hook }: { registry: Registry; hook: HookSnapshot }) {
  const wording = useWording();
  const snapshot = hook.publicSnapshot;
  if (!registry.tree && (registry.tableGroupable || snapshot.grouping.length === 0)) return null;
  return (
    <div className={cx(styles.groupingChoice, styles.groupingOptions)}>
      <button type="button" className={styles.groupingOption} onClick={registry.tree ? snapshot.unfoldAllBranches : snapshot.unfoldAllGroups}>
        {wording.unfoldAll}
      </button>
      <button type="button" className={styles.groupingOption} onClick={registry.tree ? snapshot.foldAllBranches : snapshot.foldAllGroups}>
        {wording.foldAll}
      </button>
    </div>
  );
}

/** The grouping's tag in the table toolbar while the table is grouped. */
export function GroupingTag({ registry, hook }: { registry: Registry; hook: HookSnapshot }) {
  const wording = useWording();
  const snapshot = hook.publicSnapshot;
  const { grouping } = snapshot;
  const tag = useRef<HTMLSpanElement>(null);
  if (!registry.tableGroupable || grouping.length === 0) return null;
  const labels = grouping.map((id) => labelOf(registry, hook, id));
  const removeLevel = (id: string) => {
    if (grouping.length > 1) return snapshot.setGrouping(grouping.filter((g) => g !== id));
    /* The last level takes the tag with its menu: removed by the tag's own cross, which hands the focus on. */
    tag.current?.focus();
    tag.current?.querySelector<HTMLButtonElement>(":scope > button")?.click();
  };
  return (
    /* In a tag group, as the conditions stand: the tag is one stop, its button
       the thing one tabs to, and the ring stands on the tag. */
    <TagGroup data-table-tool aria-label={wording.groupedBy} className={styles.groupingTag}>
      <Tag ref={tag} onRemove={() => snapshot.setGrouping([])} removeLabel={wording.removeGrouping}>
        <Menu
          trigger={
            <button type="button" className={cx(styles.conditionButton, styles.groupingTrigger)}>
              <span className={styles.groupingPrefix}>{wording.groupedBy}</span>
              {labels.map((label, i) => (
                <span key={grouping[i]} className={styles.groupingPath}>
                  {i > 0 && (
                    <span className={styles.groupingSeparator} aria-hidden="true">
                      ›
                    </span>
                  )}
                  {label}
                </span>
              ))}
            </button>
          }
        >
          {grouping.map((id, i) => (
            <MenuItem key={id} onSelect={() => removeLevel(id)}>
              {wording.removeGroupingLevel(labels[i]!)}
            </MenuItem>
          ))}
          <MenuSeparator />
          <MenuItem onSelect={snapshot.unfoldAllGroups}>{wording.unfoldAll}</MenuItem>
          <MenuItem onSelect={snapshot.foldAllGroups}>{wording.foldAll}</MenuItem>
        </Menu>
      </Tag>
    </TagGroup>
  );
}
