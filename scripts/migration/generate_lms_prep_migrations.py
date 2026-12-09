#!/usr/bin/env python3
"""
Generate lms/prep migrations from the read-only Edumind schema dump.

Transformations:
  public.users              -> core.accounts
  auth.users                -> core.accounts
  public.institutions       -> core.institutions
  public.departments        -> core.departments
  public.subjects           -> lms.subjects
  public.<ported table>     -> lms.<table> or prep.<table>

Ports: tables, PK/unique/check/FK constraints, indexes, and generic
updated_at triggers. Skips legacy PL/pgSQL business triggers, functions,
and Auth RLS policies (reimplemented in NestJS + new tenant RLS).
"""

from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[2]
DUMP = ROOT / "runtime" / "edumind_schema.sql"
OUT_DIR = ROOT / "supabase" / "migrations"

# Already represented in the target schema.
EXCLUDED = {
    "users",
    "institutions",
    "departments",
    "notifications",
    "push_tokens",
    "subjects",
    "student_enrollments",
    "teacher_subjects",
}

# Intentionally not ported (mapped to other subsystems during ETL).
SKIP = {
    "activity_logs",                  # -> core.audit_logs
    "staff_invite_codes",             # -> core.invitations
    "staff_invite_code_redemptions",  # -> core.invitations usage
    "staff_invite_code_refunds",      # -> core.invitations usage
    "pending_storage_deletes",        # -> BullMQ storage queue
    "cron_heartbeat",                 # -> scheduler
}

PREP_PREFIXES = ("dsa_", "aptitude_", "coding_")
PREP_EXTRA = {
    "achievement_definitions",
    "student_achievements",
    "xp_transactions",
    "student_stats",
    "daily_challenges",
    "student_daily_challenges",
}

REF_MAP = {
    "users": "core.accounts",
    "institutions": "core.institutions",
    "departments": "core.departments",
    "subjects": "lms.subjects",
}


def strip_leading_comments(text: str) -> str:
    lines = text.splitlines()
    out = []
    in_block = False
    for line in lines:
        t = line.strip()
        if in_block:
            if "*/" in t:
                in_block = False
            continue
        if t.startswith("--"):
            continue
        if t.startswith("/*"):
            if "*/" not in t:
                in_block = True
            continue
        out.append(line)
    return "\n".join(out).strip()


def split_statements(sql: str):
    """Split on top-level semicolons, aware of quotes and $$ bodies."""
    stmts = []
    buf = []
    i = 0
    n = len(sql)
    state = "normal"
    dollar_tag = None

    while i < n:
        c = sql[i]

        if state == "normal":
            if c == "'":
                state = "single"
                buf.append(c)
            elif c == '"':
                state = "double"
                buf.append(c)
            elif sql.startswith("--", i):
                state = "line_comment"
                buf.append(c)
            elif sql.startswith("/*", i):
                state = "block_comment"
                buf.append(c)
            elif c == "$":
                m = re.match(r"\$[A-Za-z_0-9]*\$", sql[i:])
                if m:
                    dollar_tag = m.group(0)
                    state = "dollar"
                    buf.append(dollar_tag)
                    i += len(dollar_tag)
                    continue
                buf.append(c)
            elif c == ";":
                stmts.append("".join(buf))
                buf = []
            else:
                buf.append(c)
        elif state == "single":
            buf.append(c)
            if c == "'":
                if i + 1 < n and sql[i + 1] == "'":
                    buf.append(sql[i + 1])
                    i += 1
                else:
                    state = "normal"
        elif state == "double":
            buf.append(c)
            if c == '"':
                state = "normal"
        elif state == "line_comment":
            buf.append(c)
            if c == "\n":
                state = "normal"
        elif state == "block_comment":
            buf.append(c)
            if sql.startswith("*/", i):
                buf.append("/")
                i += 1
                state = "normal"
        elif state == "dollar":
            if sql.startswith(dollar_tag, i):
                buf.append(dollar_tag)
                i += len(dollar_tag)
                state = "normal"
                continue
            buf.append(c)

        i += 1

    tail = "".join(buf).strip()
    if tail:
        stmts.append(tail)
    return stmts


def classify(stmt: str):
    s = strip_leading_comments(stmt)
    m = re.match(r"^CREATE TABLE public\.([a-z_0-9]+)", s)
    if m:
        return "table", m.group(1)
    m = re.match(r"^ALTER TABLE ONLY public\.([a-z_0-9]+)", s)
    if m:
        return "constraint", m.group(1)
    m = re.match(r"^CREATE (?:UNIQUE )?INDEX\s+\S+\s+ON\s+public\.([a-z_0-9]+)", s)
    if m:
        return "index", m.group(1)
    m = re.match(r"^CREATE TRIGGER\s+\S+\s+.*?\s+ON\s+public\.([a-z_0-9]+)", s, re.S)
    if m:
        return "trigger", m.group(1)
    m = re.match(r"^CREATE POLICY\s+.*?\s+ON\s+public\.([a-z_0-9]+)", s, re.S)
    if m:
        return "policy", m.group(1)
    m = re.match(r"^ALTER TABLE public\.([a-z_0-9]+)\s+ENABLE ROW LEVEL SECURITY", s)
    if m:
        return "rls", m.group(1)
    if re.match(r"^CREATE (?:OR REPLACE )?FUNCTION public\.", s):
        return "function", None
    return "other", None


def target_schema(table: str) -> str:
    if table.startswith(PREP_PREFIXES) or table in PREP_EXTRA:
        return "prep"
    return "lms"


