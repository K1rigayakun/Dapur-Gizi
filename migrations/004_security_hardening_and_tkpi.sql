-- =====================================================================
-- DapurGizi — 004 Security Hardening, RLS Optimization & TKPI 2019 Data
-- =====================================================================
-- Additive migration:
--   1. Fixes mutable search_path on set_updated_at().
--   2. Revokes all table/sequence privileges from anon & public.
--   3. Adds is_active_app_user() and optimizes RLS auth.uid() initPlan.
--   4. Splits FOR ALL policies into INSERT/UPDATE/DELETE to avoid multiple
--      permissive SELECT policies.
--   5. Restricts beneficiaries PII (NIK/NISN) SELECT away from Pengawas
--      Sanitasi, while providing dashboard_beneficiary_counts() RPC.
--   6. Adds update guards on app_users and notifications + audit triggers.
--   7. Extends food_compositions and loads verified TKPI Kemenkes RI 2019
--      reference data (non-demo official composition baseline).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Fix search_path on set_updated_at()
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
    new.updated_at = now();
    return new;
end;
$$;

-- ---------------------------------------------------------------------
-- 2. Strict least-privilege grants (NO anon table access)
-- ---------------------------------------------------------------------
revoke all on schema public from anon;
revoke all on all tables in schema public from anon, public;
revoke all on all sequences in schema public from anon, public;
revoke all on all tables in schema public from authenticated;
revoke all on all sequences in schema public from authenticated;

alter default privileges in schema public revoke all on tables from anon, public;
alter default privileges in schema public revoke all on sequences from anon, public;

grant usage on schema public to authenticated;

grant select, insert, update, delete on
    public.app_settings,
    public.budget_parameters,
    public.beneficiaries,
    public.food_compositions,
    public.menus,
    public.menu_ingredients,
    public.production_batches,
    public.distribution_routes,
    public.hygiene_checklists,
    public.hygiene_items,
    public.slhs_certificates,
    public.food_safety_incidents,
    public.food_waste_records,
    public.notifications
to authenticated;

grant select, insert, update on public.app_users to authenticated;
grant select, insert on public.budget_parameter_history to authenticated;
grant select on public.audit_logs to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- ---------------------------------------------------------------------
-- 3. Active user & role helper functions (initPlan-safe)
-- ---------------------------------------------------------------------
create or replace function public.is_active_app_user()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
    select exists (
        select 1
        from public.app_users
        where id = (select auth.uid())
          and status = 'Aktif'
    );
$$;

create or replace function public.current_app_role()
returns text
language sql
stable
security definer
set search_path = public, pg_temp
as $$
    select role
    from public.app_users
    where id = (select auth.uid())
      and status = 'Aktif';
$$;

create or replace function public.has_app_role(allowed text[])
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
    select coalesce(
        (
            select role = any (allowed)
            from public.app_users
            where id = (select auth.uid())
              and status = 'Aktif'
        ),
        false
    );
$$;

create or replace function public.record_last_login()
returns void
language sql
security definer
set search_path = public, pg_temp
as $$
    update public.app_users
    set last_login = now()
    where id = (select auth.uid())
      and status = 'Aktif';
$$;

create or replace function public.dashboard_beneficiary_counts()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
    v_active integer := 0;
    v_total  integer := 0;
begin
    if not public.is_active_app_user() then
        raise exception 'Akses ditolak: pengguna tidak aktif atau belum terotorisasi.'
            using errcode = '42501';
    end if;

    select
        count(*) filter (where status = 'Aktif'),
        count(*)
    into v_active, v_total
    from public.beneficiaries;

    return jsonb_build_object(
        'activeCount', v_active,
        'totalCount', v_total
    );
end;
$$;

revoke all on function public.is_active_app_user() from public, anon;
revoke all on function public.current_app_role() from public, anon;
revoke all on function public.has_app_role(text[]) from public, anon;
revoke all on function public.record_last_login() from public, anon;
revoke all on function public.dashboard_beneficiary_counts() from public, anon;

