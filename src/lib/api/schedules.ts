import type { ApiClient } from "@/lib/api/client";
import type {
  CreateScheduleRequest,
  Page,
  Schedule,
  ScheduleFilters,
  UpdateScheduleRequest,
} from "@/lib/api/types";

export function listSchedules(
  client: ApiClient,
  filters: ScheduleFilters = {},
  signal?: AbortSignal,
): Promise<Page<Schedule>> {
  return client<Page<Schedule>>("/schedules", { query: filters, signal });
}

export function getSchedule(
  client: ApiClient,
  scheduleId: string,
  signal?: AbortSignal,
): Promise<Schedule> {
  return client<Schedule>(`/schedules/${encodeURIComponent(scheduleId)}`, {
    signal,
  });
}

export function createSchedule(
  client: ApiClient,
  body: CreateScheduleRequest,
): Promise<Schedule> {
  return client<Schedule>("/schedules", { method: "POST", body });
}

export function updateSchedule(
  client: ApiClient,
  scheduleId: string,
  body: UpdateScheduleRequest,
): Promise<Schedule> {
  return client<Schedule>(`/schedules/${encodeURIComponent(scheduleId)}`, {
    method: "PATCH",
    body,
  });
}

export function cancelSchedule(
  client: ApiClient,
  scheduleId: string,
): Promise<void> {
  return client<void>(`/schedules/${encodeURIComponent(scheduleId)}`, {
    method: "DELETE",
  });
}
