-- TokenWise (Meterline) Supabase PostgreSQL schema
-- Run this script in your Supabase SQL Editor.

create extension if not exists "pgcrypto";

create table if not exists public.reports (
  id text primary key,
  title text not null default 'LLM Cost Audit',
  workload_lines jsonb not null,
  report_json jsonb not null,
  current_monthly_cost numeric(14, 2) not null,
  monthly_list_savings numeric(14, 2) not null,
  savings_band text not null check (savings_band in ('high', 'moderate', 'minimal')),
  created_at timestamptz not null default now()
);

create index if not exists idx_reports_created_at on public.reports (created_at desc);

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  report_id text not null references public.reports (id) on delete cascade,
  email text not null,
  company_name text,
  role text,
  monthly_spend_band text check (
    monthly_spend_band is null or monthly_spend_band in (
      'under_500',
      '500_2000',
      '2000_10000',
      '10000_50000',
      'over_50000'
    )
  ),
  intent text not null default 'save_report' check (
    intent in ('save_report', 'meterline_call', 'price_alerts')
  ),
  ip_hash text,
  created_at timestamptz not null default now()
);

create index if not exists idx_leads_report_id on public.leads (report_id);
create index if not exists idx_leads_email on public.leads (email);

-- Security: lock down direct client-side table access.
-- All reads/writes go through server-side Next.js Route Handlers using SUPABASE_SERVICE_ROLE_KEY.
-- Public report reads strip email and company_name before leaving the server.
alter table public.reports enable row level security;
alter table public.leads enable row level security;

drop policy if exists "deny_anon_reports" on public.reports;
create policy "deny_anon_reports" on public.reports for all to anon using (false) with check (false);

drop policy if exists "deny_anon_leads" on public.leads;
create policy "deny_anon_leads" on public.leads for all to anon using (false) with check (false);