grant execute on function public.is_active_app_user() to authenticated;
grant execute on function public.current_app_role() to authenticated;
grant execute on function public.has_app_role(text[]) to authenticated;
grant execute on function public.record_last_login() to authenticated;
grant execute on function public.dashboard_beneficiary_counts() to authenticated;

-- ---------------------------------------------------------------------
-- 4. Hardened & non-overlapping RLS policies
-- ---------------------------------------------------------------------

-- app_users
drop policy if exists app_users_select on public.app_users;
create policy app_users_select on public.app_users
    for select to authenticated
    using (
        id = (select auth.uid())
        or (select public.has_app_role(array['Kepala SPPG']))
    );

drop policy if exists app_users_insert on public.app_users;
create policy app_users_insert on public.app_users
    for insert to authenticated
    with check ((select public.has_app_role(array['Kepala SPPG'])));

drop policy if exists app_users_update on public.app_users;
create policy app_users_update on public.app_users
    for update to authenticated
    using ((select public.has_app_role(array['Kepala SPPG'])))
    with check ((select public.has_app_role(array['Kepala SPPG'])));

-- app_settings
drop policy if exists app_settings_select on public.app_settings;
create policy app_settings_select on public.app_settings
    for select to authenticated
    using ((select public.is_active_app_user()));

drop policy if exists app_settings_insert on public.app_settings;
create policy app_settings_insert on public.app_settings
    for insert to authenticated
    with check ((select public.has_app_role(array['Kepala SPPG'])));

drop policy if exists app_settings_update on public.app_settings;
create policy app_settings_update on public.app_settings
    for update to authenticated
    using ((select public.has_app_role(array['Kepala SPPG'])))
    with check ((select public.has_app_role(array['Kepala SPPG'])));

-- budget_parameters (split FOR ALL into INSERT/UPDATE/DELETE)
drop policy if exists budget_parameters_select on public.budget_parameters;
create policy budget_parameters_select on public.budget_parameters
    for select to authenticated
    using ((select public.is_active_app_user()));

drop policy if exists budget_parameters_write on public.budget_parameters;
drop policy if exists budget_parameters_insert on public.budget_parameters;
create policy budget_parameters_insert on public.budget_parameters
    for insert to authenticated
    with check ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Keuangan'])));

drop policy if exists budget_parameters_update on public.budget_parameters;
create policy budget_parameters_update on public.budget_parameters
    for update to authenticated
    using ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Keuangan'])))
    with check ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Keuangan'])));

drop policy if exists budget_parameters_delete on public.budget_parameters;
create policy budget_parameters_delete on public.budget_parameters
    for delete to authenticated
    using ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Keuangan'])));

drop policy if exists budget_history_select on public.budget_parameter_history;
create policy budget_history_select on public.budget_parameter_history
    for select to authenticated
    using ((select public.is_active_app_user()));

drop policy if exists budget_history_insert on public.budget_parameter_history;
create policy budget_history_insert on public.budget_parameter_history
    for insert to authenticated
    with check ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Keuangan'])));

-- beneficiaries (PII/NIK restricted to Kepala SPPG, Pengawas Gizi, Pengawas Keuangan)
drop policy if exists beneficiaries_select on public.beneficiaries;
create policy beneficiaries_select on public.beneficiaries
    for select to authenticated
    using ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Gizi', 'Pengawas Keuangan'])));

drop policy if exists beneficiaries_write on public.beneficiaries;
drop policy if exists beneficiaries_insert on public.beneficiaries;
create policy beneficiaries_insert on public.beneficiaries
    for insert to authenticated
    with check ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Gizi'])));

drop policy if exists beneficiaries_update on public.beneficiaries;
create policy beneficiaries_update on public.beneficiaries
    for update to authenticated
    using ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Gizi'])))
    with check ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Gizi'])));

drop policy if exists beneficiaries_delete on public.beneficiaries;
create policy beneficiaries_delete on public.beneficiaries
    for delete to authenticated
    using ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Gizi'])));

