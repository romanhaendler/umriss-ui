/* `document.activeElement` names the host of a shadow root, and in an iframe an
   element of the parent page. The element that has the focus is asked of the
   tree a node stands in. */

/** The focused element as seen from `node`: in its shadow root, else in the
    trees around it. Without a node, the page's. */
export function activeIn(node: Node | null | undefined): Element | null {
  if (!node) return document.activeElement;
  const root = node.getRootNode() as Document | ShadowRoot;
  return root.activeElement ?? ("host" in root ? activeIn(root.host) : null);
}
