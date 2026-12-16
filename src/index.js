import api, { route } from "@forge/api";
import { readExamples, propose } from "./actions.js";

async function get(path) {
  const response = await api.asUser().requestJira(path);
  if (!response.ok) throw Error("Jira read unavailable");
  return response.json();
}
const reader = {
  issue: (key) => get(route`/rest/api/3/issue/${key}?fields=summary`),
  keys: (key) => get(route`/rest/api/3/issue/${key}/properties`),
  property: (key, id) => get(route`/rest/api/3/issue/${key}/properties/${id}`),
};
export async function examples(payload) {
  return JSON.stringify(await readExamples(payload.issueKey, reader));
}
export async function compareShipping(payload) {
  return JSON.stringify(await propose(payload, reader));
}