-- menus, menu_ingredients, food_compositions
drop policy if exists menus_select on public.menus;
create policy menus_select on public.menus
    for select to authenticated
    using ((select public.is_active_app_user()));

drop policy if exists menus_write on public.menus;
drop policy if exists menus_insert on public.menus;
create policy menus_insert on public.menus
    for insert to authenticated
    with check ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Gizi'])));

drop policy if exists menus_update on public.menus;
create policy menus_update on public.menus
    for update to authenticated
    using ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Gizi'])))
    with check ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Gizi'])));

drop policy if exists menus_delete on public.menus;
create policy menus_delete on public.menus
    for delete to authenticated
    using ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Gizi'])));

drop policy if exists menu_ingredients_select on public.menu_ingredients;
create policy menu_ingredients_select on public.menu_ingredients
    for select to authenticated
    using ((select public.is_active_app_user()));

drop policy if exists menu_ingredients_write on public.menu_ingredients;
drop policy if exists menu_ingredients_insert on public.menu_ingredients;
create policy menu_ingredients_insert on public.menu_ingredients
    for insert to authenticated
    with check ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Gizi'])));

drop policy if exists menu_ingredients_update on public.menu_ingredients;
create policy menu_ingredients_update on public.menu_ingredients
    for update to authenticated
    using ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Gizi'])))
    with check ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Gizi'])));

drop policy if exists menu_ingredients_delete on public.menu_ingredients;
create policy menu_ingredients_delete on public.menu_ingredients
    for delete to authenticated
    using ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Gizi'])));

drop policy if exists food_compositions_select on public.food_compositions;
create policy food_compositions_select on public.food_compositions
    for select to authenticated
    using ((select public.is_active_app_user()));

drop policy if exists food_compositions_write on public.food_compositions;
drop policy if exists food_compositions_insert on public.food_compositions;
create policy food_compositions_insert on public.food_compositions
    for insert to authenticated
    with check ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Gizi'])));

drop policy if exists food_compositions_update on public.food_compositions;
create policy food_compositions_update on public.food_compositions
    for update to authenticated
    using ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Gizi'])))
    with check ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Gizi'])));

drop policy if exists food_compositions_delete on public.food_compositions;
create policy food_compositions_delete on public.food_compositions
    for delete to authenticated
    using ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Gizi'])));

-- production_batches
drop policy if exists production_select on public.production_batches;
create policy production_select on public.production_batches
    for select to authenticated
    using ((select public.is_active_app_user()));

drop policy if exists production_write on public.production_batches;
drop policy if exists production_insert on public.production_batches;
create policy production_insert on public.production_batches
    for insert to authenticated
    with check ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Gizi', 'Pengawas Sanitasi'])));

drop policy if exists production_update on public.production_batches;
create policy production_update on public.production_batches
    for update to authenticated
    using ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Gizi', 'Pengawas Sanitasi'])))
    with check ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Gizi', 'Pengawas Sanitasi'])));

drop policy if exists production_delete on public.production_batches;
create policy production_delete on public.production_batches
    for delete to authenticated
    using ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Gizi', 'Pengawas Sanitasi'])));

-- distribution_routes
drop policy if exists distribution_select on public.distribution_routes;
create policy distribution_select on public.distribution_routes
    for select to authenticated
    using ((select public.is_active_app_user()));

drop policy if exists distribution_write on public.distribution_routes;
drop policy if exists distribution_insert on public.distribution_routes;
create policy distribution_insert on public.distribution_routes
    for insert to authenticated
    with check ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Sanitasi'])));

drop policy if exists distribution_update on public.distribution_routes;
create policy distribution_update on public.distribution_routes
    for update to authenticated
    using ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Sanitasi'])))
    with check ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Sanitasi'])));

drop policy if exists distribution_delete on public.distribution_routes;
create policy distribution_delete on public.distribution_routes
    for delete to authenticated
    using ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Sanitasi'])));

