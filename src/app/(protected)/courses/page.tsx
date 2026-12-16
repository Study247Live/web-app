"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { BookOpen, ChevronDown, Plus } from "lucide-react";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "@/components/api/feedback";
import { Pagination } from "@/components/api/pagination";
import { StatusBadge } from "@/components/api/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/form-controls";
import { useApiClient } from "@/hooks/use-api-client";
import { useAuth } from "@/hooks/use-auth";
import { ApiError } from "@/lib/api/client";
import {
  createCourse,
  getCourse,
  listCourses,
  removeTeacher,
  updateCourse,
} from "@/lib/api/courses";
import {
  enroll,
  listCourseEnrollments,
  updateEnrollmentStatus,
} from "@/lib/api/enrollments";
import type {
  Course,
  CourseEnrollment,
  CourseStatus,
  Page,
} from "@/lib/api/types";

function messageOf(reason: unknown) {
  return reason instanceof ApiError
    ? reason.message
    : "The request could not be completed. Please try again.";
}

export default function CoursesPage() {
  const client = useApiClient();
  const { hasRole } = useAuth();
  const isAdmin = hasRole("ADMIN");
  const isStudent = hasRole("STUDENT");
  const canViewRoster = isAdmin || hasRole("TEACHER");
  const [data, setData] = useState<Page<Course> | null>(null);
  const [status, setStatus] = useState<CourseStatus | "">("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [selected, setSelected] = useState<Course | null>(null);
  const [roster, setRoster] = useState<Page<CourseEnrollment> | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  const reload = useCallback(() => {
    setLoading(true);
    setError(null);
    setVersion((value) => value + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void listCourses(
      client,
      { page, page_size: 20, status: status || undefined },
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
  }, [client, page, status, version]);

  async function openCourse(courseId: string) {
    setDetailLoading(true);
    setActionError(null);
    setRoster(null);
    try {
      const course = await getCourse(client, courseId);
      setSelected(course);
      if (canViewRoster) {
        setRoster(
          await listCourseEnrollments(client, courseId, {
            page: 1,
            page_size: 100,
            status: isAdmin ? undefined : "APPROVED",
          }),
        );
      }
    } catch (reason) {
      setActionError(messageOf(reason));
    } finally {
      setDetailLoading(false);
    }
  }

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending("create");
    setActionError(null);
    try {
      const course = await createCourse(client, {
        title: String(form.get("title") ?? "").trim(),
        description: String(form.get("description") ?? "").trim(),
      });
      event.currentTarget.reset();
      setShowCreate(false);
      setSelected(course);
      reload();
    } catch (reason) {
      setActionError(messageOf(reason));
    } finally {
      setPending(null);
    }
  }

  async function transition(course: Course, next: CourseStatus) {
    if (
      next === "ARCHIVED" &&
      !window.confirm("Archive this course? This cannot be reversed.")
    )
      return;
    setPending(`course-${course.id}`);
    setActionError(null);
    try {
      const updated = await updateCourse(client, course.id, { status: next });
      setSelected(updated);
      reload();
    } catch (reason) {
      setActionError(messageOf(reason));
    } finally {
      setPending(null);
    }
  }

  async function editCourse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    const form = new FormData(event.currentTarget);
    setPending(`course-${selected.id}`);
    setActionError(null);
    try {
      const updated = await updateCourse(client, selected.id, {
        title: String(form.get("title") ?? "").trim(),
        description: String(form.get("description") ?? "").trim(),
      });
      setSelected(updated);
      reload();
    } catch (reason) {
      setActionError(messageOf(reason));
    } finally {
      setPending(null);
    }
  }

  async function requestEnrollment(course: Course) {
    setPending(`enroll-${course.id}`);
    setActionError(null);
    try {
      await enroll(client, course.id);
      window.alert("Enrollment request submitted.");
    } catch (reason) {
      setActionError(messageOf(reason));
    } finally {
      setPending(null);
    }
  }

  async function changeEnrollment(
    item: CourseEnrollment,
    next: "APPROVED" | "REJECTED",
  ) {
    if (
      next === "REJECTED" &&
      !window.confirm("Reject this enrollment request?")
    )
      return;
    setPending(`enrollment-${item.id}`);
    setActionError(null);
    try {
      await updateEnrollmentStatus(client, item.id, next);
      if (selected) await openCourse(selected.id);
      reload();
    } catch (reason) {
      setActionError(messageOf(reason));
    } finally {
      setPending(null);
    }
  }

  async function unassign(courseId: string, teacherId: string) {
    if (!window.confirm("Remove this teacher from the course?")) return;
    setPending(`teacher-${teacherId}`);
    setActionError(null);
    try {
      await removeTeacher(client, courseId, teacherId);
      await openCourse(courseId);
      reload();
    } catch (reason) {
      setActionError(messageOf(reason));
    } finally {
      setPending(null);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-indigo-600 dark:text-indigo-400">
            Courses
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">
            Course catalog
          </h1>
          <p className="mt-2 text-slate-600 dark:text-slate-400">
            Courses visible to all of your application roles.
          </p>
        </div>
        {isAdmin && (
          <Button onClick={() => setShowCreate((value) => !value)}>
            <Plus className="size-4" /> New course
          </Button>
        )}
      </div>

      {actionError && (
        <p
          className="mt-5 rounded-xl bg-rose-50 p-4 text-sm text-rose-700 dark:bg-rose-950 dark:text-rose-200"
          role="alert"
        >
          {actionError}
        </p>
      )}

      {showCreate && isAdmin && (
        <Card className="mt-6 p-6">
          <h2 className="text-lg font-bold">Create a draft course</h2>
          <form className="mt-5 grid gap-4" onSubmit={create}>
            <Label>
              Title
              <Input name="title" required minLength={1} maxLength={200} />
            </Label>
            <Label>
              Description
              <Textarea name="description" rows={4} />
            </Label>
            <Button
              className="justify-self-start"
              disabled={pending === "create"}
            >
              {pending === "create" ? "Creating…" : "Create course"}
            </Button>
          </form>
        </Card>
      )}

      <div className="mt-6 max-w-xs">
        <Label>
          Status
          <Select
            value={status}
            onChange={(event) => {
              setLoading(true);
              setStatus(event.target.value as CourseStatus | "");
              setPage(1);
            }}
          >
            <option value="">All visible statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="PUBLISHED">Published</option>
            <option value="ARCHIVED">Archived</option>
          </Select>
        </Label>
      </div>

      <div className="mt-6">
        {loading ? (
          <LoadingState label="Loading courses…" />
        ) : error ? (
          <ErrorState message={error} retry={reload} />
        ) : !data?.items.length ? (
          <EmptyState
            title="No courses found"
            description="There are no courses matching this view."
          />
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {data.items.map((course) => (
                <Card key={course.id} className="flex flex-col p-5">
                  <div className="flex items-start justify-between gap-3">
                    <span className="flex size-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300">
                      <BookOpen className="size-5" />
                    </span>
                    <StatusBadge status={course.status} />
                  </div>
                  <h2 className="mt-4 text-lg font-bold">{course.title}</h2>
                  <p className="mt-2 line-clamp-3 flex-1 text-sm leading-6 text-slate-500">
                    {course.description || "No description provided."}
                  </p>
                  <Button
                    className="mt-5 w-full"
                    variant="secondary"
                    onClick={() => void openCourse(course.id)}
                  >
                    View details <ChevronDown className="size-4" />
                  </Button>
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

      {(detailLoading || selected) && (
        <Card className="mt-8 p-6 sm:p-8">
          {detailLoading && !selected ? (
            <LoadingState label="Loading course details…" />
          ) : (
            selected && (
              <>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-indigo-600">
                      Course details
                    </p>
                    <h2 className="mt-1 text-2xl font-bold">
                      {selected.title}
                    </h2>
                  </div>
                  <StatusBadge status={selected.status} />
                </div>
                <p className="mt-4 max-w-3xl text-sm leading-6 text-slate-600 dark:text-slate-300">
                  {selected.description || "No description provided."}
                </p>
                {isAdmin && (
                  <form
                    key={selected.id}
                    className="mt-6 grid gap-4 rounded-xl border border-slate-200 p-4 dark:border-slate-800"
                    onSubmit={editCourse}
                  >
                    <h3 className="font-bold">Edit course</h3>
                    <Label>
                      Title
                      <Input
                        name="title"
                        defaultValue={selected.title}
                        required
                        maxLength={200}
                      />
                    </Label>
                    <Label>
                      Description
                      <Textarea
                        name="description"
                        defaultValue={selected.description}
                        rows={4}
                      />
                    </Label>
                    <Button
                      className="justify-self-start"
                      size="sm"
                      variant="secondary"
                      disabled={pending === `course-${selected.id}`}
                    >
                      Save changes
                    </Button>
                  </form>
                )}
                {isAdmin && selected.status !== "ARCHIVED" && (
                  <div className="mt-5 flex flex-wrap gap-2">
                    {selected.status === "DRAFT" && (
                      <Button
                        size="sm"
                        disabled={pending === `course-${selected.id}`}
                        onClick={() => void transition(selected, "PUBLISHED")}
                      >
                        Publish
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={pending === `course-${selected.id}`}
                      onClick={() => void transition(selected, "ARCHIVED")}
                    >
                      Archive
                    </Button>
                  </div>
                )}
                {isStudent && selected.status === "PUBLISHED" && (
                  <Button
                    className="mt-5"
                    disabled={pending === `enroll-${selected.id}`}
                    onClick={() => void requestEnrollment(selected)}
                  >
                    {pending === `enroll-${selected.id}`
                      ? "Submitting…"
                      : "Request enrollment"}
                  </Button>
                )}

                <div className="mt-8 border-t border-slate-200 pt-6 dark:border-slate-800">
                  <h3 className="font-bold">Assigned teachers</h3>
                  {!selected.teachers?.length ? (
                    <p className="mt-2 text-sm text-slate-500">
                      No teachers are assigned.
                    </p>
                  ) : (
                    <div className="mt-3 space-y-2">
                      {selected.teachers.map((teacher) => (
                        <div
                          key={teacher.assignment_id}
                          className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60"
                        >
                          <div>
                            <p className="text-sm font-semibold">
                              {teacher.first_name} {teacher.last_name}
                            </p>
                            <p className="text-xs text-slate-500">
                              {teacher.teacher_number}
                            </p>
                          </div>
                          {isAdmin && (
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={
                                pending === `teacher-${teacher.teacher_id}`
                              }
                              onClick={() =>
                                void unassign(selected.id, teacher.teacher_id)
                              }
                            >
                              Remove
                            </Button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                  {isAdmin && (
                    <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200">
                      Assigning a new teacher is unavailable because the API has
                      no teacher directory. Existing assignments can still be
                      removed.
                    </p>
                  )}
                </div>

                {canViewRoster && (
                  <div className="mt-8 border-t border-slate-200 pt-6 dark:border-slate-800">
                    <h3 className="font-bold">Course enrollments</h3>
                    {!roster?.items.length ? (
                      <p className="mt-2 text-sm text-slate-500">
                        No visible enrollments.
                      </p>
                    ) : (
                      <div className="mt-3 space-y-2">
                        {roster.items.map((item) => (
                          <div
                            key={item.id}
                            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800"
                          >
                            <div>
                              <p className="text-sm font-semibold">
                                {item.first_name} {item.last_name}
                              </p>
                              <p className="text-xs text-slate-500">
                                {item.student_number}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <StatusBadge status={item.status} />
                              {isAdmin && item.status === "PENDING" && (
                                <>
                                  <Button
                                    size="sm"
                                    disabled={
                                      pending === `enrollment-${item.id}`
                                    }
                                    onClick={() =>
                                      void changeEnrollment(item, "APPROVED")
                                    }
                                  >
                                    Approve
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="danger"
                                    disabled={
                                      pending === `enrollment-${item.id}`
                                    }
                                    onClick={() =>
                                      void changeEnrollment(item, "REJECTED")
                                    }
                                  >
                                    Reject
                                  </Button>
                                </>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </>
            )
          )}
        </Card>
      )}
    </div>
  );
}
