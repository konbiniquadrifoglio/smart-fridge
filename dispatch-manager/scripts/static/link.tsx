import * as React from "react";

type Props = Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & { href: string };
const Link = React.forwardRef<HTMLAnchorElement, Props>(({ href, ...p }, ref) => <a ref={ref} href={"#" + href} {...p} />);
Link.displayName = "Link";
export default Link;
