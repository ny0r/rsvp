begin;
select plan(16);

select has_table('public', 'rsvps', 'RSVP table exists');
select has_table('public', 'rsvp_admins', 'legacy admin allowlist exists');
select ok((select relrowsecurity from pg_class where oid = 'public.rsvps'::regclass), 'RLS is enabled on rsvps');
select ok((select relrowsecurity from pg_class where oid = 'public.rsvp_admins'::regclass), 'RLS is enabled on legacy admin allowlist');
select ok(has_function_privilege('anon', 'public.save_guest_rsvp(text,boolean,text,text,text,boolean)', 'EXECUTE'), 'anonymous guests can call the constrained RSVP RPC');
select ok(not has_table_privilege('anon', 'public.rsvps', 'SELECT'), 'anonymous guests cannot list responses');
select ok(not has_table_privilege('anon', 'public.rsvps', 'INSERT'), 'anonymous guests cannot insert rows directly');

select has_table('public', 'rsvp_host_emails', 'host email allowlist exists');
select ok((select relrowsecurity from pg_class where oid = 'public.rsvp_host_emails'::regclass), 'RLS is enabled on host email allowlist');
select ok(not has_table_privilege('anon', 'public.rsvp_host_emails', 'SELECT'), 'anonymous guests cannot read host email addresses');
select ok(has_table_privilege('authenticated', 'public.rsvp_host_emails', 'SELECT'), 'authenticated role can query host email rows subject to RLS');
select ok(has_table_privilege('authenticated', 'public.rsvp_host_emails', 'INSERT'), 'authenticated role can add host emails subject to RLS');
select ok(has_table_privilege('authenticated', 'public.rsvp_host_emails', 'UPDATE'), 'authenticated role can edit host emails subject to RLS');
select ok(has_table_privilege('authenticated', 'public.rsvp_host_emails', 'DELETE'), 'authenticated role can remove host emails subject to RLS');
select ok(has_function_privilege('authenticated', 'private.is_rsvp_admin()', 'EXECUTE'), 'authenticated policies can call the private host check');
select ok(not has_function_privilege('anon', 'private.is_rsvp_admin()', 'EXECUTE'), 'anonymous role cannot call the private host check');

select * from finish();
rollback;
