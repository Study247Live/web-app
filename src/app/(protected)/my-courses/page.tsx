"use client";

import { useCallback, useEffect, useState } from "react";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "@/components/api/feedback";
import { Pagination } from "@/components/api/pagination";
import { StatusBadge } from "@/components/api/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label, Select } from "@/components/ui/form-controls";
import { useApiClient } from "@/hooks/use-api-client";
import { useAuth } from "@/hooks/use-auth";
import { ApiError } from "@/lib/api/client";
import { listMine, updateEnrollmentStatus } from "@/lib/api/enrollments";
import type {
  EnrollmentStatus,
  Page,
  StudentEnrollment,
} from "@/lib/api/types";

export default function MyCoursesPage() {
  const client = useApiClient();
  const { hasRole } = useAuth();
  const [data, setData] = useState<Page<StudentEnrollment> | null>(null);
  const [status, setStatus] = useState<EnrollmentStatus | "">("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => {
    setLoading(true);
    setError(null);
    setVersion((value) => value + 1);
  }, []);

  useEffect(() => {
    if (!hasRole("STUDENT")) return;
    const controller = new AbortController();
    void listMine(
      client,
      { page, page_size: 20, status: status || undefined },
      controller.signal,
    )
      .then(setData)
      .catch((reason: unknown) => {
        if (reason instanceof DOMException && reason.name === "AbortError")
          return;
        setError(
          reason instanceof ApiError
            ? reason.message
            : "Your enrollments could not be loaded.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [client, hasRole, page, status, version]);

  async function cancel(item: StudentEnrollment) {
    if (!window.confirm("Cancel this enrollment?")) return;
    setPending(item.id);
    setError(null);
    try {
      await updateEnrollmentStatus(client, item.id, "CANCELLED");
      reload();
    } catch (reason) {
      setError(
        reason instanceof ApiError
          ? reason.message
          : "The enrollment could not be cancelled.",
      );
    } finally {
      setPending(null);
    }
  }

  if (!hasRole("STUDENT")) {
    return (
      <ErrorState message="A student role is required to view personal enrollments." />
    );
  }

  return (
    <div>
      <p className="text-sm font-semibold text-indigo-600 dark:text-indigo-400">
        Enrollments
      </p>
      <h1 className="mt-1 text-3xl font-bold tracking-tight">My courses</h1>
      <p className="mt-2 text-slate-600 dark:text-slate-400">
        Track and manage your course enrollment requests.
      </p>
      <div className="mt-6 max-w-xs">
        <Label>
          Status
          <Select
            value={status}
            onChange={(event) => {
              setLoading(true);
              setStatus(event.target.value as EnrollmentStatus | "");
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            <option value="PENDING">Pending</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
            <option value="CANCELLED">Cancelled</option>
          </Select>
        </Label>
      </div>
      <div className="mt-6">
        {loading ? (
          <LoadingState label="Loading your courses…" />
        ) : error ? (
          <ErrorState message={error} retry={reload} />
        ) : !data?.items.length ? (
          <EmptyState
            title="No enrollments found"
            description="Browse published courses to request enrollment."
          />
        ) : (
          <>
            <div className="space-y-4">
              {data.items.map((item) => (
                <Card key={item.id} className="p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-bold">{item.course_title}</h2>
                      <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">
                        {item.course_description || "No description provided."}
                      </p>
                    </div>
                    <StatusBadge status={item.status} />
                  </div>
                  {(item.status === "PENDING" || item.status === "APPROVED") &&
                    item.course_status !== "ARCHIVED" && (
                      <Button
                        className="mt-4"
                        size="sm"
                        variant="danger"
                        disabled={pending === item.id}
                        onClick={() => void cancel(item)}
                      >
                        {pending === item.id
                          ? "Cancelling…"
                          : "Cancel enrollment"}
                      </Button>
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
