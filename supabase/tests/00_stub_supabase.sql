-- Simula lo mínimo de Supabase (auth.users, auth.uid(), rol authenticated) para probar la migración en un Postgres vacío.
create role authenticated;
create schema auth;
create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create publication supabase_realtime;
