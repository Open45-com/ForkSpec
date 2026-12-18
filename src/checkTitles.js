// Jira supplies the relationships. Only credit Graph for records it returns
// with the same site, numeric issue ID, key and current Jira title.
export async function checkTitles(cloud, links, request) {
  const matched = new Set();
  if (!/^[a-zA-Z0-9-]{1,64}$/.test(cloud || "")) return matched;
  const expected = new Map();
  for (const item of links.slice(0, 5)) {
    if (!/^[1-9]\d{0,19}$/.test(item?.id) || !item.key || !item.title) continue;
    expected.set("ari:cloud:jira:" + cloud + ":issue/" + item.id, item);
  }
  if (!expected.size) return matched;
  try {
    const query = `query ForkSpec_CheckTitles($ids: [ID!]!) {
      objects(ids: $ids) { id data { ... on JiraWorkItem { id key summary } } }
    }`;
    const response = await request(query, { ids: [...expected.keys()] });
    if (!response.ok) return matched;
    const { data, errors } = await response.json();
    if (errors?.length || !Array.isArray(data?.objects)) return matched;
    for (const row of data.objects) {
      const item = expected.get(row?.id);
      if (
        item &&
        row.data?.id === row.id &&
        row.data.key === item.key &&
        row.data.summary === item.title
      )
        matched.add(item.key);
    }
  } catch {
    // A failed cross-check must never hide Jira data.
  }
  return matched;
}
