import * as React from "react";
import { navigate } from "next/navigation";

declare const __MEMORY_ROUTER__: boolean;
type Props = Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & { href: string };
const Link = React.forwardRef<HTMLAnchorElement, Props>(({ href, onClick, ...p }, ref) => (
  <a
    ref={ref}
    href={__MEMORY_ROUTER__ ? "#" : "#" + href}
    onClick={(e) => {
      onClick?.(e);
      if (__MEMORY_ROUTER__ && !e.defaultPrevented) {
        e.preventDefault();
        navigate(href);
      }
    }}
    {...p}
  />
));
Link.displayName = "Link";
export default Link;
