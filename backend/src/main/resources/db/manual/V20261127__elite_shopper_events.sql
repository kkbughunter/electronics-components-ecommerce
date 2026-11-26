create table if not exists elite_shopper_events (
  id bigserial primary key, slug varchar(120) not null unique, name varchar(160) not null,
  description text not null, start_at timestamptz not null, end_at timestamptz not null,
  status varchar(20) not null, show_amounts boolean not null default false,
  published_at timestamptz, created_at timestamptz not null, updated_at timestamptz not null,
  constraint ck_elite_event_dates check (end_at > start_at)
);
create index if not exists idx_elite_event_dates on elite_shopper_events(start_at,end_at);
create table if not exists elite_shopper_prizes (
  id bigserial primary key, event_id bigint not null references elite_shopper_events(id), position integer not null,
  qualifying_amount numeric(14,2) not null, prize_text varchar(500) not null,
  product_id bigint not null references products(product_id),
  constraint uk_elite_prize_position unique(event_id,position),
  constraint ck_elite_prize_position check(position between 1 and 3),
  constraint ck_elite_prize_amount check(qualifying_amount > 0)
);
create table if not exists elite_shopper_achievements (
  id bigserial primary key, event_id bigint not null references elite_shopper_events(id), user_id bigint not null,
  customer_id bigint, display_name varchar(220) not null, valid_paid_total numeric(14,2) not null,
  last_payment_at timestamptz, first_crossed_at timestamptz, second_crossed_at timestamptz, third_crossed_at timestamptz,
  rank_position integer not null, prize_position integer, recalculated_at timestamptz not null,
  constraint uk_elite_achievement_customer unique(event_id,user_id),
  constraint uk_elite_achievement_prize unique(event_id,prize_position)
);
create index if not exists idx_elite_achievement_rank on elite_shopper_achievements(event_id,rank_position);
