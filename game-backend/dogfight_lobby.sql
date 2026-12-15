-- DTT Space Galaxy: lobby table for the SEPARATE game backend (never the main DTT backend).
-- Run once in the game project's SQL editor. Holds no accounts, emails or payments: only a
-- generated callsign, station, mode, craft and rank, visible for 20 seconds while a pilot searches.
create table if not exists public.dogfight_lobby_players (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null unique,
  station text not null check (station ~ '^([A-Z]{2}|GLOBAL)$'),
  mode text not null check (mode in ('tdm', 'ctf', 'hardpoint', 'cvf')),
  callsign text not null check (callsign ~ '^[A-Z]{3,8}-[0-9]{2}$'),
  badge text not null default 'fan' check (badge in ('creator', 'fan')),
  craft text not null check (craft in ('aegis', 'viper', 'storm', 'solnova')),
  pilot_rank int not null default 1 check (pilot_rank between 1 and 5),
  country text not null default '' check (country ~ '^([A-Z]{2})?$'),
  joined_at timestamptz not null default now()
);
create index if not exists dogfight_lobby_queue on public.dogfight_lobby_players (station, mode, joined_at desc);
alter table public.dogfight_lobby_players enable row level security;
grant select, insert on public.dogfight_lobby_players to anon, authenticated;

-- Anyone may join a queue and see pilots who joined in the last 20 seconds. Nobody may edit or delete rows.
create policy "see pilots searching now" on public.dogfight_lobby_players for select to anon, authenticated
  using (joined_at > now() - interval '20 seconds');
create policy "join a queue" on public.dogfight_lobby_players for insert to anon, authenticated
  with check (joined_at > now() - interval '5 seconds' and joined_at <= now() + interval '5 seconds');

-- Old searches are cleared whenever someone joins, so the table stays small without a scheduled job.
create or replace function public.dogfight_lobby_sweep() returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from public.dogfight_lobby_players where joined_at < now() - interval '5 minutes';
  return null;
end $$;
revoke execute on function public.dogfight_lobby_sweep() from public, anon, authenticated;
drop trigger if exists dogfight_lobby_sweep on public.dogfight_lobby_players;
create trigger dogfight_lobby_sweep after insert on public.dogfight_lobby_players for each statement execute function public.dogfight_lobby_sweep();

alter publication supabase_realtime add table public.dogfight_lobby_players;