def rewrite_refs(stmt: str, ported: set):
    def repl(m):
        name = m.group(1)
        if name in REF_MAP:
            return REF_MAP[name]
        if name in ported:
            return f"{target_schema(name)}.{name}"
        if name in EXCLUDED or name in SKIP:
            raise ValueError(f"reference to non-ported table: public.{name}")
        # Unknown object (commonly a function); leave untouched.
        return m.group(0)

    stmt = stmt.replace("REFERENCES auth.users", "REFERENCES core.accounts")
    return re.sub(r"\bpublic\.([a-z_0-9]+)\b", repl, stmt)


def main():
    if not DUMP.exists():
        sys.exit(f"missing dump: {DUMP}")

    sql = DUMP.read_text()
    statements = split_statements(sql)

    tables = {}
    for stmt in statements:
        kind, name = classify(stmt)
        if kind == "table":
            tables[name] = stmt

    ported = set(tables) - EXCLUDED - SKIP
    lms_tables = sorted(t for t in ported if target_schema(t) == "lms")
    prep_tables = sorted(t for t in ported if target_schema(t) == "prep")

    creates, constraints, indexes, triggers = [], [], [], []

    for stmt in statements:
        kind, name = classify(stmt)
        if kind == "table" and name in ported:
            creates.append((name, rewrite_refs(strip_leading_comments(stmt), ported)))
        elif kind == "constraint" and name in ported:
            constraints.append((name, rewrite_refs(strip_leading_comments(stmt), ported)))
        elif kind == "index" and name in ported:
            indexes.append((name, rewrite_refs(strip_leading_comments(stmt), ported)))
        elif kind == "trigger" and name in ported:
            triggers.append((name, strip_leading_comments(stmt)))

    unknown = [t for t, _ in triggers if t not in ported]
    if unknown:
        print("warning: triggers reference non-ported tables:", sorted(set(unknown)))

    # Generic updated_at triggers, replacing legacy trigger functions.
    updated_at_tables = []
    for name, ddl in creates:
        if re.search(r"\bupdated_at\b", ddl):
            updated_at_tables.append(name)

    tables_sql = ["begin;", ""]
    tables_sql.append("-- ============================================================")
    tables_sql.append("-- 0013_lms_prep_tables.sql (generated)")
    tables_sql.append(f"-- lms: {len(lms_tables)} tables | prep: {len(prep_tables)} tables")
    tables_sql.append("-- ============================================================")
    tables_sql.append("")

    for group_name, group in (("lms", lms_tables), ("prep", prep_tables)):
        tables_sql.append(f"-- ---------- {group_name} tables ({len(group)}) ----------")
        tables_sql.append("")
        for t in group:
            ddl = dict(creates)[t]
            tables_sql.append(ddl + ";")
            tables_sql.append("")

    tables_sql.append("commit;")

    rest_sql = ["begin;", ""]
    rest_sql.append("-- ============================================================")
    rest_sql.append("-- 0014_lms_prep_constraints_indexes.sql (generated)")
    rest_sql.append("-- Keys/checks/FKs, indexes, and updated_at triggers.")
    rest_sql.append("-- ============================================================")
    rest_sql.append("")

    for group_name, group in (("lms", lms_tables), ("prep", prep_tables)):
        group_set = set(group)
        group_constraints = [(t, s) for t, s in constraints if t in group_set]
        group_indexes = [(t, s) for t, s in indexes if t in group_set]
        rest_sql.append(f"-- ---------- {group_name}: constraints ({len(group_constraints)}) ----------")
        rest_sql.append("")
        for _, stmt in group_constraints:
            rest_sql.append(stmt + ";")
            rest_sql.append("")
        rest_sql.append(f"-- ---------- {group_name}: indexes ({len(group_indexes)}) ----------")
        rest_sql.append("")
        for _, stmt in group_indexes:
            rest_sql.append(stmt + ";")
            rest_sql.append("")
        group_updated = sorted(t for t in updated_at_tables if t in group_set)
        rest_sql.append(f"-- ---------- {group_name}: updated_at triggers ({len(group_updated)}) ----------")
        rest_sql.append("")
        for t in group_updated:
            rest_sql.append(
                f"create trigger trg_{t}_updated_at before update on {target_schema(t)}.{t}\n"
                f"  for each row execute function core.set_updated_at();"
            )
            rest_sql.append("")

    rest_sql.append("commit;")

    rls_sql = """begin;

-- ============================================================
-- 0015_grants_rls_lms_prep.sql
-- Grants + RLS for the newly ported lms/prep tables.
-- Policies are added with the API integration layer.
-- ============================================================

grant usage on schema lms, prep to service_role, authenticated;
grant all on all tables in schema lms, prep to service_role;
grant select on all tables in schema lms, prep to authenticated;

alter default privileges in schema lms grant all on tables to service_role;
alter default privileges in schema prep grant all on tables to service_role;

do $$
declare
  r record;
begin
  for r in
    select schemaname, tablename
    from pg_tables
    where schemaname in ('lms', 'prep')
  loop
    execute format('alter table %I.%I enable row level security', r.schemaname, r.tablename);
  end loop;
end;
$$;

commit;
"""

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    (OUT_DIR / "0013_lms_prep_tables.sql").write_text("\n".join(tables_sql) + "\n")
    (OUT_DIR / "0014_lms_prep_constraints_indexes.sql").write_text("\n".join(rest_sql) + "\n")
    (OUT_DIR / "0015_grants_rls_lms_prep.sql").write_text(rls_sql)

    print(f"ported tables: {len(ported)} (lms={len(lms_tables)}, prep={len(prep_tables)})")
    print(f"constraints: {len(constraints)}, indexes: {len(indexes)}, updated_at triggers: {len(updated_at_tables)}")
    print("legacy triggers skipped:", len(triggers))


if __name__ == "__main__":
    main()
