function databaseIdentity(value: string) {
  const url = new URL(value);
  const schema = url.searchParams.get("schema") ?? "public";
  const host = url.hostname.toLowerCase();
  const username = decodeURIComponent(url.username);
  const directProject = host.match(/^db\.([^.]+)\.supabase\.co$/)?.[1];
  const poolerProject = host.endsWith(".pooler.supabase.com")
    ? username.split(".").pop()
    : undefined;
  const project = directProject ?? poolerProject;

  if (project) {
    return `supabase:${project.toLowerCase()}:${schema.toLowerCase()}`;
  }

  const port = url.port || (url.protocol === "postgresql:" || url.protocol === "postgres:" ? "5432" : "");
  return `${host}:${port}:${url.pathname.toLowerCase()}:${schema.toLowerCase()}`;
}

export function isTestDatabaseIsolated(testUrl: string, applicationUrls: string[]) {
  const testIdentity = databaseIdentity(testUrl);
  return applicationUrls.every((url) => databaseIdentity(url) !== testIdentity);
}
