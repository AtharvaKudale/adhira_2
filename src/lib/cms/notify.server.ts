import type { Db } from "./db.server";
import { SUPER_ADMIN } from "./permissions";

export type Notice = { kind: string; title: string; body?: string; link?: string; dedupe?: string };

export async function notify(on: Db, userId: string | null | undefined, n: Notice) {
  if (!userId) return;
  await on.query(
    `insert into adhira.notifications (user_id, kind, title, body, link, dedupe)
     select u.id, $2, $3, $4, $5, $6 from adhira.users u where u.id = $1::text::uuid and u.status = 'active' on conflict do nothing`,
    [userId, n.kind, n.title, n.body ?? "", n.link ?? "", n.dedupe ?? null],
  );
}

/** Everyone who holds a permission, except the person who caused it. */
export async function notifyWho(on: Db, permission: string, except: string, n: Notice) {
  await on.query(
    `insert into adhira.notifications (user_id, kind, title, body, link, dedupe)
     select distinct u.id, $3, $4, $5, $6, $7 from adhira.users u
       join adhira.user_roles ur on ur.user_id = u.id join adhira.roles r on r.id = ur.role_id and r.archived_at is null
       left join adhira.role_permissions p on p.role_id = r.id
     where u.status = 'active' and (r.id = '${SUPER_ADMIN}' or p.permission = $1) and u.id::text <> $2 on conflict do nothing`,
    [permission, except, n.kind, n.title, n.body ?? "", n.link ?? "", n.dedupe ?? null],
  );
}

/** Reminders for due work, made when staff open the panel. Each is sent once. */
export async function remind(on: Db) {
  await on.query(
    `with due as (
       update adhira.tasks set reminded_at = now() where status = 'Open' and deleted_at is null and assigned_to is not null
         and due_at < now() + interval '1 hour' and (reminded_at is null or (due_at < now() and reminded_at < due_at)) returning *)
     insert into adhira.notifications (user_id, kind, title, body, link, dedupe)
     select assigned_to, 'task', case when due_at < now() then 'Overdue: ' else 'Due soon: ' end || title, '', 'tasks:' || id,
       'task:' || id || ':' || due_at || case when due_at < now() then ':late' else '' end from due on conflict do nothing`,
  );
  await on.query(
    `with due as (
       update adhira.visits set reminded_at = now() where status in ('Scheduled','Confirmed') and deleted_at is null and assigned_to is not null
         and reminded_at is null and starts_at between now() and now() + interval '24 hours' returning *)
     insert into adhira.notifications (user_id, kind, title, body, link, dedupe)
     select assigned_to, 'visit', 'Site visit within a day', '', 'visits:' || id, 'visit:' || id || ':' || starts_at from due on conflict do nothing`,
  );
}
