import type { ReactNode } from "react";
import { Art } from "../drawing/Drawn";
import { exitArrow } from "../drawing/sketch";

/** A link that leaves the site: always in a new tab, always with the arrow that says so. */
export const Out = ({
  href,
  children,
  me = false,
  className,
}: {
  href: string;
  children: ReactNode;
  /** One of my own profiles, for whoever checks that these pages belong together. */
  me?: boolean;
  className?: string;
}) => (
  <a
    className={className}
    href={href}
    target="_blank"
    rel={me ? "me noreferrer" : "noreferrer"}
  >
    {children}
    <span className="sr"> (opens in a new tab)</span>
    {/* The arrow never stands on a line of its own. */}
    <span className="stay">
      &#8288;
      <Art svg={exitArrow(href.length)} />
    </span>
  </a>
);
