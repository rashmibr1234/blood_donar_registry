-- Community Blood Donor Registry & Emergency Request System
-- Complete Supabase PostgreSQL Schema + Row Level Security (RLS) + Realtime

-- Enable UUID generation
create extension if not exists "pgcrypto";

-- 1. User Profiles & Role-Based Access Control
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null unique,
  role text not null default 'requester' check (role in ('donor', 'requester', 'admin')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can view their own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can insert their own non-admin profile"
  on public.profiles for insert
  with check (auth.uid() = id and role in ('donor', 'requester'));

create policy "Admins can view all profiles"
  on public.profiles for select
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'));

-- 2. Donors Table
create table if not exists public.donors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  full_name text not null,
  age integer not null check (age >= 18 and age <= 65),
  gender text check (gender in ('Male', 'Female', 'Other', 'Prefer not to say', '')),
  mobile text not null,
  email text,
  blood_group text not null check (blood_group in ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
  state text not null,
  district text not null,
  city text not null,
  pincode text not null check (pincode ~ '^[0-9]{6}$'),
  address text not null,
  last_donation_date date,
  availability_status text not null default 'Available'
    check (availability_status in ('Available', 'Temporarily Unavailable', 'Recently Donated')),
  verified boolean not null default false,
  consent_given boolean not null default false check (consent_given = true),
  notifications_enabled boolean not null default true,
  receive_emergency_alerts boolean not null default true,
  notify_in_app boolean not null default true,
  notify_sms boolean not null default false,
  notify_email boolean not null default false,
  sms_consent boolean not null default false,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.donors enable row level security;

-- Public-safe view that NEVER exposes phone numbers, email, or street address
create or replace view public.public_donors_view as
  select
    id,
    user_id,
    full_name,
    age,
    gender,
    blood_group,
    state,
    district,
    city,
    pincode,
    last_donation_date,
    availability_status,
    verified,
    is_demo,
    created_at
  from public.donors;

-- Authenticated users can read donor records (UI + RPC gate phone visibility)
create policy "Authenticated users can read donors"
  on public.donors for select
  to authenticated
  using (true);

create policy "Authenticated users or guests with consent can register donor"
  on public.donors for insert
  with check (consent_given = true);

create policy "Donors can update their own record"
  on public.donors for update
  using (auth.uid() = user_id);

create policy "Admins can manage all donor records"
  on public.donors for all
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'));

-- 3. Emergency Blood Requests Table
create table if not exists public.emergency_requests (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid references public.profiles(id) on delete set null,
  patient_name text not null,
  hospital_name text not null,
  required_blood_group text not null check (required_blood_group in ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
  units_needed integer not null check (units_needed >= 1 and units_needed <= 20),
  state text not null default '',
  district text not null,
  city text not null,
  hospital_address text not null,
  contact_person text not null,
  contact_mobile text not null,
  required_datetime timestamptz not null,
  urgency text not null default 'Urgent' check (urgency in ('Critical', 'Urgent', 'Standard')),
  description text not null,
  status text not null default 'active' check (status in ('active', 'fulfilled', 'closed')),
  consent_given boolean not null default true,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.emergency_requests enable row level security;

create policy "Anyone can view active or completed emergency requests"
  on public.emergency_requests for select
  using (true);

create policy "Anyone can submit an emergency request with consent"
  on public.emergency_requests for insert
  with check (consent_given = true);

create policy "Request owner or admin can update emergency request"
  on public.emergency_requests for update
  using (
    auth.uid() = requester_id
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
  );

create policy "Admins can delete emergency requests"
  on public.emergency_requests for delete
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'));

-- 4. Donor Responses to Emergency Requests
create table if not exists public.request_responses (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.emergency_requests(id) on delete cascade,
  donor_user_id uuid references public.profiles(id) on delete set null,
  donor_name text not null,
  donor_blood_group text not null,
  message text not null default '',
  eta_text text not null default 'Within 2 hours',
  created_at timestamptz not null default now()
);

alter table public.request_responses enable row level security;

create policy "Anyone can view request response counts"
  on public.request_responses for select
  using (true);

create policy "Authenticated users can respond to emergency requests"
  on public.request_responses for insert
  to authenticated
  with check (auth.uid() = donor_user_id);

-- 5. Contact Messages Table
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  subject text not null,
  message text not null,
  created_at timestamptz not null default now()
);

alter table public.contact_messages enable row level security;

create policy "Anyone can submit a contact message"
  on public.contact_messages for insert
  with check (true);

create policy "Admins can read contact messages"
  on public.contact_messages for select
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'));

-- 6. Donor Notifications Table
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  donor_id uuid not null references public.donors(id) on delete cascade,
  emergency_request_id uuid not null references public.emergency_requests(id) on delete cascade,
  message text not null,
  notification_type text not null check (notification_type in ('in_app', 'sms', 'email')),
  is_read boolean not null default false,
  delivery_status text not null default 'delivered'
    check (delivery_status in ('delivered', 'sent', 'failed', 'provider_not_configured', 'skipped')),
  delivery_detail text not null default '',
  priority_tier integer not null default 3,
  created_at timestamptz not null default now(),
  unique(donor_id, emergency_request_id, notification_type)
);

alter table public.notifications enable row level security;

create policy "Donors can read their own notifications"
  on public.notifications for select
  to authenticated
  using (
    exists (
      select 1 from public.donors d
      where d.id = notifications.donor_id and d.user_id = auth.uid()
    )
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
  );

create policy "Donors can mark their own notifications as read"
  on public.notifications for update
  to authenticated
  using (
    exists (
      select 1 from public.donors d
      where d.id = notifications.donor_id and d.user_id = auth.uid()
    )
  );

-- Enable Supabase Realtime for live updates
alter publication supabase_realtime add table public.donors;
alter publication supabase_realtime add table public.emergency_requests;
alter publication supabase_realtime add table public.request_responses;
alter publication supabase_realtime add table public.notifications;
