/** What the homepage and every other page have in common. */
import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { me, words as t } from "../portfolio";
import { Out } from "./Out";

/** Past the header, for whoever gets here with the keyboard. */
export const Skip = () => (
  <a className="skip" href="#main">
    {t.skip}
  </a>
);

export const GitHub = () => (
  <Out me href={me.github}>
    GitHub
  </Out>
);

export const LinkedIn = () => (
  <Out me href={me.linkedin}>
    LinkedIn
  </Out>
);

/** The small print. `children` go after the name. */
export const Footer = ({ children }: { children?: ReactNode }) => (
  <>
    <span>© {new Date().getFullYear()} Vincent May</span>
    {children}
    <GitHub />
    <LinkedIn />
    <Link to="/legal-notice">
      {t.legal[0]} / <span lang="de">{t.legal[1]}</span>
    </Link>
    <Link to="/privacy">
      {t.privacy[0]} / <span lang="de">{t.privacy[1]}</span>
    </Link>
  </>
);

/** 1 as 01: how the projects are counted. */
export const count = (n: number) => String(n).padStart(2, "0");