-- hygiene_checklists, hygiene_items, slhs_certificates, food_safety_incidents, food_waste_records
drop policy if exists hygiene_checklists_select on public.hygiene_checklists;
create policy hygiene_checklists_select on public.hygiene_checklists
    for select to authenticated
    using ((select public.is_active_app_user()));

drop policy if exists hygiene_checklists_write on public.hygiene_checklists;
drop policy if exists hygiene_checklists_insert on public.hygiene_checklists;
create policy hygiene_checklists_insert on public.hygiene_checklists
    for insert to authenticated
    with check ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Sanitasi'])));

drop policy if exists hygiene_checklists_update on public.hygiene_checklists;
create policy hygiene_checklists_update on public.hygiene_checklists
    for update to authenticated
    using ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Sanitasi'])))
    with check ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Sanitasi'])));

drop policy if exists hygiene_checklists_delete on public.hygiene_checklists;
create policy hygiene_checklists_delete on public.hygiene_checklists
    for delete to authenticated
    using ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Sanitasi'])));

drop policy if exists hygiene_items_select on public.hygiene_items;
create policy hygiene_items_select on public.hygiene_items
    for select to authenticated
    using ((select public.is_active_app_user()));

drop policy if exists hygiene_items_write on public.hygiene_items;
drop policy if exists hygiene_items_insert on public.hygiene_items;
create policy hygiene_items_insert on public.hygiene_items
    for insert to authenticated
    with check ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Sanitasi'])));

drop policy if exists hygiene_items_update on public.hygiene_items;
create policy hygiene_items_update on public.hygiene_items
    for update to authenticated
    using ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Sanitasi'])))
    with check ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Sanitasi'])));

drop policy if exists hygiene_items_delete on public.hygiene_items;
create policy hygiene_items_delete on public.hygiene_items
    for delete to authenticated
    using ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Sanitasi'])));

drop policy if exists slhs_select on public.slhs_certificates;
create policy slhs_select on public.slhs_certificates
    for select to authenticated
    using ((select public.is_active_app_user()));

drop policy if exists slhs_write on public.slhs_certificates;
drop policy if exists slhs_insert on public.slhs_certificates;
create policy slhs_insert on public.slhs_certificates
    for insert to authenticated
    with check ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Sanitasi'])));

drop policy if exists slhs_update on public.slhs_certificates;
create policy slhs_update on public.slhs_certificates
    for update to authenticated
    using ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Sanitasi'])))
    with check ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Sanitasi'])));

drop policy if exists slhs_delete on public.slhs_certificates;
create policy slhs_delete on public.slhs_certificates
    for delete to authenticated
    using ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Sanitasi'])));

drop policy if exists incidents_select on public.food_safety_incidents;
create policy incidents_select on public.food_safety_incidents
    for select to authenticated
    using ((select public.is_active_app_user()));

drop policy if exists incidents_write on public.food_safety_incidents;
drop policy if exists incidents_insert on public.food_safety_incidents;
create policy incidents_insert on public.food_safety_incidents
    for insert to authenticated
    with check ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Sanitasi'])));

drop policy if exists incidents_update on public.food_safety_incidents;
create policy incidents_update on public.food_safety_incidents
    for update to authenticated
    using ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Sanitasi'])))
    with check ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Sanitasi'])));

drop policy if exists incidents_delete on public.food_safety_incidents;
create policy incidents_delete on public.food_safety_incidents
    for delete to authenticated
    using ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Sanitasi'])));

drop policy if exists food_waste_select on public.food_waste_records;
create policy food_waste_select on public.food_waste_records
    for select to authenticated
    using ((select public.is_active_app_user()));

drop policy if exists food_waste_write on public.food_waste_records;
drop policy if exists food_waste_insert on public.food_waste_records;
create policy food_waste_insert on public.food_waste_records
    for insert to authenticated
    with check ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Sanitasi'])));

drop policy if exists food_waste_update on public.food_waste_records;
create policy food_waste_update on public.food_waste_records
    for update to authenticated
    using ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Sanitasi'])))
    with check ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Sanitasi'])));

