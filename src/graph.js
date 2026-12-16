import api from "@forge/api";
import { makeResolver } from "@forge/resolver";

// JiraWorkItemHierarchy returns a connection. Only request the identifiers
// needed to read Jira properties with the caller's own permissions.
export const hierarchy = `query ForkSpec_Links($id: ID!) {
  jiraWorkItemHierarchy(id: $id, kinds: [LINKED, BLOCKS, BLOCKED_BY], first: 5) {
    edges { node { ... on JiraWorkItem { id } } }
    pageInfo { hasNextPage }
  }
}`;
const codes = new Set([
  "FORBIDDEN",
  "UNAUTHORIZED",
  "UNAUTHENTICATED",
  "PERMISSION_DENIED",
  "ACCESS_DENIED",
  "INSUFFICIENT_SCOPE",
  "FORBIDDEN_BY_POLICY",
  "GRAPHQL_VALIDATION_FAILED",
  "GRAPHQL_PARSE_FAILED",
  "BAD_USER_INPUT",
  "INTERNAL_SERVER_ERROR",
  "NOT_FOUND",
  "NOT_PERMITTED",
  "RATE_LIMITED",
  "THROTTLED",
  "FIELD_UNDEFINED",
  "FieldUndefined",
  "ValidationError",
  "DataFetchingException",
  "InvalidSyntax",
  "AUTHORIZATION_FAILED",
  "INVALID_ARI",
  "SERVICE_UNAVAILABLE",
]);
const fields = new Set([
  "jiraWorkItemHierarchy",
  "edges",
  "node",
  "id",
  "pageInfo",
  "hasNextPage",
]);
function diagnostics(error) {
  const raw =
    error?.extensions?.code ??
    error?.extensions?.classification ??
    error?.errorType;
  const code = codes.has(raw) ? raw : raw ? "OTHER" : null;
  const path = Array.isArray(error?.path)
    ? error.path
        .slice(0, 6)
        .map((k) => (fields.has(k) ? k : Number.isInteger(k) ? "[]" : "?"))
        .join(".")
    : null;
  return { code, path };
}

export async function graphLinks({ context }, log = console.info) {
  let status = null;
  const fail = (reason, error) => {
    log({ reason, status, ...diagnostics(error) });
    return { status: "unavailable" };
  };
  const site = context?.cloudId,
    issue = context?.extension?.issue?.id;
  if (!site || !/^\d+$/.test(issue)) return fail("graph_context_missing");
  const prefix = "ari:cloud:jira:" + site + ":issue/";
  let response;
  try {
    response = await api
      .asUser()
      .requestTeamworkGraph(hierarchy, { id: prefix + issue });
    status = Number.isInteger(response.status) ? response.status : null;
  } catch {
    return fail("graph_transport_error");
  }
  let body;
  try {
    body = await response.json();
  } catch {
    return fail(response.ok ? "graph_invalid_json" : "graph_http_error");
  }
  if (!response.ok) return fail("graph_http_error", body?.errors?.[0]);
  if (body?.errors?.length) return fail("graph_query_error", body.errors[0]);
  const connection = body?.data?.jiraWorkItemHierarchy;
  if (!Array.isArray(connection?.edges))
    return fail("graph_missing_connection");
  const ids = new Set();
  let partial = Boolean(
    connection.pageInfo?.hasNextPage || connection.edges.length > 5,
  );
  for (const edge of connection.edges.slice(0, 5)) {
    const ari = edge?.node?.id;
    if (
      typeof ari !== "string" ||
      !ari.startsWith(prefix) ||
      !/^\d+$/.test(ari.slice(prefix.length))
    ) {
      partial = true;
      continue;
    }
    const id = ari.slice(prefix.length);
    if (id !== String(issue)) ids.add(id);
  }
  log({
    reason: partial ? "graph_partial" : "graph_success",
    status,
    count: ids.size,
  });
  return { status: partial ? "partial" : "ok", ids: [...ids] };
}

export const handler = makeResolver({
  linkedIssues: (request) => graphLinks(request),
});
