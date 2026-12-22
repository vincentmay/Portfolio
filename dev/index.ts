/** The front door of the dev tools: /dev on the dev server. The case studies come from the site's own list. */
import { work } from "../src/portfolio";

const list = (id: string, links: [name: string, href: string][]) =>
  document.getElementById(id)!.append(
    ...links.map(([name, href]) => {
      const li = document.createElement("li"),
        a = document.createElement("a");
      a.href = href;
      a.textContent = name;
      li.append(a);
      return li;
    }),
  );

list("sheets", [
  ["Manuka", "./sheet.html?coat=calico"],
  ["Manuka, dressed", "./sheet.html?coat=calico&dressed"],
  ["Marla", "./sheet.html?coat=tabby"],
  ["Marla, dressed", "./sheet.html?coat=tabby&dressed"],
]);
list("cards", work.map(({ id, name }) => [name, `./og.html?p=${id}`]));
list("pages", [
  ["Home", "/"],
  ...work.map(({ id, name }): [string, string] => [name, `/work/${id}`]),
  ["Legal notice", "/legal-notice"],
  ["Privacy", "/privacy"],
  ["404", "/not-a-page"],
]);
