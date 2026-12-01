"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import { PASSWORD_MAX, PASSWORD_MIN } from "@/lib/password-rules";

interface PUser {
  id: string;
  email: string;
  name: string;
  role: "admin" | "staff";
  active: boolean;
  aiDailyLimit: number | null;
  lastLoginAt: string | null;
  hasPassword: boolean;
}

/** A random temporary password without characters that are easy to mix up (0 O, 1 l I). */
function makePassword() {
  const abc = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const fair = 256 - (256 % abc.length); // bytes above this would favour the first letters
  let out = "";
  while (out.length < 14)
    for (const b of crypto.getRandomValues(new Uint8Array(32)))
      if (b < fair && out.length < 14) out += abc[b % abc.length];
  return out;
}

/** A box for typing or making a temporary password. It shows as text, so the admin can copy it. */
function TempPassword({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
}) {
  return (
    <span className="flex gap-2">
      <input
        className="field !w-full min-w-0"
        type="text"
        autoComplete="off"
        spellCheck={false}
        required
        minLength={PASSWORD_MIN}
        maxLength={PASSWORD_MAX}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label}
        placeholder={`At least ${PASSWORD_MIN} characters`}
      />
      <button
        type="button"
        className="btn btn-ghost shrink-0 whitespace-nowrap !px-3 text-sm"
        onClick={() => onChange(makePassword())}
      >
        Make one
      </button>
    </span>
  );
}

/** What to tell the admin after setting a password: it cannot be shown again later. */
const handOver = (who: string, password: string) =>
  `Temporary password for ${who}: ${password}  Send it to them now; it is not shown again. They can change it from the account menu (top right).`;

async function call(url: string, method: string, body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as { message?: string };
  if (!res.ok) throw new Error(data.message ?? "That did not work.");
  return data;
}

