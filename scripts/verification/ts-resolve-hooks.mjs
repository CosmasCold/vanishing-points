export async function resolve(specifier, context, nextResolve) {
  const resolvedSpecifier = specifier.startsWith("@/")
    ? new URL(specifier.slice(2), new URL("../../", import.meta.url)).href
    : specifier;
  if (
    (resolvedSpecifier.startsWith(".") || specifier.startsWith("@/"))
    && !/\.[a-z]+$/i.test(resolvedSpecifier)
  ) {
    for (const suffix of [".ts", ".tsx", "/index.ts", "/index.tsx"]) {
      try {
        return await nextResolve(resolvedSpecifier + suffix, context);
      } catch {
        // try the next candidate
      }
    }
  }
  return nextResolve(resolvedSpecifier, context);
}
