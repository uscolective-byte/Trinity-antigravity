from pathlib import Path
import sqlite3, re, json, os
root=Path(__file__).parent
query=(root/'d1-preflight-metadata-only.sql').read_text()
def statements(script):
    # All source statements are consumed individually; do not execute source seed/DELETE/PRAGMA statements.
    pending=''
    for line in script.splitlines(keepends=True):
        pending+=line
        if sqlite3.complete_statement(pending):
            clean=re.sub(r'^\s*(?:(?:--[^\n]*\n)|(?:/\*[\s\S]*?\*/))*\s*','',pending)
            if clean.strip(): yield clean
            pending=''
    if pending.strip() and not pending.lstrip().startswith('--'):raise ValueError('incomplete SQL')
def audit(c):
    # SELECT plus pragma virtual table reads only; deny every real application-row read.
    allow_pragmas={'table_xinfo','index_list','index_xinfo','foreign_key_list'}
    allow_tables={'sqlite_master','sqlite_schema','pragma_table_xinfo','pragma_index_list','pragma_index_xinfo','pragma_foreign_key_list'}
    def authorizer(action,arg1,arg2,dbname,trigger):
        if action==sqlite3.SQLITE_SELECT:return sqlite3.SQLITE_OK
        if action==sqlite3.SQLITE_READ and arg1 in allow_tables:return sqlite3.SQLITE_OK
        if action==sqlite3.SQLITE_PRAGMA and arg1.lower() in allow_pragmas:return sqlite3.SQLITE_OK
        if action==sqlite3.SQLITE_FUNCTION and arg2.lower() in {'like'}:return sqlite3.SQLITE_OK
        return sqlite3.SQLITE_DENY
    # query_only ensures no table writes; SQLite pragma TVF initialization internally emits compile-time
    # UPDATE accesses to sqlite_master, so authorizer may be incompatible with some SQLite builds.
    c.execute('PRAGMA query_only=ON')
    out=[]
    c.set_authorizer(authorizer)
    try:
        for i,s in enumerate(statements(query),1):
            assert s.upper().startswith('SELECT '),f'not SELECT: {i}'
            cursor=c.execute(s)
            out.append((tuple(d[0] for d in cursor.description),cursor.fetchall()))
    finally:c.set_authorizer(None)
    assert len(out)==5
    return out
fixture=sqlite3.connect(':memory:')
fixture.executescript("""CREATE TABLE ops_agents(id TEXT PRIMARY KEY, hidden_field TEXT DEFAULT 'SECRET_DEFAULT_FIXTURE');
CREATE TABLE agent_handoffs(id TEXT PRIMARY KEY,agent_id TEXT REFERENCES ops_agents(id));
CREATE INDEX fixture_index ON ops_agents(length(hidden_field)) WHERE hidden_field='SECRET_INDEX_FIXTURE';
INSERT INTO ops_agents VALUES('SECRET_ROW_FIXTURE','VALUE_TO_HIDE');""")
# Force initialize pragma TVF metadata before installing restrictive authorizer.
for s in statements(query):
 fixture.execute(s).fetchall()
out=audit(fixture)
encoded=json.dumps(out)
for secret in ['SECRET_DEFAULT_FIXTURE','SECRET_INDEX_FIXTURE','SECRET_ROW_FIXTURE','VALUE_TO_HIDE']:assert secret not in encoded
assert any('COLLISION_WITH_STARTER_PACK' in str(row) for row in out[1][1])
assert any('OVERLAPPING_EXISTING_REGISTRY_TABLE' in str(row) for row in out[1][1])
assert any(row[0]=='agent_handoffs' and row[3]=='ops_agents' for row in out[4][1])
print('PASS: all five read-only schema statements; default/index literals and row values absent; FK reported.')
source=Path(os.environ['TRINITY_CANONICAL_SCHEMA'])
canonical=sqlite3.connect(':memory:')
applied=[];skipped=[];errors=[]
for s in statements(source.read_text()):
 m=re.match(r'CREATE\s+(TABLE|(?:UNIQUE\s+)?INDEX)\b',s,re.I)
 if m:
  try:canonical.execute(s);applied.append(m.group(1).upper())
  except sqlite3.Error as e:errors.append(str(e))
 else:skipped.append(s.split()[0].upper())
assert not errors,errors[:5]
for s in statements(query): canonical.execute(s).fetchall()
actual=audit(canonical)
names={row[0]:row[2] for row in actual[1][1]}
summary={'canonical_ddl_only_statements_applied':len(applied),'canonical_non_table_or_index_skipped':len(skipped),
         'metadata_tables':len(actual[0][1]),'starter_pack_collisions':sorted(k for k,v in names.items() if v=='COLLISION_WITH_STARTER_PACK'),
         'overlapping_existing_tables':sorted(k for k,v in names.items() if v=='OVERLAPPING_EXISTING_REGISTRY_TABLE'),
         'column_metadata_records':len(actual[2][1]),'index_metadata_records':len(actual[3][1]),'foreign_key_metadata_records':len(actual[4][1]),
         'source_only':True,'live_D1_verified':False}
print(json.dumps(summary,indent=2))
