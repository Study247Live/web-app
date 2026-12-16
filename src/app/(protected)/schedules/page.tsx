"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { CalendarDays, Plus } from "lucide-react";
import { EmptyState, LoadingState } from "@/components/api/feedback";
import { Pagination } from "@/components/api/pagination";
import { StatusBadge } from "@/components/api/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/form-controls";
import { useApiClient } from "@/hooks/use-api-client";
import { useAuth } from "@/hooks/use-auth";
import { ApiError } from "@/lib/api/client";
import {
  cancelSchedule,
  createSchedule,
  listSchedules,
  updateSchedule,
} from "@/lib/api/schedules";
import type { Page, Schedule, ScheduleStatus } from "@/lib/api/types";
import { useApplicationUser } from "@/providers/application-provider";

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function localDateTimeValue(value: string) {
  const date = new Date(value);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function messageOf(reason: unknown) {
  return reason instanceof ApiError
    ? reason.message
    : "The schedule request could not be completed.";
}

export default function SchedulesPage() {
  const client = useApiClient();
  const { hasRole } = useAuth();
  const { user } = useApplicationUser();
  const canManage = hasRole("ADMIN") || hasRole("TEACHER");
  const [data, setData] = useState<Page<Schedule> | null>(null);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<ScheduleStatus | "">("");
  const [courseId, setCourseId] = useState("");
  const [teacherId, setTeacherId] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => {
    setLoading(true);
    setError(null);
    setVersion((value) => value + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void listSchedules(
      client,
      {
        page,
        page_size: 20,
        status: status || undefined,
        course_id: courseId.trim() || undefined,
        teacher_id: teacherId.trim() || undefined,
        date_from: dateFrom ? new Date(dateFrom).toISOString() : undefined,
        date_to: dateTo ? new Date(dateTo).toISOString() : undefined,
      },
      controller.signal,
    )
      .then(setData)
      .catch((reason: unknown) => {
        if (reason instanceof DOMException && reason.name === "AbortError")
          return;
        setError(messageOf(reason));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [client, courseId, dateFrom, dateTo, page, status, teacherId, version]);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const teacherId = hasRole("ADMIN")
      ? String(form.get("teacher_id") ?? "").trim()
      : user.teacher_profile?.id;
    if (!teacherId) {
      setError("A teacher profile ID is required to create a schedule.");
      return;
    }
    setPending("create");
    setError(null);
    try {
      await createSchedule(client, {
        course_id: String(form.get("course_id") ?? "").trim(),
        teacher_id: teacherId,
        starts_at: new Date(String(form.get("starts_at"))).toISOString(),
        ends_at: new Date(String(form.get("ends_at"))).toISOString(),
      });
      event.currentTarget.reset();
      setShowCreate(false);
      reload();
    } catch (reason) {
      setError(messageOf(reason));
    } finally {
      setPending(null);
    }
  }

  function canOwn(schedule: Schedule) {
    return hasRole("ADMIN") || user.teacher_profile?.id === schedule.teacher_id;
  }

  async function cancel(schedule: Schedule) {
    if (!window.confirm("Cancel this scheduled session?")) return;
    setPending(schedule.id);
    setError(null);
    try {
      await cancelSchedule(client, schedule.id);
      reload();
    } catch (reason) {
      setError(messageOf(reason));
    } finally {
      setPending(null);
    }
  }

  async function complete(schedule: Schedule) {
    if (!window.confirm("Mark this session as completed?")) return;
    setPending(schedule.id);
    setError(null);
    try {
      await updateSchedule(client, schedule.id, { status: "COMPLETED" });
      reload();
    } catch (reason) {
      setError(messageOf(reason));
    } finally {
      setPending(null);
    }
  }

  async function reschedule(
    event: FormEvent<HTMLFormElement>,
    schedule: Schedule,
  ) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(schedule.id);
    setError(null);
    try {
      await updateSchedule(client, schedule.id, {
        starts_at: new Date(String(form.get("starts_at"))).toISOString(),
        ends_at: new Date(String(form.get("ends_at"))).toISOString(),
        ...(hasRole("ADMIN")
          ? { teacher_id: String(form.get("teacher_id") ?? "").trim() }
          : {}),
      });
      setEditing(null);
      reload();
    } catch (reason) {
      setError(messageOf(reason));
    } finally {
      setPending(null);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-indigo-600 dark:text-indigo-400">
            Schedules
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">
            Learning sessions
          </h1>
          <p className="mt-2 text-slate-600 dark:text-slate-400">
            Times are shown in your current timezone.
          </p>
        </div>
        {canManage && (
          <Button onClick={() => setShowCreate((value) => !value)}>
            <Plus className="size-4" /> New session
          </Button>
        )}
      </div>

      {error && (
        <p
          className="mt-5 rounded-xl bg-rose-50 p-4 text-sm text-rose-700 dark:bg-rose-950 dark:text-rose-200"
          role="alert"
        >
          {error}
        </p>
      )}

      {showCreate && canManage && (
        <Card className="mt-6 p-6">
          <h2 className="text-lg font-bold">Schedule a session</h2>
          <form className="mt-5 grid gap-4 sm:grid-cols-2" onSubmit={create}>
            <Label>
              Course ID
              <Input name="course_id" required />
            </Label>
            {hasRole("ADMIN") ? (
              <Label>
                Teacher profile ID
                <Input name="teacher_id" required />
              </Label>
            ) : (
              <div className="rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800">
                <p className="font-semibold">Teacher profile</p>
                <p className="mt-1 break-all text-slate-500">
                  {user.teacher_profile?.id ?? "No teacher profile available"}
                </p>
              </div>
            )}
            <Label>
              Starts at
              <Input name="starts_at" type="datetime-local" required />
            </Label>
            <Label>
              Ends at
              <Input name="ends_at" type="datetime-local" required />
            </Label>
            <Button
              className="justify-self-start sm:col-span-2"
              disabled={pending === "create"}
            >
              {pending === "create" ? "Scheduling…" : "Create session"}
            </Button>
          </form>
        </Card>
      )}

      <Card className="mt-6 grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3">
        <Label>
          Course ID
          <Input
            value={courseId}
            onChange={(event) => {
              setLoading(true);
              setCourseId(event.target.value);
              setPage(1);
            }}
            placeholder="Optional UUID filter"
          />
        </Label>
        <Label>
          Teacher profile ID
          <Input
            value={teacherId}
            onChange={(event) => {
              setLoading(true);
              setTeacherId(event.target.value);
              setPage(1);
            }}
            placeholder="Optional UUID filter"
          />
        </Label>
        <Label>
          Status
          <Select
            value={status}
            onChange={(event) => {
              setLoading(true);
              setStatus(event.target.value as ScheduleStatus | "");
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            <option value="SCHEDULED">Scheduled</option>
            <option value="CANCELLED">Cancelled</option>
            <option value="COMPLETED">Completed</option>
          </Select>
        </Label>
        <Label>
          From
          <Input
            type="datetime-local"
            value={dateFrom}
            onChange={(event) => {
              setLoading(true);
              setDateFrom(event.target.value);
              setPage(1);
            }}
          />
        </Label>
        <Label>
          To
          <Input
            type="datetime-local"
            value={dateTo}
            min={dateFrom || undefined}
            onChange={(event) => {
              setLoading(true);
              setDateTo(event.target.value);
              setPage(1);
            }}
          />
        </Label>
      </Card>

      <div className="mt-6">
        {loading ? (
          <LoadingState label="Loading schedules…" />
        ) : !data?.items.length ? (
          <EmptyState
            title="No sessions found"
            description="There are no visible sessions matching these filters."
          />
        ) : (
          <>
            <div className="space-y-4">
              {data.items.map((schedule) => (
                <Card key={schedule.id} className="p-5">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex gap-3">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300">
                        <CalendarDays className="size-5" />
                      </span>
                      <div>
                        <p className="font-bold">
                          {formatDate(schedule.starts_at)}
                        </p>
                        <p className="mt-1 text-sm text-slate-500">
                          Ends {formatDate(schedule.ends_at)}
                        </p>
                        <p className="mt-2 text-xs text-slate-400">
                          Course {schedule.course_id}
                        </p>
                      </div>
                    </div>
                    <StatusBadge status={schedule.status} />
                  </div>
                  {schedule.status === "SCHEDULED" && canOwn(schedule) && (
                    <>
                      <div className="mt-4 flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={pending === schedule.id}
                          onClick={() =>
                            setEditing((value) =>
                              value === schedule.id ? null : schedule.id,
                            )
                          }
                        >
                          Reschedule
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={
                            pending === schedule.id ||
                            new Date(schedule.ends_at) > new Date()
                          }
                          onClick={() => void complete(schedule)}
                        >
                          Mark completed
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          disabled={pending === schedule.id}
                          onClick={() => void cancel(schedule)}
                        >
                          Cancel session
                        </Button>
                      </div>
                      {editing === schedule.id && (
                        <form
                          className="mt-4 grid gap-4 rounded-xl bg-slate-50 p-4 sm:grid-cols-2 dark:bg-slate-800/60"
                          onSubmit={(event) => void reschedule(event, schedule)}
                        >
                          {hasRole("ADMIN") && (
                            <Label className="sm:col-span-2">
                              Teacher profile ID
                              <Input
                                name="teacher_id"
                                defaultValue={schedule.teacher_id}
                                required
                              />
                            </Label>
                          )}
                          <Label>
                            Starts at
                            <Input
                              name="starts_at"
                              type="datetime-local"
                              defaultValue={localDateTimeValue(
                                schedule.starts_at,
                              )}
                              required
                            />
                          </Label>
                          <Label>
                            Ends at
                            <Input
                              name="ends_at"
                              type="datetime-local"
                              defaultValue={localDateTimeValue(
                                schedule.ends_at,
                              )}
                              required
                            />
                          </Label>
                          <Button
                            className="justify-self-start sm:col-span-2"
                            size="sm"
                            disabled={pending === schedule.id}
                          >
                            Save schedule
                          </Button>
                        </form>
                      )}
                    </>
                  )}
                </Card>
              ))}
            </div>
            <Pagination
              page={data.page}
              totalPages={data.total_pages}
              onPage={(next) => {
                setLoading(true);
                setPage(next);
              }}
            />
          </>
        )}
      </div>
    </div>
  );
}
