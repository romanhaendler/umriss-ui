import { createContext, useContext, useId, useLayoutEffect, useState } from "react";
import type { HTMLAttributes, ReactNode } from "react";
import { cx } from "../../lib/cx";
import type { RefProp } from "../../lib/refProp";
import styles from "./Card.module.css";
import { useWording } from "../../lib/language";

interface CardContextValue {
  collapsible: boolean;
  collapsed: boolean;
  toggle: () => void;
  /** The ids of the bodies the fold key controls. */
  bodyIds: string[];
  addBody: (id: string) => () => void;
}

const CardContext = /* @__PURE__ */ createContext<CardContextValue | null>(null);

/* ------------------------------------------------------------------ */
/* Card                                                                */
/* ------------------------------------------------------------------ */

/** The props of `Card`. */
export interface CardProps extends HTMLAttributes<HTMLElement>, RefProp<HTMLElement> {
  /** Allows collapsing and expanding the body through the header. */
  collapsible?: boolean;
  /** Initial state of the collapse mechanism; afterwards it belongs to the
      card. Only effective together with `collapsible`. */
  defaultCollapsed?: boolean;
  /** Controlled: whether the body is folded away - for a card folded from
      outside, or one whose state is kept in an address. Only effective
      together with `collapsible`. */
  collapsed?: boolean;
  /** Reports the wish of the header's button. Controlled, the card folds only
      once `collapsed` follows; uncontrolled it is merely a message. */
  onCollapsedChange?: (collapsed: boolean) => void;
}

/** A surface that groups content under a head: `CardHeader` and `CardBody`
    inside a `section`. With `collapsible` the header gets a key that folds the
    body away. */
export function Card({
  ref,
  collapsible = false,
  defaultCollapsed = false,
  collapsed: collapsedProp,
  onCollapsedChange,
  className,
  children,
  ...rest
}: CardProps) {
  const [ownCollapsed, setOwnCollapsed] = useState(defaultCollapsed);
  const controlled = collapsedProp !== undefined;
  const collapsed = controlled ? collapsedProp : ownCollapsed;
  const toggle = () => {
    if (!controlled) setOwnCollapsed(!collapsed);
    onCollapsedChange?.(!collapsed);
  };
  const [bodyIds, setBodyIds] = useState<string[]>([]);
  const [addBody] = useState(() => (id: string) => {
    setBodyIds((ids) => [...ids, id]);
    return () => setBodyIds((ids) => ids.filter((other) => other !== id));
  });

  return (
    <section ref={ref} className={cx(styles.card, className)} {...rest}>
      <CardContext
        value={{ collapsible, collapsed, toggle, bodyIds, addBody }}
      >
        {children}
      </CardContext>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* CardHeader                                                          */
/* ------------------------------------------------------------------ */

/** The props of `CardHeader`: a div's attributes, with `title` taking a node
    instead of the HTML attribute. */
export interface CardHeaderProps extends Omit<HTMLAttributes<HTMLDivElement>, "title">, RefProp<HTMLDivElement> {
  /** The heading of the card. A node and not merely text, so that an
      identifier with markup can stand in it too. */
  title: ReactNode;
  /** Small all-caps label above the title, e.g. a category. */
  eyebrow?: ReactNode;
  /** Right-aligned area, e.g. buttons or badges. */
  actions?: ReactNode;
  /**
   * A dividing line below the head. Only set it where the body needs it -
   * typically with flush data (flush tables, logs). With normal content the
   * white space carries the hierarchy on its own.
   */
  divider?: boolean;
}

/** The head of a `Card`: title, an optional eyebrow and actions on the right.
    In a collapsible card it carries the fold key. */
export function CardHeader({ ref, title, eyebrow, actions, divider = false, className, ...rest }: CardHeaderProps) {
  const card = useContext(CardContext);
  const wording = useWording();
  const keyId = useId();
  const titleId = useId();

  return (
    <div ref={ref} className={cx(styles.header, divider && styles.divider, className)} {...rest}>
      <div className={styles.headerText}>
        {eyebrow && <span className={styles.eyebrow}>{eyebrow}</span>}
        <h2 id={titleId} className={styles.title}>{title}</h2>
      </div>
      {(actions || card?.collapsible) && (
        <div className={styles.headerRight}>
          {actions}
          {card?.collapsible && (
            <button
              type="button"
              id={keyId}
              // "Hide Orders": several cards' keys are told apart.
              aria-labelledby={`${keyId} ${titleId}`}
              className={styles.collapseButton}
              onClick={card.toggle}
              aria-expanded={!card.collapsed}
              aria-controls={card.bodyIds.join(" ") || undefined}
            >
              {card.collapsed ? wording.show : wording.hide}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* CardBody                                                           */
/* ------------------------------------------------------------------ */

/** The props of `CardBody`. */
export interface CardBodyProps extends HTMLAttributes<HTMLDivElement>, RefProp<HTMLDivElement> {
  /** Removes the inner padding, e.g. for flush tables. */
  flush?: boolean;
}

/* Collapsible, the body stands inside the two wrappers of the fold; the ref
   goes with the class to the body itself, the element a caller dresses. */
/** The content of a `Card`; the part that folds away in a collapsible card.
    `flush` removes the padding for a table or a log. In a card its grid row
    stretches, a chart or a table takes the body's whole height; with other
    content beside it, make the body a flex column through `style`, so that it
    takes what the rest leaves. */
export function CardBody({ ref, flush = false, className, children, ...rest }: CardBodyProps) {
  const card = useContext(CardContext);
  const ownId = useId();
  const id = rest.id ?? ownId;
  const addBody = card?.collapsible ? card.addBody : undefined;
  useLayoutEffect(() => addBody?.(id), [addBody, id]);

  const body = (
    <div
      ref={ref}
      id={card?.collapsible ? ownId : undefined}
      className={cx(styles.body, flush && styles.flush, className)}
      {...rest}
    >
      {children}
    </div>
  );

  if (!card?.collapsible) {
    return body;
  }

  // The height animates through the 0fr/1fr grid; collapsed content stays in
  // the DOM but is inert.
  return (
    <div className={cx(styles.collapse, card.collapsed && styles.collapsed)}>
      <div className={styles.collapseInner} inert={card.collapsed}>
        {body}
      </div>
    </div>
  );
}
