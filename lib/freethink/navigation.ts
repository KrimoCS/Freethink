// Links can choose a public view only. Storage and identity never come from a URL.
export function plannerRoute({ pathname, search }: Pick<URL, "pathname" | "search">) {
  if (pathname !== "/" && pathname !== "/index.html") return null;
  const views = new URLSearchParams(search).getAll("view");
  return views.length === 1 && views[0] === "deadlines" ? "Deadlines" : "Home";
}
