/**
 * Hairline divider between the mandatory tier selector and the optional
 * add-on selector in the right column. Rendered only when the add-on
 * section itself is rendered (i.e. catalog has at least one add-on).
 */
export function Divider() {
  return <hr className="border-t border-black/10" />;
}