/** The staff list: who may sign in, their password and role, and their own daily limit of plan reads. */
export default function UsersAdmin({ defaultLimit }: { defaultLimit: number }) {
  const [users, setUsers] = useState<PUser[] | null>(null);
  const [msg, setMsg] = useState("");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<"admin" | "staff">("staff");
  const [password, setPassword] = useState("");
  const [note, setNote] = useState("");
  /** the person whose new password is being typed */
  const [reset, setReset] = useState<{ id: string; value: string } | null>(null);

  const load = useCallback(async () => {
    try {
      const d = (await call("/api/admin/users", "GET")) as unknown as {
        users: PUser[];
      };
      setUsers(d.users);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Could not load the staff list.");
    }
  }, []);
  useEffect(() => {
    // load the list once when the page opens
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const act = async (fn: () => Promise<unknown>) => {
    setMsg("");
    setNote("");
    try {
      await fn();
      await load();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "That did not work.");
    }
  };

  return (
    <div>
      {msg && <p className="mb-3 rounded-lg bg-[#fff4e5] p-3 text-sm">{msg}</p>}

      {note && (
        <p
          role="status"
          className="mb-3 whitespace-pre-wrap break-words rounded-lg bg-[#eaf6ec] p-3 text-sm"
        >
          {note}
        </p>
      )}

      <form
        className="mb-5 grid gap-2 rounded-xl border border-[#e6e0d8] bg-white p-4 sm:grid-cols-2 sm:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          void act(async () => {
            await call("/api/admin/users", "POST", {
              email,
              name,
              role,
              password,
            });
            setNote(handOver(email.trim().toLowerCase(), password));
            setEmail("");
            setName("");
            setRole("staff");
            setPassword("");
          });
        }}
      >
        <label className="text-sm">
          <span className="mb-1 block text-grey">Email</span>
          <input
            className="field"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
          />
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-grey">Name</span>
          <input
            className="field"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Optional"
          />
        </label>
        <div className="text-sm">
          <span className="mb-1 block text-grey">Temporary password</span>
          <TempPassword
            value={password}
            onChange={setPassword}
            label="Temporary password"
          />
        </div>
        <label className="text-sm">
          <span className="mb-1 block text-grey">Role</span>
          <select
            className="field"
            value={role}
            onChange={(e) => setRole(e.target.value as "admin" | "staff")}
          >
            <option value="staff">Staff</option>
            <option value="admin">Admin</option>
          </select>
        </label>
        <button
          className="btn btn-primary sm:col-span-2 sm:justify-self-start"
          type="submit"
        >
          Add person
        </button>
      </form>

      <div className="overflow-x-auto rounded-xl border border-[#e6e0d8] bg-white">
        <table className="w-full min-w-[52rem] text-left text-sm">
          <thead className="border-b border-[#e6e0d8] bg-[#faf8f5] text-xs uppercase tracking-wide text-grey">
            <tr>
              <th className="px-3 py-2.5 font-semibold">Person</th>
              <th className="px-3 py-2.5 font-semibold">Role</th>
              <th className="px-3 py-2.5 font-semibold">Can sign in</th>
              <th className="px-3 py-2.5 font-semibold">Plan reads per day</th>
              <th className="hidden px-3 py-2.5 font-semibold md:table-cell">
                Last sign-in
              </th>
              <th className="px-3 py-2.5" />
            </tr>
          </thead>
          <tbody>
            {users?.map((u) => (
              <Fragment key={u.id}>
              <tr className="border-b border-[#f0ebe4] last:border-0">
                <td className="px-3 py-3">
                  <span className="block font-semibold text-navy">
                    {u.name}
                  </span>
                  <span className="block text-xs text-grey">{u.email}</span>
                  {!u.hasPassword && (
                    <span className="block text-xs font-semibold text-[#a35b00]">
                      No password yet
                    </span>
                  )}
                </td>
                <td className="px-3 py-3">
                  <select
                    className="field !min-h-9 !w-28 !py-1"
                    value={u.role}
                    onChange={(e) =>
                      void act(() =>
                        call(`/api/admin/users/${u.id}`, "PATCH", {
                          role: e.target.value,
                        }),
                      )
                    }
                    aria-label={`Role of ${u.name}`}
                  >
                    <option value="staff">Staff</option>
                    <option value="admin">Admin</option>
                  </select>
                </td>
                <td className="px-3 py-3">
                  <input
                    type="checkbox"
                    className="h-5 w-5"
                    checked={u.active}
                    onChange={(e) =>
                      void act(() =>
                        call(`/api/admin/users/${u.id}`, "PATCH", {
                          active: e.target.checked,
                        }),
                      )
                    }
                    aria-label={`${u.name} can sign in`}
                  />
                </td>
                <td className="px-3 py-3">
                  <input
                    key={u.aiDailyLimit ?? "default"}
                    className="field !min-h-9 !w-24 !py-1"
                    type="number"
                    min={0}
                    defaultValue={u.aiDailyLimit ?? ""}
                    placeholder={`${defaultLimit}`}
                    aria-label={`Daily plan reads for ${u.name}`}
                    onBlur={(e) => {
                      const v = e.target.value.trim();
                      const next =
                        v === "" ? null : Math.max(0, Math.floor(Number(v)));
                      if (
                        next !== u.aiDailyLimit &&
                        (next === null || Number.isFinite(next))
                      )
                        void act(() =>
                          call(`/api/admin/users/${u.id}`, "PATCH", {
                            aiDailyLimit: next,
                          }),
                        );
                    }}
                  />
                </td>
                <td className="hidden whitespace-nowrap px-3 py-3 text-grey md:table-cell">
                  {u.lastLoginAt
                    ? new Date(u.lastLoginAt).toLocaleString()
                    : "never"}
                </td>
                <td className="whitespace-nowrap px-3 py-3 text-right">
                  <button
                    className="btn btn-ghost mr-2 !min-h-9 !px-3 text-sm"
                    aria-expanded={reset?.id === u.id}
                    onClick={() =>
                      setReset(
                        reset?.id === u.id ? null : { id: u.id, value: "" },
                      )
                    }
                  >
                    Set password
                  </button>
                  <button
                    className="btn btn-ghost !min-h-9 !px-3 text-sm"
                    onClick={() =>
                      confirm(`Remove ${u.name} from the staff list?`) &&
                      void act(() => call(`/api/admin/users/${u.id}`, "DELETE"))
                    }
                  >
                    Remove
                  </button>
                </td>
              </tr>
              {reset?.id === u.id && (
                <tr className="border-b border-[#f0ebe4] bg-[#faf8f5]">
                  <td colSpan={6} className="px-3 py-3">
                    <form
                      // stays in view when a narrow screen has scrolled the table sideways
                      className="sticky left-3 flex w-[min(34rem,calc(100vw-4rem))] flex-wrap items-center gap-2"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const value = reset.value;
                        void act(async () => {
                          await call(`/api/admin/users/${u.id}`, "PATCH", {
                            password: value,
                          });
                          setReset(null);
                          setNote(handOver(u.email, value));
                        });
                      }}
                    >
                      <span className="min-w-64 flex-1">
                        <TempPassword
                          value={reset.value}
                          onChange={(value) => setReset({ id: u.id, value })}
                          label={`New password for ${u.name}`}
                        />
                      </span>
                      <button className="btn btn-primary" type="submit">
                        Save password
                      </button>
                    </form>
                  </td>
                </tr>
              )}
              </Fragment>
            ))}
            {users && users.length === 0 && (
              <tr>
                <td colSpan={6} className="px-3 py-8 text-center text-grey">
                  Nobody yet.
                </td>
              </tr>
            )}
            {!users && (
              <tr>
                <td colSpan={6} className="px-3 py-8 text-center text-grey">
                  Loading…
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-sm text-grey">
        Leave the daily limit empty to use the default ({defaultLimit} per day).
        A person who is turned off or removed, or given a new password, is
        signed out within a few minutes.
      </p>
    </div>
  );
}
