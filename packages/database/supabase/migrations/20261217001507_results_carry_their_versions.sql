-- Results that know their version (spec 013, FR-028 to FR-030): which
-- version of the parser's contract and of detection's contract produced
-- them. The versions are read leniently, before the strict parse, so an
-- analysis stored under an older contract says so instead of failing the
-- read or showing less than it claims. Rows from before this migration
-- carry null, which never matches a current version: correct — they
-- predate what the current contracts read. No index: nothing filters on
-- them, they're read with the row.

alter table public.results
  add column parser_version integer,
  add column detection_version integer;

-- finish_run stores the versions the results themselves declare. Both
-- contracts carry their schema version, so the columns are the same fact
-- written once, and can't diverge from what the row holds.
create or replace function public.finish_run(
  run uuid,
  parsed jsonb,
  detection jsonb,
  message text
)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
#variable_conflict use_column
declare
  ending public.runs;
begin
  select * into ending
  from public.runs r
  where r.id = run and r.state in ('fetching', 'parsing', 'storing')
  for update;
  if not found then
    return false;
  end if;
  if ending.commit is null then
    raise exception 'Run % has no commit to store results under', run
      using errcode = '23502';
  end if;

  insert into public.results
    (analysis_id, organization_id, commit, parsed, detection,
     parser_version, detection_version)
  values
    (ending.analysis_id, ending.organization_id, ending.commit,
     finish_run.parsed, finish_run.detection,
     (finish_run.parsed ->> 'schemaVersion')::integer,
     (finish_run.detection ->> 'schemaVersion')::integer)
  on conflict (analysis_id) do update
  set commit = excluded.commit,
    parsed = excluded.parsed,
    detection = excluded.detection,
    parser_version = excluded.parser_version,
    detection_version = excluded.detection_version,
    stored_at = now();

  update public.runs r
  set state = 'done',
    message = finish_run.message,
    finished_at = now()
  where r.id = run;
  return true;
end;
$$;
