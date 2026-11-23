"use client";

import { useCallback, useEffect, useState } from "react";

interface PUser {
  id: string;
  email: string;
  name: string;
  role: "admin" | "staff";
  active: boolean;
  aiDailyLimit: number | null;
  lastLoginAt: string | null;
}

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

/** The staff list: who may sign in, their role, and their own daily limit of plan reads. */
export default function UsersAdmin({ defaultLimit }: { defaultLimit: number }) {
  const [users, setUsers] = useState<PUser[] | null>(null);
  const [msg, setMsg] = useState("");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<"admin" | "staff">("staff");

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

      <form
        className="mb-5 grid gap-2 rounded-xl border border-[#e6e0d8] bg-white p-4 sm:grid-cols-[1fr_1fr_auto_auto] sm:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          void act(async () => {
            await call("/api/admin/users", "POST", { email, name, role });
            setEmail("");
            setName("");
            setRole("staff");
          });
        }}
      >
        <label className="text-sm">
          <span className="mb-1 block text-grey">Google email</span>
          <input
            className="field"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@gmail.com"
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
        <button className="btn btn-primary" type="submit">
          Add person
        </button>
      </form>

      <div className="overflow-x-auto rounded-xl border border-[#e6e0d8] bg-white">
        <table className="w-full min-w-[40rem] text-left text-sm">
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
              <tr
                key={u.id}
                className="border-b border-[#f0ebe4] last:border-0"
              >
                <td className="px-3 py-3">
                  <span className="block font-semibold text-navy">
                    {u.name}
                  </span>
                  <span className="block text-xs text-grey">{u.email}</span>
                </td>
                <td className="px-3 py-3">
                  <select
                    className="field !min-h-9 !py-1"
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
                <td className="px-3 py-3 text-right">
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
        A person who is turned off or removed is signed out within a few
        minutes.
      </p>
    </div>
  );
}