drop policy if exists food_waste_delete on public.food_waste_records;
create policy food_waste_delete on public.food_waste_records
    for delete to authenticated
    using ((select public.has_app_role(array['Kepala SPPG', 'Pengawas Sanitasi'])));

-- notifications (only Kepala SPPG inserts/deletes; users can only mark read)
drop policy if exists notifications_select on public.notifications;
create policy notifications_select on public.notifications
    for select to authenticated
    using (
        (select public.is_active_app_user())
        and (
            recipient_id is null
            or recipient_id = (select auth.uid())
            or (select public.has_app_role(array['Kepala SPPG']))
        )
    );

drop policy if exists notifications_insert on public.notifications;
create policy notifications_insert on public.notifications
    for insert to authenticated
    with check ((select public.has_app_role(array['Kepala SPPG'])));

drop policy if exists notifications_update on public.notifications;
create policy notifications_update on public.notifications
    for update to authenticated
    using (
        (select public.is_active_app_user())
        and (
            recipient_id is null
            or recipient_id = (select auth.uid())
            or (select public.has_app_role(array['Kepala SPPG']))
        )
    )
    with check (
        (select public.is_active_app_user())
        and (
            recipient_id is null
            or recipient_id = (select auth.uid())
            or (select public.has_app_role(array['Kepala SPPG']))
        )
    );

drop policy if exists notifications_delete on public.notifications;
create policy notifications_delete on public.notifications
    for delete to authenticated
    using ((select public.has_app_role(array['Kepala SPPG'])));

-- audit_logs
drop policy if exists audit_logs_select on public.audit_logs;
create policy audit_logs_select on public.audit_logs
    for select to authenticated
    using ((select public.has_app_role(array['Kepala SPPG'])));

-- ---------------------------------------------------------------------
-- 5. Anti-tampering guards & comprehensive audit triggers
-- ---------------------------------------------------------------------
create or replace function public.guard_app_users_update()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
    v_uid uuid := (select auth.uid());
begin
    if v_uid is not null and v_uid = old.id then
        if new.role is distinct from old.role then
            raise exception 'Anda tidak diizinkan mengubah peran akun Anda sendiri.';
        end if;
        if new.status is distinct from old.status then
            raise exception 'Anda tidak diizinkan mengubah status aktif akun Anda sendiri.';
        end if;
    end if;
    if v_uid is not null and lower(new.email) is distinct from lower(old.email) then
        raise exception 'Email login tidak dapat diubah langsung melalui tabel app_users.';
    end if;
    return new;
end;
$$;

drop trigger if exists app_users_guard_update on public.app_users;
create trigger app_users_guard_update
    before update on public.app_users
    for each row execute function public.guard_app_users_update();

create or replace function public.guard_notifications_update()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
    if (select auth.uid()) is not null and not public.has_app_role(array['Kepala SPPG']) then
        if new.title is distinct from old.title
            or new.message is distinct from old.message
            or new.category is distinct from old.category
            or new.related_route is distinct from old.related_route
            or new.recipient_id is distinct from old.recipient_id
            or new.unit_code is distinct from old.unit_code
            or new.occurred_at is distinct from old.occurred_at then
            raise exception 'Pengguna non-Kepala SPPG hanya diizinkan memperbarui status baca notifikasi.';
        end if;
    end if;
    return new;
end;
$$;

drop trigger if exists notifications_guard_update on public.notifications;
create trigger notifications_guard_update
    before update on public.notifications
    for each row execute function public.guard_notifications_update();

create or replace function public.audit_sensitive_mutation()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
    v_entity_id text;
begin
    v_entity_id := coalesce((to_jsonb(coalesce(new, old)) ->> 'id'), '');
    insert into public.audit_logs (actor_id, actor_role, action, entity, entity_id, metadata)
    values (
        (select auth.uid()),
        public.current_app_role(),
        lower(tg_op),
        tg_table_name,
        v_entity_id,
        jsonb_build_object('table', tg_table_name, 'op', tg_op)
    );
    return coalesce(new, old);
