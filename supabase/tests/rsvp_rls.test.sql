begin;
select plan(7);

select has_table('public', 'rsvps', 'RSVP table exists');
select has_table('public', 'rsvp_admins', 'admin allowlist exists');
select ok((select relrowsecurity from pg_class where oid = 'public.rsvps'::regclass), 'RLS is enabled on rsvps');
select ok((select relrowsecurity from pg_class where oid = 'public.rsvp_admins'::regclass), 'RLS is enabled on admin allowlist');
select ok(has_function_privilege('anon', 'public.save_guest_rsvp(text,boolean,text,text,text,boolean)', 'EXECUTE'), 'anonymous guests can call the constrained RSVP RPC');
select ok(not has_table_privilege('anon', 'public.rsvps', 'SELECT'), 'anonymous guests cannot list responses');
select ok(not has_table_privilege('anon', 'public.rsvps', 'INSERT'), 'anonymous guests cannot insert rows directly');

select * from finish();
rollback;
