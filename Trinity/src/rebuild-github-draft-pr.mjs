const owner = 'uscolective-byte';
const repo = 'Trinity-antigravity';
const endpoint = 'https://api.github.com/repos/' + owner + '/' + repo;
const sha = (v) => typeof v === 'string' && /^[a-f0-9]{40}$/.test(v);
const uuid = (v) => typeof v === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(v);

export const themeAccents = Object.freeze({blue:'#2563eb', violet:'#7c3aed', orange:'#c2410c'});

export function normalizeDraftInput(input) {
  if (!input || typeof input !== 'object') return null;
  if (input.kind === 'theme') {
    if (typeof input.accent !== 'string' || !Object.hasOwn(themeAccents,input.accent)) return null;
    return {kind:'theme',accent:input.accent};
  }
  if (input.kind !== undefined && input.kind !== 'markdown') return null;
  const {slug, title, markdown} = input;
  if (typeof slug !== 'string' || slug.length > 60 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ||
      typeof title !== 'string' || !title.trim() || title.trim().length > 100 || /[\x00-\x1f\x7f]/.test(title) ||
      typeof markdown !== 'string' || !markdown.trim() || markdown.length > 16000 ||
      /<|\{[{%]|!\[|^---[ \t]*$/mu.test(markdown) ||
      /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(markdown) || new TextEncoder().encode(markdown).length > 32768) return null;
  return {slug, title:title.trim(), markdown};
}

// Only call after a trusted handler consumes an approval bound to the exact normalized arguments.
export async function createApprovedDraftPr(env, input, fetcher = fetch) {
  const clean = normalizeDraftInput(input);
  const token = env?.TRINITY_GITHUB_DRAFT_TOKEN;
  if (!clean || !uuid(input?.approvalId)) return {ok:false,state:'not_started',error:'invalid-input'};
  if (typeof token !== 'string' || !token.trim() || /\s/.test(token)) return {ok:false,state:'not_started',error:'not-configured'};
  const branch = 'trinity/draft-' + input.approvalId;
  const theme = clean.kind === 'theme';
  const path = theme ? 'Trinity/src/rebuild-theme.mjs' : 'docs/trinity/drafts/' + clean.slug + '.md';
  const content = theme ? "export const themeAccent = '" + themeAccents[clean.accent] + "';\n" : clean.markdown;
  let lastVerified = 'not_started';
  let commitSha;
  const result = (state, error, operation) => ({ok:false,state,error,operation,lastVerified,branch,...(commitSha ? {commitSha} : {})});
  const call = (path, method, body) => fetcher(endpoint + path, {
    method, redirect:'manual', signal:AbortSignal.timeout(10000),
    headers:{authorization:'Bearer ' + token, accept:'application/vnd.github+json',
      'content-type':'application/json','x-github-api-version':'2022-11-28'},
    ...(body === undefined ? {} : {body:JSON.stringify(body)}),
  });
  const expected = async (path, method, body, status, verify) => {
    const response = await call(path,method,body);
    if (response.status !== status) {
      // Read failures do not mutate; definitive 4xx excluding transient/rate-limited cases
      // cannot be treated as confirmation of a write.
      if ((method === 'GET') || ([400,401,404,409,422].includes(response.status))) {
        return {ok:false,error:'github-rejected',known:true};
      }
      return {ok:false,error:'github-unconfirmed'};
    }
    const value = await response.json();
    return verify(value) ? {ok:true,value} : {ok:false,error:'github-unconfirmed'};
  };
  let operation = 'read-base';
  try {
    const base = await expected('/git/ref/heads/main','GET',undefined,200,
      (v) => v?.ref === 'refs/heads/main' && v.object?.type === 'commit' && sha(v.object.sha));
    if (!base.ok) return result('not_started',base.error,operation);
    const baseSha = base.value.object.sha;
    operation = 'check-target-file';
    const existing = await call('/contents/' + path + '?ref=' + baseSha,'GET');
    let existingSha;
    if (theme && existing.status === 200) {
      const file = await existing.json();
      if (file?.path !== path || file.type !== 'file' || !sha(file.sha)) return result('not_started','github-unconfirmed',operation);
      existingSha = file.sha;
    } else if (existing.status !== 404) {
      return result('not_started',existing.status === 200 ? 'file-already-exists' : 'github-unconfirmed',operation);
    }
    operation = 'create-branch';
    const created = await expected('/git/refs','POST',{ref:'refs/heads/' + branch,sha:baseSha},201,
      (v) => v?.ref === 'refs/heads/' + branch && v.object?.type === 'commit' && v.object.sha === baseSha);
    if (!created.ok) return result(created.known ? lastVerified : 'indeterminate',created.error,operation);
    lastVerified = 'branch_created';
    operation = existingSha ? 'update-theme-file' : 'add-file';
    const bytes = new TextEncoder().encode(content);
    const committed = await expected('/contents/' + path,'PUT',{
      message:theme ? 'Set Trinity theme accent: ' + clean.accent : 'Add Trinity draft: ' + clean.slug,
      content:btoa(String.fromCharCode(...bytes)),branch,...(existingSha ? {sha:existingSha} : {}),
    },existingSha ? 200 : 201,(v) => v?.content?.path === path && v.content.type === 'file' && sha(v.content.sha) &&
      sha(v.commit?.sha) && v.commit?.parents?.length === 1 && v.commit.parents[0]?.sha === baseSha);
    if (!committed.ok) return result(committed.known ? lastVerified : 'indeterminate',committed.error,operation);
    commitSha = committed.value.commit.sha;
    lastVerified = 'commit_created';
    operation = 'verify-file-change';
    const commit = await expected('/commits/' + commitSha,'GET',undefined,200,(v) =>
      v?.sha === commitSha && v.parents?.length === 1 && v.parents[0]?.sha === baseSha &&
      v.files?.length === 1 && v.files[0]?.filename === path && v.files[0]?.status === (existingSha ? 'modified' : 'added') &&
      v.files[0]?.sha === committed.value.content.sha);
    if (!commit.ok) return result(lastVerified,commit.error,operation);
    operation = 'create-draft-pr';
    const fullName = owner + '/' + repo;
    const pr = await expected('/pulls','POST',{
      title:theme ? 'Trinity: set theme accent to ' + clean.accent : clean.title,head:branch,base:'main',draft:true,
      body:'Owner-approved Trinity draft. This pull request is not merged.',
    },201,(v) => Number.isSafeInteger(v?.number) && v.number > 0 && v.draft === true && v.state === 'open' &&
      v.base?.ref === 'main' && v.base.repo?.full_name === fullName &&
      v.head?.ref === branch && v.head.sha === commitSha && v.head.repo?.full_name === fullName &&
      v.html_url === 'https://github.com/' + fullName + '/pull/' + v.number);
    if (!pr.ok) return result(pr.known ? lastVerified : 'indeterminate',pr.error,operation);
    return {ok:true,state:'draft_pr_verified',branch,commitSha,prNumber:pr.value.number,url:pr.value.html_url};
  } catch {
    const write = ['create-branch','add-file','update-theme-file','create-draft-pr'].includes(operation);
    return result(write ? 'indeterminate' : lastVerified,'github-unconfirmed',operation);
  }
}