end;
$$;

drop trigger if exists app_users_audit on public.app_users;
create trigger app_users_audit
    after insert or update or delete on public.app_users
    for each row execute function public.audit_sensitive_mutation();

drop trigger if exists beneficiaries_audit on public.beneficiaries;
create trigger beneficiaries_audit
    after insert or update or delete on public.beneficiaries
    for each row execute function public.audit_sensitive_mutation();

drop trigger if exists menus_audit on public.menus;
create trigger menus_audit
    after insert or update or delete on public.menus
    for each row execute function public.audit_sensitive_mutation();

-- ---------------------------------------------------------------------
-- 6. Foreign key covering indexes (Supabase performance advisor)
-- ---------------------------------------------------------------------
create index if not exists menu_ingredients_food_comp_idx
    on public.menu_ingredients (food_composition_id);
create index if not exists production_batches_menu_idx
    on public.production_batches (menu_id);
create index if not exists distribution_routes_production_idx
    on public.distribution_routes (production_id);
create index if not exists notifications_recipient_idx
    on public.notifications (recipient_id);
create index if not exists audit_logs_actor_idx
    on public.audit_logs (actor_id);

-- ---------------------------------------------------------------------
-- 7. Extend food_compositions & load verified TKPI Kemenkes RI 2019
-- ---------------------------------------------------------------------
alter table public.food_compositions
    add column if not exists reference_code text,
    add column if not exists aliases text[] not null default '{}',
    add column if not exists edible_portion_pct numeric(5, 2) not null default 100
        check (edible_portion_pct > 0 and edible_portion_pct <= 100);

create unique index if not exists food_compositions_reference_code_idx
    on public.food_compositions (reference_code)
    where reference_code is not null;

insert into public.food_compositions (
    reference_code, food_name, aliases, edition, source_reference,
    energy_kcal_per_100g, protein_g_per_100g, carbs_g_per_100g, fat_g_per_100g, edible_portion_pct
) values
    ('TKPI-A001', 'Beras giling medium', array['beras medium','beras','nasi','nasi putih','beras medium segar'], 'Kemenkes RI 2019', 'Tabel Komposisi Pangan Indonesia (TKPI)', 360.0, 6.8, 78.9, 0.7, 100.0),
    ('TKPI-B001', 'Daging ayam ras fillet segar', array['daging ayam','ayam potong','ayam','ayam potong segar','dada ayam','fillet ayam'], 'Kemenkes RI 2019', 'Tabel Komposisi Pangan Indonesia (TKPI)', 298.0, 18.2, 0.0, 25.0, 100.0),
    ('TKPI-B002', 'Telur ayam ras segar', array['telur ayam','telur','telur rebus','telur ayam negeri','telur ceplok'], 'Kemenkes RI 2019', 'Tabel Komposisi Pangan Indonesia (TKPI)', 154.0, 12.4, 0.7, 10.8, 90.0),
    ('TKPI-B003', 'Daging sapi segar has dalam', array['daging sapi','daging sapi segar','daging sapi has dalam','semur sapi'], 'Kemenkes RI 2019', 'Tabel Komposisi Pangan Indonesia (TKPI)', 201.0, 18.8, 0.0, 14.0, 100.0),
    ('TKPI-C001', 'Ikan kembung segar', array['ikan kembung','ikan kembung segar fillet','pesmol kembung'], 'Kemenkes RI 2019', 'Tabel Komposisi Pangan Indonesia (TKPI)', 112.0, 21.4, 0.0, 2.3, 80.0),
    ('TKPI-C002', 'Ikan patin / dori fillet segar', array['ikan dori','fillet ikan dori tanpa duri','ikan patin','fillet dori'], 'Kemenkes RI 2019', 'Tabel Komposisi Pangan Indonesia (TKPI)', 97.0, 16.0, 0.0, 3.0, 100.0),
    ('TKPI-D001', 'Tahu kedelai segar', array['tahu','tahu putih','tahu kedelai','perkedel tahu'], 'Kemenkes RI 2019', 'Tabel Komposisi Pangan Indonesia (TKPI)', 80.0, 10.9, 0.8, 4.7, 100.0),
    ('TKPI-D002', 'Tempe kedelai murni', array['tempe','tempe kedelai','tempe kedelai lokal','tempe orek','orek tempe'], 'Kemenkes RI 2019', 'Tabel Komposisi Pangan Indonesia (TKPI)', 201.0, 20.8, 13.5, 8.8, 100.0),
    ('TKPI-E001', 'Wortel segar', array['wortel','wortel segar'], 'Kemenkes RI 2019', 'Tabel Komposisi Pangan Indonesia (TKPI)', 36.0, 1.0, 7.9, 0.6, 88.0),
    ('TKPI-E002', 'Brokoli segar', array['brokoli','brokoli segar'], 'Kemenkes RI 2019', 'Tabel Komposisi Pangan Indonesia (TKPI)', 34.0, 2.8, 6.6, 0.4, 75.0),
    ('TKPI-E003', 'Bayam segar', array['bayam','sayur bayam','sayur bening bayam jagung'], 'Kemenkes RI 2019', 'Tabel Komposisi Pangan Indonesia (TKPI)', 16.0, 0.9, 2.9, 0.4, 71.0),
    ('TKPI-E004', 'Labu siam segar', array['labu siam','labu siam & kacang panjang','sayur lodeh'], 'Kemenkes RI 2019', 'Tabel Komposisi Pangan Indonesia (TKPI)', 26.0, 0.6, 6.7, 0.1, 83.0),
    ('TKPI-F001', 'Pisang barangan segar', array['pisang barangan','pisang','pisang segar'], 'Kemenkes RI 2019', 'Tabel Komposisi Pangan Indonesia (TKPI)', 128.0, 1.2, 31.8, 0.2, 68.0),
    ('TKPI-F002', 'Pepaya kalifornia segar', array['pepaya','pepaya kalifornia','pepaya kalifornia potong'], 'Kemenkes RI 2019', 'Tabel Komposisi Pangan Indonesia (TKPI)', 46.0, 0.5, 12.2, 0.1, 75.0),
    ('TKPI-F003', 'Semangka merah segar', array['semangka','semangka merah','semangka merah tanpa biji'], 'Kemenkes RI 2019', 'Tabel Komposisi Pangan Indonesia (TKPI)', 28.0, 0.5, 6.9, 0.2, 46.0),
    ('TKPI-F004', 'Melon hijau segar', array['melon','melon hijau','melon hijau segar'], 'Kemenkes RI 2019', 'Tabel Komposisi Pangan Indonesia (TKPI)', 37.0, 0.6, 8.2, 0.1, 70.0),
    ('TKPI-F005', 'Jeruk manis berastagi segar', array['jeruk','jeruk manis','jeruk manis berastagi'], 'Kemenkes RI 2019', 'Tabel Komposisi Pangan Indonesia (TKPI)', 45.0, 0.9, 11.2, 0.2, 72.0),
    ('TKPI-G001', 'Minyak kelapa sawit', array['minyak goreng','minyak kelapa sawit','minyak sawit','minyak'], 'Kemenkes RI 2019', 'Tabel Komposisi Pangan Indonesia (TKPI)', 884.0, 0.0, 0.0, 100.0, 100.0)
on conflict (lower(food_name), coalesce(edition, '')) do update set
    reference_code = excluded.reference_code,
    aliases = excluded.aliases,
    source_reference = excluded.source_reference,
    energy_kcal_per_100g = excluded.energy_kcal_per_100g,
    protein_g_per_100g = excluded.protein_g_per_100g,
    carbs_g_per_100g = excluded.carbs_g_per_100g,
    fat_g_per_100g = excluded.fat_g_per_100g,
    edible_portion_pct = excluded.edible_portion_pct;
